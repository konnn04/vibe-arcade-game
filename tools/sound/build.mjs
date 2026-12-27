// Gom bản thu CC0 thành một tệp mp3 duy nhất cho hiệu ứng, và nén nhạc nền.
// node tools/sound/build.mjs <thư mục nguồn>   (nguồn và giấy phép: packages/sdk/src/sound/CREDITS.md)
import { execFile, execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { DRIVE, ENGINE, MUSIC, SFX } from './spec.mjs'
const src = process.argv[2], out = join(import.meta.dirname, '../../packages/sdk/src/sound'), SR = 44100
const SKILL = process.env.SKILL_SFX
const DIR = { cc1: 'snd/100-CC0-SFX_0', wm: 'snd/100-CC0-wood-metal-SFX', bang: 'snd/25-CC0-bang-sfx', rpgq: 'snd/80-CC0-RPG-SFX_0', beast: 'snd/80-CC0-creature-SFX_0', scifi: 'snd/sci-fi-sfx', cc2: 'snd/sfx_100_v2', fall: 'snd/sfx_breaking_and_falling', water: 'snd/water-splash-slime-sfx', gun: 'snd2/gun', reload: 'snd2/reload', heart: 'snd2/heart', zom: 'snd2/zom', casino: 'snd2/casino', jing: 'snd2/jing', rpg: 'snd2/rpg', dig: 'snd2/dig', eng: 'snd2/eng', crowd: 'snd2/crowd', fs: 'snd4', cure: 'snd3/cure', sgr: 'snd3/sgreload', clip: 'snd3/clip1', chunky: 'snd3/chunky', cannon: 'snd3/cannon', flame: 'snd3/flame', staff: 'snd3/staff', ice: 'snd3/ice', shatter: 'snd3/shatter', dark: 'snd3/dark', magic: 'snd3/magic', earth: 'snd3/earth', warp: 'snd3/teleport', c150: 'snd3/combat150', clash: 'snd3/sword2', swish: 'snd3/swishes', skill: SKILL }
const index = {}
for (const [k, d] of Object.entries(DIR)) { const walk = (p) => { for (const f of readdirSync(p)) { const q = join(p, f); if (f === '__MACOSX') continue; if (statSync(q).isDirectory()) walk(q); else if (/\.(ogg|wav|mp3|flac)$/.test(f)) index[k + '/' + f.replace(/_48kHz.*(?=\.wav)/, '').replace(/^sfx100v2_|\.\w+$/g, '').replace(/^sfx100v2_/, '')] = q } }; const p = k === 'skill' ? d : join(src, d); if (existsSync(p)) walk(p); else throw new Error('Thiếu ' + p) }
const pcm = (file) => new Promise((ok, no) => execFile('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { encoding: 'buffer', maxBuffer: 3e8 }, (e, b) => e ? no(e) : ok(Float32Array.from({ length: b.length >> 2 }, (_, i) => b.readFloatLE(i * 4)))))
/** Cắt lặng hai đầu, đưa 80 ms to nhất về cùng một mức, vuốt đuôi. */
const trim = (x, from = 0, len = 9) => {
  x = x.slice(from * SR | 0, Math.min(x.length, (from + len) * SR | 0)); let pk = 0; for (const v of x) pk = Math.max(pk, Math.abs(v))
  let a = 0, b = x.length - 1; while (a < b && Math.abs(x[a]) < pk * 0.04) a++; while (b > a && Math.abs(x[b]) < pk * 0.02) b--
  x = x.slice(Math.max(0, a - 60), Math.min(x.length, b + 1200)); const w = Math.min(x.length, SR * 0.08 | 0); let e = 0, top = 0
  for (let i = 0; i < x.length; i++) { e += x[i] ** 2 - (i >= w ? x[i - w] ** 2 : 0); if (i >= w - 1) top = Math.max(top, e) }
  const g = Math.min(0.2 / (Math.sqrt(top / w) + 1e-6), 0.92 / pk), f = Math.min(x.length, SR * 0.03 | 0)
  for (let i = 0; i < x.length; i++) x[i] *= g * Math.min(1, i / 40, (x.length - i) / f); return x
}
const parts = [], map = {}; let at = 0
const put = (x) => { const s = at / SR; parts.push(x, new Float32Array(SR * 0.07 | 0)); at += x.length + (SR * 0.07 | 0); return [+s.toFixed(4), +(x.length / SR).toFixed(4)] }
// Tiếng gõ mốc ở đầu: trình duyệt giải mã mp3 lệch bao nhiêu thì đo theo nó
const mark = new Float32Array(SR * 0.3 | 0); for (let i = 0; i < 40; i++) mark[SR * 0.1 + i | 0] = i < 20 ? 0.9 : -0.9; put(mark)
const use = new Set()
const read = async (s) => { const m = s.match(/^([^@+]+?)(?:@([\d.]+))?(?:\+([\d.]+))?$/), p = index[m[1]]; if (!p) throw new Error('Không có ' + s); use.add(m[1]); return trim(await pcm(p), +(m[2] ?? 0), +(m[3] ?? 9)) }
const press = (x) => { for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * 2.4) * 0.9; return x }
for (const [k, [g, ...l]] of Object.entries(SFX)) map[k] = [g, ...(await Promise.all(l.map(read))).map((x) => put(DRIVE.has(k) ? press(x) : x))]
{ const x = trim(await pcm(index[ENGINE])), n = x.length, f = SR * 0.06 | 0, y = x.slice(0, n - f); for (let i = 0; i < f; i++) y[i] = x[i] * (i / f) + x[n - f + i] * (1 - i / f); map.engine = [1, put(y)] }
const all = new Float32Array(at); { let o = 0; for (const p of parts) { all.set(p, o); o += p.length } }
const enc = (args, input) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { input, maxBuffer: 1e8 }); if (r.status) throw new Error(String(r.stderr)) }
enc(['-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-b:a', '80k', join(out, 'sfx.mp3')], Buffer.from(all.buffer))
writeFileSync(join(out, 'sfx.json'), JSON.stringify(map))
// Nhạc: tìm chỗ nối vòng nghe liền nhất, trộn chéo tại đó rồi mới nén
const stereo = (f) => new Promise((ok, no) => execFile('ffmpeg', ['-v', 'error', '-i', f, '-af', 'loudnorm=I=-20:TP=-3:LRA=9', '-ac', '2', '-ar', String(SR), '-f', 'f32le', '-'], { encoding: 'buffer', maxBuffer: 1e9 }, (e, b) => e ? no(e) : ok(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~7))))))
const LONG = 105, H = 1024
const loop = (x) => {
  // Ba dải tần theo khung 23 ms, so 4 giây quanh hai đầu nối
  const n = x.length / 2 / H | 0, e = [0, 1, 2].map(() => new Float32Array(n)); let a = 0, b = 0
  for (let i = 0; i < n; i++) { let l = 0, m = 0, h = 0; for (let j = i * H; j < (i + 1) * H; j++) { const v = x[j * 2] + x[j * 2 + 1]; a += (v - a) * 0.02; b += (v - b) * 0.25; l += a * a; m += (b - a) ** 2; h += (v - b) ** 2 } e[0][i] = Math.log(l + 1e-3); e[1][i] = Math.log(m + 1e-3); e[2][i] = Math.log(h + 1e-3) }
  const S = SR / H, W = 4 * S | 0; let end = n - 1; while (end > 0 && e[1][end] < -2) end--
  const hi = Math.min(end - W, LONG * S | 0); let best = [1e9, 0, hi]
  for (let p = 0.6 * S | 0; p < Math.min(hi * 0.3, 30 * S); p++) for (let q = hi * 0.62 | 0; q < hi; q++) { let d = 0; for (let i = 0; i < W && d < best[0]; i += 3) for (const z of e) d += (z[p + i] - z[q + i]) ** 2; if (d < best[0]) best = [d, p, q] }
  // Tinh chỉnh tới từng mẫu
  const mono = (i) => x[i * 2] + x[i * 2 + 1]; let [, p, q] = best; p *= H; q *= H; let off = 0, top = -1e9; for (let o = -H; o <= H; o += 2) { let c = 0; for (let i = 0; i < 9000; i += 3) c += mono(p + i) * mono(q + o + i); if (c > top) { top = c; off = o } } q += off
  const F = SR * 0.35 | 0, T = SR * 0.3 | 0, y = x.slice(0, (q + T) * 2)
  for (let i = 0; i < F; i++) { const k = i / F, u = Math.cos(k * Math.PI / 2), v = Math.sin(k * Math.PI / 2); for (const c of [0, 1]) y[(q - F + i) * 2 + c] = x[(q - F + i) * 2 + c] * u + x[(p - F + i) * 2 + c] * v }
  for (let i = 0; i < T * 2; i++) y[q * 2 + i] = x[p * 2 + i]
  return [y, +(p / SR).toFixed(4), +(q / SR).toFixed(4), Math.sqrt(best[0] / W)]
}
for (const f of readdirSync(out)) if (/^m_.*mp3$/.test(f)) rmSync(join(out, f))
const jobs = Object.entries(MUSIC).flatMap(([k, l]) => l.map((f, i) => [k + (i || ''), f])), music = {}
await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) { const [k, f] = jobs.shift(), [y, p, q, d] = loop(await stereo(join(src, 'mus2', f + '.mp3'))); music[k] = [p, q]; console.log(k, f, p, q, 'lệch', d.toFixed(2)); await new Promise((ok, no) => { const c = execFile('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-b:a', '80k', join(out, `m_${k}.mp3`)], (e) => e ? no(e) : ok()); c.stdin.end(Buffer.from(y.buffer)) }) } }))
writeFileSync(join(out, 'music.json'), JSON.stringify(Object.fromEntries(Object.entries(music).sort())))
console.log(`${Object.keys(SFX).length} nhóm, ${use.size} bản thu, ${(at / SR).toFixed(1)} giây`)
for (const f of readdirSync(out)) console.log(f, (statSync(join(out, f)).size / 1024 | 0) + ' KB')
