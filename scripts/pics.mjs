// Chụp ảnh nhỏ cho bảng chọn bản đồ: node scripts/pics.mjs [game,game] → games/<id>/pics/<mục>-<giá trị>.webp
// Mở menu từng game trên máy chính, đặt từng lựa chọn rồi chụp cảnh nền của nó. Cần bản dựng có đủ game (LAB_BIN).
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
const { createServer } = await import('../web/node_modules/vite/dist/node/index.js').catch(() => import('../node_modules/vite/dist/node/index.js'))
import { run, sleep } from './lab.mjs'
const WANT = ['map', 'track', 'pitch', 'place', 'venue', 'garden', 'arena', 'board', 'reg', 'mission'], MAX = 40
const only = process.argv[2]?.split(','), ids = readdirSync('games').filter((g) => !only || only.includes(g))
const vite = await createServer({ configFile: 'web/vite.config.ts', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' }), jobs = []
for (const id of ids) {
  const m = (await vite.ssrLoadModule(`/@fs/${process.cwd().replace(/\\/g, '/')}/games/${id}/manifest.ts`)).default, base = Object.fromEntries(m.options.map((o) => [o.id, o.default])), first = m.options[0]
  for (const o of m.options) {
    if (!o.scene || (id === 'zombie' && o.id === 'mission') || !(WANT.includes(o.id) || (id === 'duck' && o.id === 'stage')) || o.choices.length < 2 || o.choices.length > MAX) continue
    // Mục chỉ hiện ở một chế độ thì chuyển sang chế độ đó trước
    const set = o.when && !o.when(base) ? first.choices.map((c) => ({ ...base, [first.id]: c.value })).find((v) => o.when(v)) : base
    if (set) jobs.push({ id, o: o.id, set, vals: o.choices.map((c) => c.value).filter((v) => id === 'party' || !['mix', 'any', 'rand'].includes(v)) })
  }
}
await vite.close(); console.log(jobs.map((j) => `${j.id}.${j.o}×${j.vals.length}`).join(' '))
await run({ phones: 1, port: 25940 + (process.pid % 40), bin: process.env.LAB_BIN }, async (l) => {
  // Mở khoá hết màn để chụp đủ
  await l.tv.evaluate((g) => { for (const id of g) localStorage.setItem('save-' + id, JSON.stringify(Object.fromEntries(Array.from({ length: 40 }, (_, i) => [['s' + (i + 1), 1], ['c' + (i + 1), 1]]).flat())) ) }, ids)
  await l.tv.addStyleTag({ content: 'body.shot *:not(:has(canvas)):not(canvas) { visibility: hidden !important; } body.shot canvas { visibility: visible !important; }' })
  let at = ''
  for (const j of jobs) {
    if (at !== j.id) { await l.nav('lobby'); await l.nav('game', j.id); await l.until('menu'); at = j.id; await sleep(1500) }
    for (const [id, value] of Object.entries(j.set)) await l.nav('option', { id, value })
    mkdirSync(`games/${j.id}/pics`, { recursive: true })
    for (const value of j.vals) {
      await l.nav('option', { id: j.o, value }); await sleep(j.id === 'tycoon' ? 3500 : 900); const { w, h } = await l.tv.evaluate(() => { document.body.classList.add('shot'); return { w: innerWidth, h: innerHeight } })
      const b = await l.tv.screenshot({ type: 'webp', quality: 68, clip: { x: w * 0.12, y: h * 0.06, width: w * 0.76, height: h * 0.76, scale: 264 / (w * 0.76) } }); await l.tv.evaluate(() => document.body.classList.remove('shot')); writeFileSync(`games/${j.id}/pics/${j.o}-${value}.webp`, b)
    }
  }
})
process.exit()
