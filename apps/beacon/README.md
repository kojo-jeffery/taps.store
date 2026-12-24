# Beacon

The Tap Store's test app. It has no dependencies and uses everything a share has to carry, so if
Beacon works for a guest, other apps will too.

| What            | Where             | Checks                                  |
| --------------- | ----------------- | --------------------------------------- |
| A page          | `/`               | Plain requests, absolute paths, caching |
| Live taps       | `/ws`             | WebSockets, text both ways              |
| A slow answer   | `/api/stream`     | Streaming: ten lines, one every 200 ms  |
| An upload       | `POST /api/echo`  | Request bodies of any size              |
| Who you are     | `/api/whoami`     | The name TAPs gives the app             |
| Install as app  | `/app.webmanifest`| PWA install, on an HTTPS link           |

Open it, tap the water, and ask a friend with a link to do the same. Nothing is stored.

Run it alone with `PORT=3000 bun server.ts`.
