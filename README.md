# LAN Log Listener

Небольшой Node.js сервис для приема логов по HTTP из локальной сети.

Сервис слушает внутри приложения:

```text
0.0.0.0:4000
```

## Запуск локально

```bash
npm start
```

## Запуск в контейнере

Сборка образа:

```bash
docker build -t lan-log-listener .
```

Запуск контейнера с пробросом внешнего порта `4000:4000`:

```bash
docker run --rm -p 4000:4000 lan-log-listener
```

После этого отправляй логи на:

```text
http://<IP_МАШИНЫ_В_СЕТИ>:4000/logs
```

## Примеры

JSON:

```js
fetch("http://192.168.1.100:4000/logs", {
  method: "POST",
  headers: {
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    level: "info",
    message: "hello",
    time: new Date().toISOString()
  })
});
```

Текст:

```js
fetch("http://192.168.1.100:4000/logs", {
  method: "POST",
  headers: {
    "Content-Type": "text/plain"
  },
  body: "plain text log"
});
```

Проверка живости:

```text
GET /health
```

Все полученные логи выводятся в stdout контейнера или процесса Node.js.
