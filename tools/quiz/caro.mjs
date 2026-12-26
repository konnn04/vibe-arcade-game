// Dựng thế đố caro: máy tự đấu, gặp thế có chuỗi bốn liên tục dẫn tới thắng thì giữ lại.  node tools/quiz/caro.mjs
import { writeFileSync } from 'node:fs'
import { BRAINS, chain, lineAt, think, wins } from '../../games/caro/engine.ts'
const mul = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const all = (g) => { let q = g.next(); while (!q.done) q = g.next(); return q.value }, n = 15, want = { 2: 5, 3: 8, 4: 8, 5: 6, 6: 3 }, got = { 2: [], 3: [], 4: [], 5: [], 6: [] }, t0 = Date.now()
for (let seed = 1; Date.now() - t0 < 80000 && Object.keys(want).some((k) => got[k].length < want[k]); seed++) {
  const r = mul(seed * 97 + 13), b = Array(225).fill(0); let who = 1; for (let i = 0; i < 5; i++) { b[(4 + Math.floor(r() * 7)) * 15 + 4 + Math.floor(r() * 7)] = 1 + (i % 2) }
  for (let k = 0; k < 110; k++) {
    if (k > 11 && !wins(b, n, who, false).length && !wins(b, n, 3 - who, false).length) {
      const L = all(chain([...b], n, who, 3 - who, 6, false)); const d = L && (L.length + 1) / 2
      if (d && got[d] && got[d].length < want[d] && b.filter(Boolean).length < 46) { got[d].push([d, b.map((v) => (v ? (v === who ? 'x' : 'o') : '.')).join('')]); break }
      if (d) break
    }
    const c = all(think(b, n, who, [3 - who], false, { ...BRAINS[4], slip: 0.1, def: 4, vcf: 0 }, r)); b[c] = who; if (lineAt(b, n, c)) break; who = 3 - who
  }
}
const pack = (s) => s.replace(/\.+/g, (m) => String(m.length) + ',').replace(/,$/, '')
const out = Object.values(got).flat(); writeFileSync(new URL('../../games/caro/quiz.ts', import.meta.url), `/** Thế đố: [số nước để thắng, bàn 15×15]. x đi trước, số là chỗ trống liền nhau. Sinh bằng tools/quiz/caro.mjs. */\nexport const QUIZ: [number, string][] = [\n${out.map(([d, s]) => `  [${d}, '${pack(s)}'],`).join('\n')}\n]\nexport const unpack = (s: string) => { const b: number[] = []; for (const [, k, c] of s.matchAll(/(\\d+),?|([xo])/g)) if (k) b.push(...Array(Number(k)).fill(0)); else b.push(c === 'x' ? 1 : 2); while (b.length < 225) b.push(0); return b }\n`)
console.log(Object.entries(got).map(([k, v]) => k + ':' + v.length).join(' '), (Date.now() - t0) / 1000 | 0, 's')
