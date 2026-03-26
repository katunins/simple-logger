const http = require("http");
const os = require("os");

const PORT = Number(process.env.PORT) || 4000;
const HOST = process.env.HOST || "0.0.0.0";
const MAX_BODY_SIZE = 1024 * 1024;

function getLocalIps() {
  let interfaces;

  try {
    interfaces = os.networkInterfaces();
  } catch {
    return [];
  }

  const ips = [];

  for (const entries of Object.values(interfaces)) {
    for (const entry of entries || []) {
      if (entry.family === "IPv4" && !entry.internal) {
        ips.push(entry.address);
      }
    }
  }

  return ips;
}

function setCorsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function tryParseBody(rawBody, contentType) {
  if (!rawBody) {
    return { type: "empty", value: null };
  }

  if ((contentType || "").includes("application/json")) {
    try {
      return { type: "json", value: JSON.parse(rawBody) };
    } catch {
      return { type: "text", value: rawBody };
    }
  }

  return { type: "text", value: rawBody };
}

function normalizeLogPayload(parsedBody) {
  if (parsedBody == null) {
    return { message: "(empty payload)" };
  }

  if (typeof parsedBody === "string") {
    return { message: parsedBody };
  }

  if (Array.isArray(parsedBody)) {
    return { message: "Batch log payload", entries: parsedBody };
  }

  return parsedBody;
}

function printLog(req, payload) {
  const timestamp = new Date().toISOString();
  const forwardedFor = req.headers["x-forwarded-for"];
  const remoteIp = Array.isArray(forwardedFor)
    ? forwardedFor[0]
    : forwardedFor || req.socket.remoteAddress;

  console.log("");
  console.log(`[${timestamp}] log received from ${remoteIp}`);
  console.log(JSON.stringify(payload, null, 2));
}

const server = http.createServer((req, res) => {
  setCorsHeaders(res);

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === "GET" && req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ ok: true, port: PORT }));
    return;
  }

  if (req.method !== "POST" || req.url !== "/logs") {
    res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: "Use POST /logs" }));
    return;
  }

  let rawBody = "";
  let bodyTooLarge = false;

  req.setEncoding("utf8");

  req.on("data", (chunk) => {
    rawBody += chunk;

    if (rawBody.length > MAX_BODY_SIZE) {
      bodyTooLarge = true;
      req.destroy();
    }
  });

  req.on("close", () => {
    if (!bodyTooLarge) {
      return;
    }

    if (!res.headersSent) {
      res.writeHead(413, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Payload too large" }));
    }
  });

  req.on("end", () => {
    if (bodyTooLarge) {
      return;
    }

    const parsed = tryParseBody(rawBody, req.headers["content-type"]);
    const payload = normalizeLogPayload(parsed.value);

    printLog(req, payload);

    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ ok: true }));
  });

  req.on("error", (error) => {
    if (res.headersSent) {
      return;
    }

    res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ error: error.message }));
  });
});

server.listen(PORT, HOST, () => {
  const ips = getLocalIps();

  console.log(`Listening on http://${HOST}:${PORT}`);

  if (ips.length > 0) {
    console.log("Available from local network at:");
    for (const ip of ips) {
      console.log(`  http://${ip}:${PORT}`);
    }
  }

  console.log("");
  console.log("Send logs with POST /logs");
});
