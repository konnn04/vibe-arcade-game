// Gom lời thoại đã thu thành một tệp mp3 cho mỗi ngôn ngữ.
// 1. Thu:  <voice-kit>/speak.py tools/sound/voice/en.json --jobs 3   (ra artifacts/tmp/voice/en)
// 2. Gom:  node tools/sound/voice.mjs
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const here = join(import.meta.dirname, 'voice'), out = join(import.meta.dirname, '../../packages/sdk/src/sound'), SR = 24000, book = {}
const ff = (args, input) => { const r = spawnSync('ffmpeg', ['-v', 'error', ...args], { input, maxBuffer: 1e8 }); if (r.status) throw new Error(String(r.stderr)); return r.stdout }
for (const f of readdirSync(here).filter((x) => x.endsWith('.json'))) {
  const lang = f.slice(0, -5), spec = JSON.parse(readFileSync(join(here, f), 'utf8')), parts = [], map = {}; let at = 0
  const put = (x) => { const s = at / SR; parts.push(x, new Float32Array(SR * 0.12 | 0)); at += x.length + (SR * 0.12 | 0); return [+s.toFixed(3), +(x.length / SR).toFixed(3)] }
  // Tiếng gõ mốc: trình duyệt giải mã mp3 lệch bao nhiêu thì đo theo nó
  const mark = new Float32Array(SR * 0.3 | 0); for (let i = 0; i < 24; i++) mark[SR * 0.1 + i | 0] = i < 12 ? 0.9 : -0.9; put(mark)
  for (const id of Object.keys(spec.lines)) { const p = join(here, spec.out, id + '.mp3'); if (!existsSync(p)) throw new Error(`${lang}: chưa thu câu ${id}`); const b = ff(['-i', p, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-']); map[id] = put(Float32Array.from({ length: b.length >> 2 }, (_, i) => b.readFloatLE(i * 4))) }
  const all = new Float32Array(at); { let o = 0; for (const p of parts) { all.set(p, o); o += p.length } }
  ff(['-y', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-b:a', '48k', join(out, `say_${lang}.mp3`)], Buffer.from(all.buffer))
  book[lang] = map; console.log(`${lang}: ${Object.keys(map).length} câu, ${(at / SR).toFixed(0)} giây`)
}
writeFileSync(join(out, 'say.json'), JSON.stringify(book))
