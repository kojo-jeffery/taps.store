// Validates registry.json and every entry's taps.json (no dependencies, plain Node).
// Mirrors the rules TAPs itself applies (taps.engine: daemon/src/taps/store.ts and
// packages/protocol/tap-manifest.ts). `--offline` checks the file only.
import { readFileSync } from 'node:fs'

const IDS = /^[a-z][a-z0-9-]{0,40}$/
const COMMIT = /^[0-9a-f]{40}$/
const RUNTIMES = ['bun', 'node', 'frankenphp', 'static', 'self']
const STATUSES = ['safe', 'caution', 'unsafe']
const fail = (msg) => {
  console.error(`registry: ${msg}`)
  process.exitCode = 1
}
const text = (value) => typeof value === 'string' && value.trim() !== ''

const entries = JSON.parse(readFileSync(new URL('../registry.json', import.meta.url), 'utf8'))
if (!Array.isArray(entries) || !entries.length) fail('registry.json is not a non-empty array')
const ids = []
for (const [i, e] of entries.entries()) {
  const where = `entry ${i} (${e?.id ?? '?'})`
  for (const f of ['id', 'name', 'version', 'description', 'author', 'repo', 'runtime', 'tapsJson'])
    if (!text(e?.[f])) fail(`${where}: ${f} is required`)
  if (!IDS.test(e?.id ?? '')) fail(`${where}: bad id`)
  if (ids.includes(e.id)) fail(`${where}: duplicate id`)
  ids.push(e.id)
  if (!RUNTIMES.includes(e.runtime)) fail(`${where}: bad runtime ${e.runtime}`)
  if (!Array.isArray(e.tags) || e.tags.length > 6 || e.tags.some((t) => typeof t !== 'string'))
    fail(`${where}: tags is up to six strings`)
  for (const f of ['repo', 'tapsJson', 'icon']) {
    if (typeof e[f] !== 'string') fail(`${where}: ${f} must be a string`)
    else if (e[f] && !e[f].startsWith('https://')) fail(`${where}: ${f} must be HTTPS`)
  }
  if (e.verified !== false) fail(`${where}: verified must be false`)
  if (e.subdir !== undefined && (!text(e.subdir) || /^\/|(^|\/)\.\.(\/|$)/.test(e.subdir)))
    fail(`${where}: subdir is a relative path`)

  // Every version is pinned to a commit and carries a verdict.
  if (!Array.isArray(e.versions) || !e.versions.length) {
    fail(`${where}: versions lists at least one version`)
    continue
  }
  if (e.versions[0].version !== e.version)
    fail(`${where}: version must be the first of versions (newest first)`)
  const seen = new Set()
  for (const v of e.versions) {
    const at = `${where} ${v?.version ?? '?'}`
    if (!text(v?.version) || seen.has(v.version)) fail(`${at}: missing or repeated version`)
    seen.add(v.version)
    if (!COMMIT.test(v.commit ?? '')) fail(`${at}: commit is a full 40 character hash`)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.released ?? '')) fail(`${at}: released is YYYY-MM-DD`)
    if (!STATUSES.includes(v.status)) fail(`${at}: status is ${STATUSES.join(', ')}`)
    if (v.status !== 'safe' && !text(v.reason)) fail(`${at}: ${v.status} needs a reason`)
  }
}
if (JSON.stringify(ids) !== JSON.stringify([...ids].sort())) fail('entries are sorted by id')
if (process.exitCode) process.exit(process.exitCode)

// Each installable version's manifest is read at its own commit and must agree with its entry.
const check = (e, manifest, version) => {
  const at = `${e.id} ${version}`
  if (manifest.id !== e.id) fail(`${at}: taps.json id is ${manifest.id}`)
  if (manifest.version !== version) fail(`${at}: taps.json version is ${manifest.version}`)
  if (manifest.runtime !== e.runtime) fail(`${at}: taps.json runtime is ${manifest.runtime}`)
  if (!Array.isArray(manifest.pages) || !manifest.pages.length) fail(`${at}: pages is required`)
  for (const p of manifest.pages ?? [])
    if (!text(p?.name) || !p?.path?.startsWith?.('/'))
      fail(`${at}: a page needs a name and an absolute path`)
  if (manifest.runtime === 'static' && manifest.start) fail(`${at}: a static app has no start`)
  if (manifest.runtime !== 'static' && !text(manifest.start)) fail(`${at}: start is required`)
}
const read = async (url) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
  return res.json()
}
if (!process.argv.includes('--offline'))
  for (const e of entries) {
    const github = /^https:\/\/github\.com\/([^/]+\/[^/]+?)(?:\.git)?\/?$/.exec(e.repo)
    const folder = e.subdir ? `${e.subdir.replace(/\/$/, '')}/` : ''
    try {
      check(e, await read(e.tapsJson), e.version)
      if (github)
        for (const v of e.versions.filter((v) => v.status !== 'unsafe'))
          check(
            e,
            await read(
              `https://raw.githubusercontent.com/${github[1]}/${v.commit}/${folder}taps.json`,
            ),
            v.version,
          )
    } catch (error) {
      fail(`${e.id}: ${error.message}`)
    }
  }
if (!process.exitCode) console.log(`registry: ${entries.length} entries, all valid`)
