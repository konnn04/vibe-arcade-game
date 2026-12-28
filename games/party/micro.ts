/** Chợ Chớp Nhoáng: trò vài giây chơi ngay trên điện thoại. D là đề chung cả làng, s là tình trạng từng người. */
import { msg, type Text } from '@arcade/sdk'
import type { Arena, Dot, Icon, Pad, Pl } from './core'

const { abs, min, max, floor, sin, cos, PI, hypot } = Math
export interface Micro {
  id: string; say: string; icon: Icon; boss?: boolean; /** Hết giờ mà chưa sai thì thắng. */ hold?: boolean
  make(G: Arena): any
  pad(D: any, s: any, t: number): Pad
  /** Trả true là xong, false là hỏng, không trả gì là chưa. */
  act(D: any, s: any, p: Pl, t: number, dt: number): boolean | void
  /** Máy chơi giỏi: bấm cho đúng. */
  solve(D: any, s: any, p: Pl, G: Arena, t: number): void
  /** TV cần hiện gì thêm. */
  tv?(D: any, t: number): Text
}
const ARROW = ['↑', '→', '↓', '←']
const items = (l: (string | number)[], big = false) => l.map((v) => (big ? { t: ' ', big: String(v) } : { t: String(v) }))
/** Chọn một đáp án: đúng thắng, sai thua. */
function choose(id: string, say: string, q: (G: Arena) => { opt: (string | number)[]; ans: number; hint?: Text; draw?: Dot[]; hide?: number; cols?: number; colors?: string[]; tv?: Text }): Micro {
  return {
    id, say, icon: 'pick', make: q,
    pad: (D, _, t) => (D.hide && t < D.hide ? { ui: 'wait', big: D.hint } : { ui: 'pick', cols: D.cols ?? D.opt.length, hint: D.hide ? undefined : D.hint, draw: D.hide ? undefined : D.draw, items: D.colors ? D.opt.map((o: any, i: number) => ({ t: String(o), c: D.colors[i] })) : items(D.opt) }),
    act: (D, _, p, t) => (p.pk >= 0 && !(D.hide && t < D.hide) ? p.pk === D.ans : undefined),
    solve: (D, _, p, G, t) => { if (!D.hide || t > D.hide) G.choose(p, D.ans) },
    tv: (D) => D.tv ?? '',
  }
}
const four = (G: Arena, ans: number, near = 4) => { const s = new Set([ans]); while (s.size < 4) s.add(max(0, ans + G.int(-near, near))); const opt = G.shuffle([...s]); return { opt, ans: opt.indexOf(ans) } }
const pickSym = (G: Arena, n: number) => G.shuffle(['🐔', '🐸', '🐟', '🌸', '🍉', '🥁', '🪁', '🏮', '🐘', '🌙', '🐃', '🦆']).slice(0, n)
const ptr = (p: Pl) => p.in.d

export const MICROS: Micro[] = [
  { id: 'muoi', say: 'Đập muỗi!', icon: 'tap', make: (G) => ({ at: G.range(0.8, 2.4) }),
    pad: (D, _, t) => ({ ui: 'tap', a: 'Đập!', big: t < D.at ? '...' : '🦟' }),
    act: (D, _, p, t) => (p.da ? t >= D.at : undefined), solve: (D, _, p, G, t) => { if (t > D.at + 0.25) G.tapA(p) } },
  { id: 'mo', say: 'Gõ mõ tám cái!', icon: 'tap', make: () => ({ n: 8 }),
    pad: (D, s) => ({ ui: 'tap', a: 'Cốc!', big: String(max(0, D.n - (s.n ?? 0))) }),
    act: (D, s, p) => ((s.n = (s.n ?? 0) + p.da) >= D.n ? true : undefined), solve: (_, s, p, G, t) => { if (t > 0.5 && t - (s.l ?? 0) > 0.14) { s.l = t; G.tapA(p) } } },
  { id: 'im', say: 'Đừng chạm!', icon: 'eye', hold: true, make: () => ({}),
    pad: () => ({ ui: 'tap', a: 'Bấm đi mà', big: '🤫' }),
    act: (_, __, p) => (p.da ? false : undefined), solve: () => {} },
  { id: 'vuot', say: 'Vuốt theo!', icon: 'swipe', make: (G) => ({ d: G.int(0, 3) }),
    pad: (D) => ({ ui: 'swipe', big: ARROW[D.d] }), act: (D, _, p) => (p.sw >= 0 ? p.sw === D.d : undefined), solve: (D, _, p, G, t) => { if (t > 0.7) G.swipe(p, D.d) } },
  { id: 'nguoc', say: 'Làm ngược!', icon: 'swipe', make: (G) => ({ d: G.int(0, 3) }),
    pad: (D) => ({ ui: 'swipe', big: ARROW[D.d] }), act: (D, _, p) => (p.sw >= 0 ? p.sw === (D.d + 2) % 4 : undefined), solve: (D, _, p, G, t) => { if (t > 0.9) G.swipe(p, (D.d + 2) % 4) } },
  choose('lac', 'Con nào lạc đàn?', (G) => { const [a, b] = pickSym(G, 2), k = G.int(0, 8); return { opt: [...Array(9)].map((_, i) => (i === k ? b : a)), ans: k, cols: 3 } }),
  choose('dem', 'Đếm nhanh!', (G) => { const n = G.int(3, 8), [e, f] = pickSym(G, 2), l = G.shuffle([...Array(n).fill(e), ...Array(G.int(2, 4)).fill(f)]); return { ...four(G, n, 2), hint: msg('Mấy {0}?', e), draw: l.map((t, i): Dot => ({ x: ((i % 6) + 0.5) / 6, y: i < 6 ? 0.3 : 0.7, k: 'text', t, s: 0.14 })) } }),
  choose('lon', 'Số to nhất!', (G) => { const s = new Set<number>(); while (s.size < 4) s.add(G.int(10, 99)); const opt = [...s]; return { opt, ans: opt.indexOf(Math.max(...opt)) } }),
  choose('mau', 'Đúng màu chữ!', (G) => { const names = ['Đỏ', 'Xanh', 'Vàng', 'Tím'], cs = ['#ff5a4a', '#4ab0ff', '#ffc12e', '#b06aff'], ink = G.int(0, 3), word = (ink + G.int(1, 3)) % 4; return { opt: names, ans: ink, draw: [{ x: 0.5, y: 0.5, k: 'text', t: names[word], c: cs[ink], s: 0.3 }], hint: 'Chữ được tô màu gì?' } }),
  choose('cong', 'Tính lẹ!', (G) => { const a = G.int(2, 9), b = G.int(2, 9); return { ...four(G, a + b, 3), hint: `${a} + ${b} = ?` } }),
  choose('nho', 'Nhớ kỹ!', (G) => { const l = pickSym(G, 4), k = G.int(0, 3); return { opt: l, ans: k, hide: 1.6, hint: l[k] } }),
  choose('doi', 'Tìm cặp!', (G) => { const [a, b, c, d] = pickSym(G, 4), opt = G.shuffle([a, b, c, d]); return { opt, ans: opt.indexOf(a), draw: [{ x: 0.5, y: 0.5, k: 'text', t: a, s: 0.4 }] } }),
  choose('tv', 'Nhìn TV!', (G) => { const d = G.int(0, 3); return { opt: ARROW, ans: d, tv: ARROW[d], hint: 'Mũi tên trên TV chỉ đâu?' } }),
  choose('can', 'Bên nào nặng hơn?', (G) => { const a = G.int(2, 7); let b = G.int(2, 7); if (b === a) b++; const [x] = pickSym(G, 1); return { opt: ['◀', '▶'], ans: a > b ? 0 : 1, draw: [a, b].flatMap((n, side) => [...Array(n)].map((_, i): Dot => ({ x: (side ? 0.6 : 0.1) + (i % 3) * 0.14, y: 0.2 + floor(i / 3) * 0.28, k: 'text', t: x, s: 0.12 }))) } }),
  choose('oan', 'Thắng tay này!', (G) => { const h = G.int(0, 2), e = ['✊', '✋', '✌️']; return { opt: e, ans: (h + 1) % 3, draw: [{ x: 0.5, y: 0.5, k: 'text', t: e[h], s: 0.42 }], hint: 'Ra gì thì thắng?' } }),
  choose('thieu', 'Thiếu số nào?', (G) => { const miss = G.int(1, 6), l = G.shuffle([1, 2, 3, 4, 5, 6].filter((n) => n !== miss)); return { ...four(G, miss, 2), draw: l.map((n, i): Dot => ({ x: (i + 0.5) / 5, y: 0.5, k: 'text', t: String(n), s: 0.2 })) } }),
  { id: 'giu', say: 'Giữ rồi nhả đúng chỗ!', icon: 'hold', make: (G) => ({ lo: G.range(0.45, 0.65) }),
    pad: (D, s) => ({ ui: 'tap', a: 'Giữ', meter: s.v ?? 0, zone: [D.lo, D.lo + 0.25] }),
    act: (D, s, p, _, dt) => { if (p.in.h) { s.v = min(1, (s.v ?? 0) + dt * 0.55); s.h = true } else if (s.h) return s.v >= D.lo - 0.03 && s.v <= D.lo + 0.28; if (s.v >= 1) return false }, solve: (D, s, p, _, t) => { p.in.h = t > 0.4 && (s.v ?? 0) < D.lo + 0.1 } },
  { id: 'kim', say: 'Chặn kim đúng vạch!', icon: 'tap', make: (G) => ({ lo: G.range(0.2, 0.6), sp: G.range(1.6, 2.3) }),
    pad: (D, _, t) => ({ ui: 'tap', a: 'Chặn!', meter: abs(((t * D.sp * 0.5) % 2) - 1), zone: [D.lo, D.lo + 0.24] }),
    act: (D, _, p, t) => { if (!p.da) return; const m = abs((((t - 0.07) * D.sp * 0.5) % 2) - 1); return m >= D.lo - 0.07 && m <= D.lo + 0.31 }, solve: (D, _, p, G, t) => { const m = abs((((t - 0.07) * D.sp * 0.5) % 2) - 1); if (t > 0.4 && abs(m - D.lo - 0.12) < 0.06) G.tapA(p) } },
  { id: 'keo', say: 'Thả vào giỏ!', icon: 'drag', make: (G) => ({ x: G.range(0.6, 0.85), y: G.range(0.2, 0.8), fx: G.range(0.15, 0.35), fy: G.range(0.2, 0.8), e: pickSym(G, 1)[0] }),
    pad: (D, s) => ({ ui: 'drag', draw: [{ x: D.x, y: D.y, k: 'ring', s: 0.13, c: '#ffd23f' }, { x: s.x ?? D.fx, y: s.y ?? D.fy, k: 'text', t: D.e, s: 0.18 }] }),
    act: (D, s, p) => { const [x, y, down] = ptr(p); if (down && (s.hold || hypot(x - D.fx, y - D.fy) < 0.22)) { s.hold = true; s.x = x; s.y = y; if (hypot(x - D.x, y - D.y) < 0.1) return true } else if (!down) s.hold = false }, solve: (D, _, p, __, t) => { const k = min(1, max(0, (t - 0.5) / 1.2)); p.in.d = [D.fx + (D.x - D.fx) * k, D.fy + (D.y - D.fy) * k, t > 0.4 ? 1 : 0] } },
  { id: 'vao', say: 'Đứng vào vòng!', icon: 'stick', make: (G) => { const a = G.range(0, 6.28); return { x: 0.5 + cos(a) * 0.32, y: 0.5 + sin(a) * 0.32 } },
    pad: (D, s) => ({ ui: 'stick', draw: [{ x: D.x, y: D.y, k: 'ring', s: 0.11, c: '#5ae07a' }, { x: s.x ?? 0.5, y: s.y ?? 0.5, k: 'dot', s: 0.05, c: '#ffffff' }] }),
    act: (D, s, p, _, dt) => { s.x = max(0, min(1, (s.x ?? 0.5) + p.in.x * dt * 0.55)); s.y = max(0, min(1, (s.y ?? 0.5) + p.in.y * dt * 0.55)); if (hypot(s.x - D.x, s.y - D.y) < 0.08) return true }, solve: (D, s, p) => { const x = D.x - (s.x ?? 0.5), y = D.y - (s.y ?? 0.5), d = hypot(x, y) || 1; p.in.x = x / d; p.in.y = y / d } },
  { id: 'ne', say: 'Né dừa rụng!', icon: 'stick', hold: true, make: (G) => ({ l: [...Array(4)].map((_, i) => ({ at: 0.3 + i * 0.75, x: G.range(0.15, 0.85) })) }),
    pad: (D, s, t) => ({ ui: 'stick', draw: [...D.l.filter((q: any) => t > q.at - 0.2 && t < q.at + 1.2).map((q: any): Dot => ({ x: q.x, y: max(0, (t - q.at) * 0.85), k: 'text', t: '🥥', s: 0.16 })), { x: s.x ?? 0.5, y: 0.85, k: 'text', t: '🐸', s: 0.15 }] }),
    act: (D, s, p, t, dt) => { s.x = max(0.05, min(0.95, (s.x ?? 0.5) + p.in.x * dt * 0.9)); if (D.l.some((q: any) => abs((t - q.at) * 0.85 - 0.85) < 0.06 && abs(q.x - s.x) < 0.1)) return false }, solve: (D, s, p, _, t) => { const q = D.l.find((q: any) => (t - q.at) * 0.85 < 0.95 && t > q.at), x = s.x ?? 0.5; p.in.x = q && abs(q.x - x) < 0.22 ? (x > q.x ? (x > 0.85 ? -1 : 1) : x < 0.15 ? 1 : -1) : 0 } },
  { id: 'lau', say: 'Lau cho sạch!', icon: 'drag', make: (G) => ({ l: [...Array(6)].map((_, i) => ({ x: 0.2 + (i % 3) * 0.3 + G.range(-0.06, 0.06), y: i < 3 ? 0.32 : 0.7 })) }),
    pad: (D, s) => ({ ui: 'drag', draw: D.l.filter((_: any, i: number) => !s[i]).map((q: any): Dot => ({ x: q.x, y: q.y, k: 'dot', s: 0.075, c: '#8a6a3a' })) }),
    act: (D, s, p) => { const [x, y, down] = ptr(p); if (down) D.l.forEach((q: any, i: number) => { if (hypot(q.x - x, q.y - y) < 0.13) s[i] = 1 }); if (D.l.every((_: any, i: number) => s[i])) return true }, solve: (D, s, p, _, t) => { const i = D.l.findIndex((_: any, i: number) => !s[i]); if (t > 0.5 && i >= 0 && t - (s.l ?? 0) > 0.25) { s.l = t; p.in.d = [D.l[i].x, D.l[i].y, 1] } } },
  { id: 'noi', say: 'Chạm 1 tới 5!', icon: 'pick', make: (G) => ({ order: G.shuffle([1, 2, 3, 4, 5, 6].slice(0, 5)) }),
    pad: (D, s) => ({ ui: 'pick', cols: 5, items: D.order.map((n: number) => ({ t: String(n), off: n <= (s.n ?? 0) })) }),
    act: (D, s, p) => { if (p.pk < 0) return; if (D.order[p.pk] !== (s.n ?? 0) + 1) return false; s.n = (s.n ?? 0) + 1; if (s.n >= 5) return true }, solve: (D, s, p, G, t) => { if (t > 0.4 && t - (s.l ?? 0) > 0.3) { s.l = t; G.choose(p, D.order.indexOf((s.n ?? 0) + 1)) } } },
  { id: 'lacm', say: 'Lắc cho rụng!', icon: 'shake', make: () => ({ n: 7 }),
    pad: (D, s) => ({ ui: 'shake', meter: min(1, (s.n ?? 0) / D.n), zone: [0.98, 1] }),
    act: (D, s, p) => ((s.n = (s.n ?? 0) + p.dk + p.da) >= D.n ? true : undefined), solve: (_, s, p, __, t) => { if (t > 0.4 && t - (s.l ?? 0) > 0.17) { s.l = t; p.in.k++ } } },
  { id: 'nghieng', say: 'Nghiêng cho bi lăn vào lỗ!', icon: 'tilt', make: (G) => ({ x: G.r() < 0.5 ? 0.15 : 0.85 }),
    pad: (D, s) => ({ ui: 'tilt', draw: [{ x: D.x, y: 0.5, k: 'ring', s: 0.13, c: '#ffd23f' }, { x: s.x ?? 0.5, y: 0.5, k: 'dot', s: 0.07, c: '#ffffff' }] }),
    act: (D, s, p, _, dt) => { s.x = max(0, min(1, (s.x ?? 0.5) + p.in.x * dt * 0.7)); if (abs(s.x - D.x) < 0.06) { s.k = (s.k ?? 0) + dt; if (s.k > 0.15) return true } }, solve: (D, s, p) => { p.in.x = D.x > (s.x ?? 0.5) ? 1 : -1; if (abs(D.x - (s.x ?? 0.5)) < 0.05) p.in.x = 0 } },
  { id: 'xoay', say: 'Quay hai vòng!', icon: 'circle', make: () => ({}),
    pad: (_, s) => ({ ui: 'drag', draw: [{ x: 0.5, y: 0.5, k: 'ring', s: 0.3, c: '#ffd23f' }, { x: 0.5, y: 0.5, k: 'text', t: '🌀', s: 0.2 }], meter: min(1, abs(s.a ?? 0) / (PI * 4)), zone: [0.98, 1] }),
    act: (_, s, p) => { const [x, y, down] = ptr(p); if (!down) { s.l = undefined; return } const a = Math.atan2(y - 0.5, x - 0.5); if (s.l !== undefined) { let d = a - s.l; d -= Math.round(d / (PI * 2)) * PI * 2; s.a = (s.a ?? 0) + d } s.l = a; if (abs(s.a ?? 0) > PI * 3.8) return true }, solve: (_, __, p, ___, t) => { const a = max(0, t - 0.4) * 7; p.in.d = [0.5 + cos(a) * 0.3, 0.5 + sin(a) * 0.3, t > 0.3 ? 1 : 0] } },
  { id: 'vit', say: 'Bắt hết vịt, chừa pháo!', icon: 'pick', make: (G) => ({ l: G.shuffle(['🦆', '🦆', '🦆', '💣', '💣', '🦆']) }),
    pad: (D, s) => ({ ui: 'pick', cols: 3, items: D.l.map((e: string, i: number) => ({ t: ' ', big: s[i] ? '·' : e, off: !!s[i] })) }),
    act: (D, s, p) => { if (p.pk < 0) return; if (D.l[p.pk] !== '🦆') return false; s[p.pk] = 1; if (D.l.every((e: string, i: number) => e !== '🦆' || s[i])) return true }, solve: (D, s, p, G, t) => { const i = D.l.findIndex((e: string, i: number) => e === '🦆' && !s[i]); if (t > 0.4 && i >= 0 && t - (s.l ?? 0) > 0.3) { s.l = t; G.choose(p, i) } } },
  { id: 'day', say: 'Bấm theo mũi tên!', icon: 'pick', make: (G) => ({ l: [G.int(0, 3), G.int(0, 3), G.int(0, 3)] }),
    pad: (D, s) => ({ ui: 'pick', cols: 4, draw: D.l.map((d: number, i: number): Dot => ({ x: 0.25 + i * 0.25, y: 0.5, k: 'text', t: ARROW[d], c: i < (s.n ?? 0) ? '#5ae07a' : '#fff4dc', s: 0.28 })), items: items(ARROW) }),
    act: (D, s, p) => { if (p.pk < 0) return; if (p.pk !== D.l[s.n ?? 0]) return false; s.n = (s.n ?? 0) + 1; if (s.n >= 3) return true }, solve: (D, s, p, G, t) => { if (t > 0.5 && t - (s.l ?? 0) > 0.35) { s.l = t; G.choose(p, D.l[s.n ?? 0]) } } },
  { id: 'nhip', say: 'Gõ đúng tiếng thứ tư!', icon: 'tap', make: () => ({ b: 0.6 }),
    pad: (D, _, t) => ({ ui: 'tap', a: 'Gõ!', big: ['●○○○', '●●○○', '●●●○', '?'][min(3, floor(t / D.b))] }),
    act: (D, _, p, t) => (p.da ? abs(t - 0.07 - D.b * 3.5) < 0.34 : undefined), solve: (D, _, p, G, t) => { if (t > D.b * 3.5) G.tapA(p) }, tv: (D, t) => (t < D.b * 3 ? String(1 + floor(t / D.b)) : '') },
  { id: 'ca', say: 'Chụp con cá!', icon: 'drag', make: (G) => ({ a: G.range(0, 6), sp: G.range(1.6, 2.4) }),
    pad: (D, _, t) => ({ ui: 'drag', draw: [{ x: 0.5 + sin(D.a + t * D.sp) * 0.34, y: 0.5 + sin(D.a * 2 + t * D.sp * 1.4) * 0.26, k: 'text', t: '🐟', s: 0.17 }] }),
    act: (D, s, p, t) => { const [x, y, down] = ptr(p); if (down && !s.d) { const u = t - 0.07; s.d = true; return hypot(x - 0.5 - sin(D.a + u * D.sp) * 0.34, y - 0.5 - sin(D.a * 2 + u * D.sp * 1.4) * 0.26) < 0.15 } s.d = !!down }, solve: (D, _, p, __, t) => { const u = t - 0.07; p.in.d = [0.5 + sin(D.a + u * D.sp) * 0.34, 0.5 + sin(D.a * 2 + u * D.sp * 1.4) * 0.26, t > 0.9 ? 1 : 0] } },
  { id: 'net', say: 'Tô theo vạch!', icon: 'trace', make: (G) => ({ y: [G.range(0.25, 0.75), G.range(0.25, 0.75), G.range(0.25, 0.75)] }),
    pad: (D, s) => ({ ui: 'drag', draw: [...Array(11)].map((_, i): Dot => ({ x: 0.1 + i * 0.08, y: line(D, i / 10), k: 'dot', s: 0.035, c: i < (s.n ?? 0) ? '#5ae07a' : '#8a7a9a' })) }),
    act: (D, s, p) => { const [x, y, down] = ptr(p); if (down) while ((s.n ?? 0) < 11 && x >= 0.1 + (s.n ?? 0) * 0.08 - 0.04 && abs(y - line(D, (s.n ?? 0) / 10)) < 0.14) s.n = (s.n ?? 0) + 1; if (s.n >= 11) return true }, solve: (D, _, p, __, t) => { const u = min(1, max(0, (t - 0.4) / 1.6)); p.in.d = [0.1 + u * 0.8, line(D, u), t > 0.4 ? 1 : 0] } },
  // Trùm: dài hơn, khó hơn, thắng được thêm một mạng
  { id: 'trumlan', say: 'Trùm Lân: chạm hết ngọc!', icon: 'drag', boss: true, make: (G) => ({ l: [...Array(9)].map(() => ({ x: G.range(0.12, 0.88), y: G.range(0.18, 0.82) })) }),
    pad: (D, s) => { const i = s.n ?? 0, q = D.l[i]; return { ui: 'drag', big: msg('Còn {0}', 9 - i), draw: q ? [{ x: q.x, y: q.y, k: 'text', t: '🦁', s: 0.2 }, { x: q.x, y: q.y, k: 'ring', s: 0.11, c: '#ff5a4a' }] : [] } },
    act: (D, s, p) => { const [x, y, down] = ptr(p), q = D.l[s.n ?? 0]; if (down && q && hypot(q.x - x, q.y - y) < 0.13) { s.n = (s.n ?? 0) + 1; if (s.n >= 9) return true } }, solve: (D, s, p, _, t) => { if (t > 0.5 && t - (s.l ?? 0) > 0.5 && (s.n ?? 0) < 9) { s.l = t; p.in.d = [D.l[s.n ?? 0].x, D.l[s.n ?? 0].y, 1] } } },
  { id: 'trumtrong', say: 'Đại tiệc trống: gõ theo bảng!', icon: 'two', boss: true, make: (G) => ({ l: [...Array(12)].map(() => G.int(0, 1)) }),
    pad: (D, s) => ({ ui: 'two', a: 'Tùng', b: 'Cắc', draw: D.l.slice(s.n ?? 0, (s.n ?? 0) + 5).map((v: number, i: number): Dot => ({ x: 0.12 + i * 0.19, y: 0.5, k: 'dot', s: i ? 0.07 : 0.12, c: v ? '#ffc12e' : '#ff5a4a' })), hint: 'Đỏ là Tùng, vàng là Cắc' }),
    act: (D, s, p) => { if (!p.da && !p.db) return; if ((p.db ? 1 : 0) !== D.l[s.n ?? 0]) return false; s.n = (s.n ?? 0) + 1; if (s.n >= 12) return true }, solve: (D, s, p, G, t) => { if (t > 0.8 && t - (s.l ?? 0) > 0.42) { s.l = t; if (D.l[s.n ?? 0]) G.tapB(p); else G.tapA(p) } } },
  { id: 'trumrong', say: 'Rồng Đất: đập đầu, né đuôi!', icon: 'pick', boss: true, make: (G) => ({ l: [...Array(8)].map(() => ({ h: G.int(0, 5), t: G.int(0, 5) })) }),
    pad: (D, s) => { const q = D.l[s.n ?? 0]; return { ui: 'pick', cols: 3, big: msg('Còn {0}', 8 - (s.n ?? 0)), items: [...Array(6)].map((_, i) => ({ t: ' ', big: q && i === q.h ? '🐲' : q && i === q.t && q.t !== q.h ? '🌵' : '·' })) } },
    act: (D, s, p) => { const q = D.l[s.n ?? 0]; if (p.pk < 0 || !q) return; if (p.pk === q.h) { s.n = (s.n ?? 0) + 1; if (s.n >= 8) return true } else if (p.pk === q.t) return false }, solve: (D, s, p, G, t) => { if (t > 0.6 && t - (s.l ?? 0) > 0.55) { s.l = t; G.choose(p, D.l[s.n ?? 0].h) } } },
]
const line = (D: any, u: number) => (u < 0.5 ? D.y[0] + (D.y[1] - D.y[0]) * u * 2 : D.y[1] + (D.y[2] - D.y[1]) * (u - 0.5) * 2)
/** Thời gian của một trò theo số trò đã qua: nhanh dần. */
export const microTime = (m: Micro, n: number) => (m.boss ? max(7, 11 - n * 0.06) : max(2.8, 5.6 - n * 0.1))
