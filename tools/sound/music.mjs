// Cắt vòng lặp và nén nhạc nền CC0: node tools/sound/music.mjs <thư mục mp3>   (nguồn: packages/sdk/src/sound/CREDITS.md)
import { execFile } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { MUSIC } from './spec.mjs'
const src = process.argv[2], out = join(import.meta.dirname, '../../packages/sdk/src/sound'), SR = 44100
// Nhạc: tìm chỗ nối vòng nghe liền nhất, trộn chéo tại đó rồi mới nén
const stereo = (f) => new Promise((ok, no) => execFile('ffmpeg', ['-v', 'error', '-i', f, '-af', 'loudnorm=I=-20:TP=-3:LRA=9', '-ac', '2', '-ar', String(SR), '-f', 'f32le', '-'], { encoding: 'buffer', maxBuffer: 1e9 }, (e, b) => e ? no(e) : ok(new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~7))))))
const LONG = 72, H = 1024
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
const idx = join(out, 'music.json'), music = existsSync(idx) ? JSON.parse(readFileSync(idx, 'utf8')) : {}, all = Object.entries(MUSIC).flatMap(([k, l]) => l.map((f, i) => [k + (i || ''), f]))
for (const f of readdirSync(out)) if (/^m_.*mp3$/.test(f) && !all.some(([k]) => f === `m_${k}.mp3`)) rmSync(join(out, f))
for (const k of Object.keys(music)) if (!all.some(([n]) => n === k)) delete music[k]
// Bài đã có thì giữ nguyên; muốn làm lại thì xoá tệp mp3 của nó
const jobs = all.filter(([k]) => !music[k] || !existsSync(join(out, `m_${k}.mp3`)))
await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) { const [k, f] = jobs.shift(), [y, p, q, d] = loop(await stereo(join(src, f + '.mp3'))); music[k] = [p, q]; console.log(k, f, p, q, 'lệch', d.toFixed(2)); await new Promise((ok, no) => { const c = execFile('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-b:a', '64k', join(out, `m_${k}.mp3`)], (e) => e ? no(e) : ok()); c.stdin.end(Buffer.from(y.buffer)) }) } }))
writeFileSync(idx, JSON.stringify(Object.fromEntries(Object.entries(music).sort())))
for (const f of readdirSync(out)) console.log(f, (statSync(join(out, f)).size / 1024 | 0) + ' KB')
