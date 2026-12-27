import type { Floor } from './gen'
/** Bản đồ nhỏ của tầng, dùng cho cả màn hình lẫn điện thoại. at: phòng của từng người, i: mình là ai. */
const ICO: Record<string, string> = { chest: '#ffcf3a', shop: '#7ae08a', statue: '#8ad8ff', forge: '#ff9a4a', trial: '#c08aff', hidden: '#ffe96a', boss: '#ff4a5a', exit: '#8af0ff', elite: '#ff8a4a' }
export function mini(f: Floor, rm: string, spots: number[], cols: string[], me = -1) {
  const seen = f.rooms.filter((q) => rm[q.i] !== '0'), x0 = Math.min(...seen.map((q) => q.gx)), x1 = Math.max(...seen.map((q) => q.gx)), y0 = Math.min(...seen.map((q) => q.gy)), y1 = Math.max(...seen.map((q) => q.gy)), X = (g: number) => (g - x0) * 26 + 13, Y = (g: number) => (g - y0) * 22 + 11
  let s = ''
  for (const q of seen) for (const o of q.to) if (o > q.i || rm[o] === '0') { const p = f.rooms[o]; if (rm[o] === '0' && (p.k === 'hidden' || rm[q.i] !== '3')) continue; if (rm[o] === '0') continue; s += `<path d="M${X(q.gx)} ${Y(q.gy)}L${X(p.gx)} ${Y(p.gy)}" stroke="#9a94b8" stroke-width="4"/>` }
  for (const q of seen) { const big = q.k === 'fight' || q.k === 'elite' || q.k === 'boss' || q.k === 'trial', w = big ? 20 : 15, h = big ? 16 : 12, v = rm[q.i]; s += `<rect x="${X(q.gx) - w / 2}" y="${Y(q.gy) - h / 2}" width="${w}" height="${h}" rx="3" fill="${v === '2' ? '#ff5a4a' : v === '3' ? '#e8e2f4' : '#5a5474'}" stroke="#1b1530" stroke-width="1.5"/>`; if (ICO[q.k] && v !== '2') s += `<circle cx="${X(q.gx)}" cy="${Y(q.gy)}" r="3.6" fill="${ICO[q.k]}" stroke="#1b1530"/>` }
  spots.forEach((r, i) => { const q = f.rooms[r]; if (!q || rm[r] === '0') return; const n = spots.slice(0, i).filter((o) => o === r).length; s += `<circle cx="${X(q.gx) - 6 + (n % 4) * 4}" cy="${Y(q.gy) + 5 - ((n / 4) | 0) * 4}" r="${i === me ? 3.4 : 2.4}" fill="${cols[i]}" stroke="#fff" stroke-width="${i === me ? 1.2 : 0.5}"/>` })
  return `<svg viewBox="0 0 ${(x1 - x0 + 1) * 26} ${(y1 - y0 + 1) * 22}">${s}</svg>`
}
