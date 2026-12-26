// Sinh cờ thế: node tools/quiz/tuong.mjs <hạt giống> <giây>. Mỗi thế có đúng một nước đầu, bỏ quân thừa.
import { createServer } from 'vite'
const [seed, sec] = process.argv.slice(2).map(Number), s = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true }, configFile: false }), E = await s.ssrLoadModule('/games/tuong/engine.ts')
let q = seed * 7919 + 13; const r = () => ((q = (q * 48271) % 2147483647) / 2147483647), pick = (a) => a[Math.floor(r() * a.length)], end = Date.now() + sec * 1000, out = [], want = [0, 0, 6, 7, 7, 3]
const sol = (b, n) => { for (let k = 1; k <= n; k++) { const L = E.mates(b, k, { n: 25000 }); if (L.length) return [k, L] } return [99, []] }
while (Date.now() < end && want.some(Boolean)) {
  const b = Array(90).fill(0), put = (c, L) => { const F = L.filter((i) => !b[i]); if (F.length) b[pick(F)] = c }, all = (f) => Array.from({ length: 90 }, (_, i) => i).filter((i) => f(i % 9, Math.floor(i / 9)))
  put(-1, all((x, y) => x > 2 && x < 6 && y < 3)); put(1, all((x, y) => x > 2 && x < 6 && y > 7)); for (let i = 0, n = Math.floor(r() * 3); i < n; i++) put(-2, [3, 5, 13, 21, 23]); for (let i = 0, n = Math.floor(r() * 3); i < n; i++) put(-3, [2, 6, 18, 22, 26, 38, 42])
  for (const c of pick([[5, 4], [5, 6], [5, 5], [5, 4, 6], [4, 6, 7], [5, 7, 7], [4, 4, 6], [5, 6, 6], [5, 5, 4], [5, 4, 7], [6, 6, 7, 4], [5, 5, 6, 7], [5, 4, 6, 7]])) put(c, all((x, y) => (c === 7 ? y > 0 && y < 5 : c === 4 ? y < 6 : y < 10)))
  for (let i = 0, n = 1 + Math.floor(r() * 3); i < n; i++) { const c = pick([-5, -4, -6, -7]); put(c, all((x, y) => (c === -7 ? y > 4 && y < 9 : y > 0))) }
  if (E.checked(b, true) || E.checked(b, false)) continue; let [n, L] = sol(b, 5); if (n < 2 || n > 5 || L.length !== 1 || !want[n]) continue
  // Bỏ quân Đỏ không dính tới lời giải, rồi quân Đen thừa
  for (let i = 0; i < 90; i++) if (b[i] && Math.abs(b[i]) !== 1) { const c = b[i]; b[i] = 0; const [k, M] = sol(b, n); if (!(k === n && M.length === 1 && M[0] === L[0]) || (c < 0 && r() < 0.55)) b[i] = c }
  const P = b.filter((c) => c > 1).length; if (P < 2) continue; if (E.checked(b, true) || E.checked(b, false)) continue; const [k, M] = sol(b, n); if (k !== n || M.length !== 1) continue; want[n]--; out.push([n, b.map((c) => (c ? (c > 0 ? 'KSTMXPB'[c - 1] : 'kstmxpb'[-c - 1]) : '.')).join('').replace(/\.+/g, (d) => d.length + '.')])
}
console.log(JSON.stringify(out)); await s.close(); process.exit(0)
