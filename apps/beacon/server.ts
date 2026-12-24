// Beacon: a shared pond. No dependencies, nothing stored.
const PUBLIC = new URL('./public/', import.meta.url).pathname
const FILES: Record<string, string> = {
  '/': 'index.html',
  '/pond.js': 'pond.js',
  '/sw.js': 'sw.js',
  '/icon.svg': 'icon.svg',
  '/app.webmanifest': 'app.webmanifest',
}

interface Visitor {
  id: number
  name: string
  hue: number
}

let next = 1
const pond = new Set<Bun.ServerWebSocket<Visitor>>()
const tell = (message: unknown) => {
  const text = JSON.stringify(message)
  for (const ws of pond) ws.send(text)
}
const people = () => [...pond].map((ws) => ws.data)

// TAPs tells an app who is asking; without TAPs everyone is a visitor.
const nameOf = (request: Request) =>
  request.headers.get('x-taps-guest')?.slice(0, 40) ||
  (request.headers.has('x-taps-owner') ? 'Host' : 'Visitor')

const server = Bun.serve<Visitor>({
  port: Number(process.env.PORT ?? 3000),
  hostname: '127.0.0.1',
  maxRequestBodySize: 1024 * 1024 * 1024,
  async fetch(request, server) {
    const { pathname } = new URL(request.url)
    if (pathname === '/ws') {
      const id = next++
      const data = { id, name: nameOf(request), hue: (id * 137) % 360 }
      return server.upgrade(request, { data })
        ? undefined
        : new Response('This is a WebSocket', { status: 426 })
    }
    if (pathname === '/health') return Response.json({ ok: true })
    if (pathname === '/api/whoami')
      return Response.json({
        name: nameOf(request),
        share: request.headers.get('x-taps-link'),
        host: request.headers.get('x-forwarded-host') ?? request.headers.get('host'),
        secure: request.headers.get('x-forwarded-proto') === 'https',
      })
    if (pathname === '/api/stream')
      return new Response(
        (async function* () {
          for (let i = 1; i <= 10; i++) {
            yield `drop ${i}\n`
            await Bun.sleep(200)
          }
        })() as unknown as BodyInit,
        { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } },
      )
    if (pathname === '/api/echo' && request.method === 'POST') {
      let bytes = 0
      const hash = new Bun.CryptoHasher('sha256')
      for await (const chunk of request.body ?? []) {
        bytes += chunk.byteLength
        hash.update(chunk)
      }
      return Response.json({ bytes, sha256: hash.digest('hex') })
    }
    const file = FILES[pathname]
    return file
      ? new Response(Bun.file(PUBLIC + file), { headers: { 'cache-control': 'no-cache' } })
      : new Response('Nothing here', { status: 404 })
  },
  websocket: {
    open(ws) {
      pond.add(ws)
      ws.send(JSON.stringify({ type: 'you', ...ws.data }))
      tell({ type: 'people', people: people() })
    },
    message(ws, raw) {
      let message: { type?: string; at?: number; x?: number; y?: number }
      try {
        message = JSON.parse(String(raw))
      } catch {
        return
      }
      if (message.type === 'ping') ws.send(JSON.stringify({ type: 'pong', at: message.at }))
      if (message.type === 'tap')
        tell({ type: 'tap', id: ws.data.id, hue: ws.data.hue, x: +message.x!, y: +message.y! })
    },
    close(ws) {
      pond.delete(ws)
      tell({ type: 'people', people: people() })
    },
  },
})
console.log(`Beacon is on http://127.0.0.1:${server.port}`)
