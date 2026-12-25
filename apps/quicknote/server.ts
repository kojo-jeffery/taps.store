import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

interface Note {
  id: string
  text: string
  author: string
  at: number
}

const port = Number(process.env.PORT || 3000)
const dataDir = process.env.TAPS_DATA_DIR || '.'
const file = join(dataDir, 'notes.json')

function load(): Note[] {
  try {
    if (!existsSync(file)) return []
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function save(notes: Note[]): void {
  mkdirSync(dataDir, { recursive: true })
  writeFileSync(file, JSON.stringify(notes, null, 2))
}

let notes = load()

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>QuickNote</title>
<style>
  :root { color-scheme: dark light; font-family: system-ui, sans-serif; }
  body { margin: 0; padding: 2rem; max-width: 680px; margin-inline: auto; background: #10161b; color: #edf2f5; }
  h1 { margin: 0 0 0.25rem; font-size: 1.6rem; }
  p.sub { margin: 0 0 1.4rem; color: #8ea3b0; }
  form { display: flex; gap: 0.6rem; margin-bottom: 1.4rem; }
  input { flex: 1; padding: 0.65rem 0.85rem; border-radius: 10px; border: 1px solid #2b3a44; background: #182128; color: inherit; font: inherit; }
  button { padding: 0.65rem 1.1rem; border-radius: 10px; border: 0; background: #46c8da; color: #06191d; font: inherit; font-weight: 600; cursor: pointer; }
  ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 0.65rem; }
  li { padding: 0.85rem 1rem; border-radius: 12px; background: #182128; border: 1px solid #25333c; display: flex; justify-content: space-between; align-items: center; gap: 1rem; }
  .meta { font-size: 0.8rem; color: #8ea3b0; margin-top: 0.25rem; }
  .del { background: transparent; color: #ff8593; padding: 0.3rem 0.6rem; }
</style>
</head>
<body>
  <h1>QuickNote</h1>
  <p class="sub">Shared scratchpad running on your machine.</p>
  <form id="f"><input id="t" placeholder="Drop a note or snippet..." required /><button>Add</button></form>
  <ul id="list"></ul>
  <script>
    const base = location.pathname.endsWith('/') ? location.pathname : location.pathname + '/';
    const api = (p, o) => fetch(base + p, o).then(r => r.json());
    async function render() {
      const items = await api('api/notes');
      const ul = document.getElementById('list');
      ul.innerHTML = '';
      for (const n of items) {
        const li = document.createElement('li');
        li.innerHTML = '<div><div></div><div class="meta"></div></div><button class="del">Delete</button>';
        li.querySelector('div > div').textContent = n.text;
        li.querySelector('.meta').textContent = n.author + ' · ' + new Date(n.at).toLocaleTimeString();
        li.querySelector('.del').onclick = async () => { await api('api/notes/' + n.id, { method: 'DELETE' }); render(); };
        ul.appendChild(li);
      }
    }
    document.getElementById('f').onsubmit = async (e) => {
      e.preventDefault();
      const input = document.getElementById('t');
      if (!input.value.trim()) return;
      await api('api/notes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: input.value.trim() }) });
      input.value = '';
      render();
    };
    render();
    setInterval(render, 4000);
  </script>
</body>
</html>`

Bun.serve({
  hostname: '127.0.0.1',
  port,
  async fetch(req) {
    const url = new URL(req.url)
    if (url.pathname === '/' && req.method === 'GET') {
      return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })
    }
    if (url.pathname === '/api/notes' && req.method === 'GET') {
      return Response.json(notes)
    }
    if (url.pathname === '/api/notes' && req.method === 'POST') {
      const body = (await req.json().catch(() => ({}))) as { text?: string }
      const text = String(body.text ?? '').trim().slice(0, 1000)
      if (!text) return Response.json({ error: 'text required' }, { status: 400 })
      const author = req.headers.get('x-taps-guest') || 'Owner'
      const note: Note = { id: crypto.randomUUID(), text, author, at: Date.now() }
      notes = [note, ...notes].slice(0, 100)
      save(notes)
      return Response.json(note, { status: 201 })
    }
    if (url.pathname.startsWith('/api/notes/') && req.method === 'DELETE') {
      const id = url.pathname.slice('/api/notes/'.length)
      notes = notes.filter((n) => n.id !== id)
      save(notes)
      return Response.json({ ok: true })
    }
    return new Response('Not found', { status: 404 })
  },
})
