/** Đóng gói bài cho game nhảy: node tools/sound/rhythm.mts <thư mục mp3>. Cắt đúng đầu ô nhịp, nén, phân tích rồi ghi games/dance/tracks.ts. */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { analyze, type Track } from '../../games/dance/analyze.ts'
import { SONGS } from './rhythm-list.mts'
const dir = process.argv[2], out = 'games/dance/audio'; mkdirSync(out, { recursive: true })
const read = (f: string) => { const b = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', '22050', '-f', 'f32le', '-'], { maxBuffer: 1e9 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3))) }
// Bài đã đóng gói mà không còn tệp gốc thì giữ nguyên dòng cũ
const old = readFileSync('games/dance/tracks.ts', 'utf8').split('\n')
const rows: string[] = []; let kb = 0
for (const [id, name, by, color, hard, skip = 0, first] of SONGS) {
  const src = `${dir}/${id}.mp3`; if (!existsSync(src)) { const l = old.find((q) => q.startsWith(`  ["${id}"`)); l ? rows.push(l) : console.log(id, 'chưa có'); continue }
  const r = analyze(read(src), first), q = 960 / r.bpm, n = Math.min(r.form.length - skip, Math.floor(108 / q)), cut = (s: string, k: number) => s.slice(skip * k, (skip + n) * k), dst = `${out}/${id}.mp3`, len = n * q
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(r.off + skip * q), '-i', src, '-t', String(len + 1.2), '-af', `loudnorm=I=-14:TP=-1.5,afade=t=out:st=${len - 0.6}:d=1.8`, '-ar', '44100', '-b:a', '112k', dst])
  // Nghe lại bản đã nén: nhịp phải y nguyên và phách đầu nằm sát giây 0
  const v = analyze(read(dst)), beat = 60 / r.bpm / (first === undefined ? 1 : 2), d = ((v.off / beat + 0.5) % 1 - 0.5) * beat, t: Track = { bpm: r.bpm, off: 0, lo: cut(r.lo, 64), hi: cut(r.hi, 64), pit: cut(r.pit, 64), form: cut(r.form, 1), sure: r.sure }
  kb += statSync(dst).size / 1024; console.log(id.padEnd(9), r.bpm, 'nghe lại', v.bpm, 'lệch', Math.round(d * 1000) + ' ms', Math.round(len) + ' s', t.form, 'chắc', r.sure)
  rows.push(`  [${JSON.stringify(id)}, ${JSON.stringify(name)}, ${JSON.stringify(by)}, new URL('./audio/${id}.mp3', import.meta.url).href, ${JSON.stringify(t)}, ${JSON.stringify(color)}, ${hard}],`)
}
writeFileSync('games/dance/tracks.ts', `import type { Track } from './analyze'\n/** Bài thu sẵn, sinh bằng tools/sound/rhythm.mts. Đừng sửa tay. */\nexport const REC: [id: string, name: string, by: string, file: string, tr: Track, color: [string, string], hard: number][] = [\n${rows.join('\n')}\n]\n`)
console.log(rows.length, 'bài', Math.round(kb), 'KB')
