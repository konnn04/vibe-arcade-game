// Gom bản thu CC0 của Đấu Trường Màu: Sinh Tồn thành một tệp mp3: tiếng ngắn và vòng lặp.
// node tools/sound/field.mjs <thư mục chứa <id freesound>.mp3>   (nguồn: packages/sdk/src/sound/CREDITS.md)
import { execFileSync, spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
const src = process.argv[2], out = join(import.meta.dirname, '../../games/survival/assets'), SR = 44100, KIT = process.env.SKILL_SFX ?? join(homedir(), '.claude/skills/sound-effects/sfx')
/** tên: [âm lượng, 'id@bắt đầu+dài|bộ lọc ffmpeg' ...]; nối bằng & thì chồng các bản thu lên nhau; k: là bản trong bộ hiệu ứng CC0 */
const ONE = {
  step: [0.5, '487862', '487864', '487869', '487863', '487866', '487868'], open: [0.95, '723850@0+2.2', '620310@0+2'], land: [0.8, '819656@0+1.2', '540272'], thud: [0.9, '504626@0+1.1'],
  slide: [0.6, '630008', '504383'], skid: [0.55, '637161'], bump: [0.9, '332058', '592388@0+2'], ruin: [1.1, '487142@0+6'], fence: [0.8, '536777', '109359@0+1.3'],
  head: [1, 'k:impact/kenney-impact-impactpunch-heavy-001&k:ding/kenney-interface-glass-001|volume=1.6', 'k:impact/kenney-impact-impactpunch-heavy-000&k:ding/kenney-interface-glass-001|asetrate=48500,aresample=44100,volume=1.6'],
}
/** Vòng lặp: đầu và cuối hoà vào nhau nên không nghe chỗ nối. */
const LOOP = { wind: [0.9, '523374@11.5+16|highpass=f=110,treble=g=3:f=2500'], rush: [1, '523374@12+15|highpass=f=260,treble=g=9:f=1100,lowpass=f=7500&523374@11.5+15.5|asetrate=33000,aresample=44100,highpass=f=170,treble=g=6:f=1500'], flap: [0.8, '406380@4+7'], moto: [0.8, '119455@3+5'], plane: [0.8, '270271@0.2+4.4'], heli: [0.9, '232818@1+5'], field: [0.6, '523374@4+15'] }
const read = (q) => { const l = q.split('&').map(one); if (l.length < 2) return l[0]; const n = Math[q.includes('@') ? 'min' : 'max'](...l.map((x) => x.length)), z = new Float32Array(n); for (const x of l) for (let i = 0; i < Math.min(n, x.length); i++) z[i] += x[i]; return z }
const one = (q0) => { const [q, fx] = q0.split('|'), m = q.match(/^(k:[\w/-]+|\d+)(?:@([\d.]+))?(?:\+([\d.]+))?$/), b = execFileSync('ffmpeg', ['-v', 'error', ...(m[2] ? ['-ss', m[2]] : []), ...(m[3] ? ['-t', m[3]] : []), '-i', m[1][0] === 'k' ? join(KIT, m[1].slice(2) + '.ogg') : join(src, m[1] + '.mp3'), ...(fx ? ['-af', fx] : []), '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 3e8 }); return Float32Array.from({ length: b.length >> 2 }, (_, i) => b.readFloatLE(i * 4)) }
const peak = (x) => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0), rms = (x) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length)
const parts = [], map = { one: {}, loop: {} }; let at = 0
const put = (x) => { const s = at / SR; parts.push(x, new Float32Array(SR * 0.08 | 0)); at += x.length + (SR * 0.08 | 0); return s }
{ const m = new Float32Array(SR * 0.3 | 0); for (let i = 0; i < 40; i++) m[SR * 0.1 + i | 0] = i < 20 ? 0.9 : -0.9; put(m) }
for (const [k, [g, ...l]] of Object.entries(ONE)) map.one[k] = [g, ...l.map((q) => {
  let x = read(q); const p = peak(x); let a = 0, b = x.length - 1; while (Math.abs(x[a]) < p * 0.05) a++; while (Math.abs(x[b]) < p * 0.015) b--
  x = x.slice(Math.max(0, a - 80), b + 1); const w = SR * 0.08 | 0; let top = 0; for (let i = 0; i + w <= x.length; i += w >> 2) top = Math.max(top, rms(x.subarray(i, i + w)))
  const n = Math.min(0.2 / top, 0.92 / p), f = Math.min(x.length >> 1, SR * (q.includes('+') ? 0.35 : 0.04) | 0); for (let i = 0; i < x.length; i++) x[i] *= n * Math.min(1, i / 60, (x.length - i) / f)
  return [+put(x).toFixed(4), +(x.length / SR).toFixed(4)]
})]
for (const [k, [g, q]] of Object.entries(LOOP)) {
  const x = read(q), f = SR * 0.6 | 0, n = x.length - f, y = x.slice(0, n), pad = SR * 0.15 | 0
  for (let i = 0; i < f; i++) { const u = i / f; y[i] = x[i] * Math.sqrt(u) + x[n + i] * Math.sqrt(1 - u) }
  const s = Math.min(0.13 / rms(y), 0.92 / peak(y)), z = new Float32Array(n + pad * 2); for (let i = 0; i < z.length; i++) z[i] = y[(i - pad + n) % n] * s
  map.loop[k] = [g, +(put(z) + pad / SR).toFixed(4), +(n / SR).toFixed(4)]
}
const all = new Float32Array(at); { let o = 0; for (const p of parts) { all.set(p, o); o += p.length } }
const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-b:a', '72k', join(out, 'field.mp3')], { input: Buffer.from(all.buffer), maxBuffer: 1e8 }); if (r.status) throw new Error(String(r.stderr))
writeFileSync(join(out, 'field.json'), JSON.stringify(map)); console.log((at / SR).toFixed(1), 'giây')
