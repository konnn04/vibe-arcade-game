import { profiles, publishMetadata } from './site-meta.mjs'
// Build the public site from the same manifests, translations and help as the lobby.
import { createServer } from 'vite'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const root = fileURLToPath(new URL('../', import.meta.url))
const out = mkdtempSync(join(root, '_site.tmp-'))
const published = join(root, '_site')
const copy = (src, dest = src) => {
  const file = join(out, dest)
  mkdirSync(resolve(file, '..'), { recursive: true })
  copyFileSync(join(root, src), file)
  return dest
}
const vite = await createServer({
  root, configFile: false, server: { middlewareMode: true, watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true },
})
try {
  const { games, helpOf, defaults } = await vite.ssrLoadModule('/web/src/registry.ts')
  const { tr, setLang } = await vite.ssrLoadModule('/packages/sdk/src/index.ts')
  await vite.ssrLoadModule('/web/src/en.ts')
  const { donate } = JSON.parse(readFileSync(join(root,'host/about.json'),'utf8'))
  if (donate) assert.ok(new URL(donate).protocol === 'https:')
  const version = readFileSync(join(root, 'VERSION'), 'utf8').trim()
  assert.match(version, /^\d+\.\d+\.\d+$/)
  for (const f of ['index.html', 'style.css', 'app.js', 'font.css', 'OFL.txt', 'icon.svg']) copy('site/' + f, f)
  copy('docs/media/gioi-thieu.mp4', 'media/trailer.mp4')
  const entries = games.map(g => {
    const { id, kind, accent, tags, minPlayers, usesTilt } = g
    assert.match(id, /^[a-z0-9_-]+$/)
    const dir = 'games/' + id + '/'
    assert.ok(existsSync(join(root, dir + 'manifest.ts')), 'Folder mismatch for ' + id)
    const opts = defaults(g)
    const primary = g.options.find(o => o.id === 'mode') ?? g.options[0]
    const pics = join(root, dir, 'pics')
    const images = existsSync(pics) ? readdirSync(pics).filter(f => f.endsWith('.webp')).sort().map(f => copy(dir + 'pics/' + f)) : []
    const localized = lang => {
      setLang(lang)
      const title = tr(g.title), tagline = tr(g.tagline)
      assert.ok(title && tagline, 'Missing copy for ' + id)
      return { title, tagline, howto: g.howto.map(t => tr(t)),
        guide: helpOf(id).guide.map(s => ({ title: tr(s.title), lines: s.lines.map(t => tr(t)) })),
        modes: primary?.choices.map(c => tr(c.label)) ?? [] }
    }
    // minPlayers includes bots. Phone limits can change with the mode or display option.
    const presets = [opts, ...g.options.flatMap(o => o.choices.map(c => ({ ...opts, [o.id]: c.value })))]
    const maxPlayers = Math.max(...presets.map(o => g.maxPlayers(o)))
    assert.ok(Number.isInteger(maxPlayers) && maxPlayers > 0, 'Invalid capacity for ' + id)
    return {
      id, shareImage: dir + 'share.jpg', contributors: g.contributors, kind, accent, tags, minPlayers, maxPlayers, defaultPlayers: g.maxPlayers(opts), maxSeats: g.maxSeats(opts),
      orientation: g.way?.(opts) ?? g.orientation, usesTilt, phoneView: g.phoneView(opts),
      cover: copy(dir + 'cover.webp'), video: existsSync(join(root, dir + 'clip.mp4')) ? copy(dir + 'clip.mp4') : null, images,
      en: localized('en'), vi: localized('vi'),
    }
  })
  assert.ok(entries.length && new Set(entries.map(g => g.id)).size === entries.length, 'Empty or duplicate catalogue')
  const contributors = await profiles(entries)
  await publishMetadata(out, entries, version, contributors)
  writeFileSync(join(out, 'games.json'), JSON.stringify({version, donate, contributors, games: entries}, null, 2) + '\n')
  writeFileSync(join(out, '.nojekyll'), '')
  // Replace only our generated directory, never a path supplied by a workflow.
  if (existsSync(published)) {
    assert.ok(existsSync(join(published, '.nojekyll')), 'Refusing to replace an unrelated _site directory')
    rmSync(published, { recursive: true })
  }
  renameSync(out, published)
  console.log('Riikon Arcade Games ' + version + ' • ' + entries.length + ' games • ' + entries.reduce((n, g) => n + g.images.length, 0) + ' pictures')
} finally {
  await vite.close()
  rmSync(out, { recursive: true, force: true })
}
