const canvas = document.querySelector('canvas')
const g = canvas.getContext('2d')
const $ = (id) => document.getElementById(id)
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const ripples = []
let ws

const size = () => {
  const dpr = Math.min(devicePixelRatio, 2)
  canvas.width = innerWidth * dpr
  canvas.height = innerHeight * dpr
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
}
addEventListener('resize', size)
size()

function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`)
  ws.onmessage = (event) => {
    const m = JSON.parse(event.data)
    if (m.type === 'you') $('hello').textContent = `Hello ${m.name}. Tap the water: everyone here sees it.`
    if (m.type === 'pong') $('ping').textContent = `${Math.max(1, Math.round(performance.now() - m.at))} ms`
    if (m.type === 'tap') ripples.push({ x: m.x, y: m.y, hue: m.hue, born: performance.now() })
    if (m.type === 'people')
      $('people').replaceChildren(
        ...m.people.slice(0, 12).map((p) => {
          const el = document.createElement('span')
          el.style.setProperty('--h', p.hue)
          el.textContent = p.name
          return el
        }),
      )
  }
  ws.onclose = () => {
    $('hello').textContent = 'The pond went away. Trying again.'
    setTimeout(connect, 1500)
  }
}
connect()
const send = (m) => ws.readyState === 1 && ws.send(JSON.stringify(m))
setInterval(() => send({ type: 'ping', at: performance.now() }), 1000)
canvas.addEventListener('pointerdown', (e) =>
  send({ type: 'tap', x: e.clientX / innerWidth, y: e.clientY / innerHeight }),
)

function draw(now) {
  const { innerWidth: w, innerHeight: h } = window
  const water = g.createLinearGradient(0, 0, 0, h)
  water.addColorStop(0, '#0a5c5e')
  water.addColorStop(1, '#0f8a80')
  g.fillStyle = water
  g.fillRect(0, 0, w, h)
  // Slow light on the water.
  if (!still)
    for (let i = 0; i < 7; i++) {
      const y = h * (0.2 + i * 0.12) + Math.sin(now / 2600 + i * 1.7) * 14
      g.strokeStyle = `rgba(255,255,255,${0.05 + 0.02 * Math.sin(now / 1900 + i)})`
      g.lineWidth = 2
      g.beginPath()
      for (let x = 0; x <= w; x += 24) g.lineTo(x, y + Math.sin(x / 90 + now / 1500 + i) * 7)
      g.stroke()
    }
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i]
    const t = (now - r.born) / 2600
    if (t > 1) {
      ripples.splice(i, 1)
      continue
    }
    for (let ring = 0; ring < 3; ring++) {
      const k = t - ring * 0.12
      if (k <= 0) continue
      const radius = (1 - (1 - k) ** 2) * Math.min(w, h) * 0.42
      g.strokeStyle = `hsla(${r.hue}, 95%, 74%, ${(1 - k) * 0.9})`
      g.lineWidth = 1 + (1 - k) * 5
      g.beginPath()
      g.ellipse(r.x * w, r.y * h, radius, radius * 0.5, 0, 0, Math.PI * 2)
      g.stroke()
    }
  }
  requestAnimationFrame(draw)
}
requestAnimationFrame(draw)

// The self check: a page, a stream that must arrive in pieces, and an upload with its checksum.
$('check').onclick = async () => {
  const say = (text) => ($('result').textContent = text)
  $('check').disabled = true
  try {
    say('Streaming')
    const res = await fetch('/api/stream')
    const reader = res.body.getReader()
    let pieces = 0
    while (!(await reader.read()).done) say(`Streaming, ${++pieces} drops`)
    say('Uploading 4 MB')
    const bytes = new Uint8Array(4 * 1024 * 1024).fill(7)
    const started = performance.now()
    const echo = await (await fetch('/api/echo', { method: 'POST', body: bytes })).json()
    if (echo.bytes !== bytes.length) throw new Error('the upload arrived incomplete')
    const mbit = (bytes.length * 8) / 1e6 / ((performance.now() - started) / 1000)
    say(
      pieces > 2
        ? `All good. Upload ${mbit.toFixed(0)} Mbit/s.`
        : `Works, but answers arrive in one lump. Upload ${mbit.toFixed(0)} Mbit/s.`,
    )
  } catch (error) {
    say(`Not good: ${error.message}`)
  }
  $('check').disabled = false
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
