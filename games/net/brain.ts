import { clamp } from '@arcade/sdk'
import type { Kind } from './data'
import { leadOf, rsOf, sdOf, type Man, type Meet, type NetSim } from './sim'

/** Trí nhớ của máy: thời gian phản xạ còn lại, cú đã chọn, góc, sai số canh giờ, đọc hướng chắn. */
export interface Mind { re: number; k: Kind | ''; ax: number; ay: number; te: number; n: number; hold: number; bx: number; by: number; read: number; fake: number }
const { hypot, abs, min, max, sign } = Math
type P2 = [number, number]

/** Chỗ nên đứng lúc này. Người bật tự chạy cũng dùng hàm này. */
export function spot(g: NetSim, m: Man): P2 {
  const s = g.state, M = g.mind[m.i], C = s.C, sd = sdOf(m.t), wait = M.re > 0
  if (s.phase !== 'rally') return [m.x, m.y]
  if (s.turn === m.t && g.own === m.i) {
    if (wait) return [m.x, m.y]; const k = g.base((m.ck || M.k) as Kind | ''), c = g.meet(m, k) ?? g.meet(m, g.base('')) ?? (s.sport === 'vol' ? g.meet(m, 'pass') : null); if (!c) return [m.x, m.y]
    // Chờ đập: đứng lùi lại rồi mới lấy đà lao lên
    if (s.sport === 'vol' && (k === 'spike' || k === 'tip') && c.t > 0.75) { const [x, y] = g.stand(m, c, k); return [x + sd * 1.7, y - sign(y || 1) * -0.25] }
    return g.stand(m, c, k)
  }
  return s.sport === 'vol' ? volley(g, m) : s.per > 1 ? pair(g, m) : solo(g, m, C.L)
}
function solo(g: NetSim, m: Man, L: number): P2 {
  const s = g.state, sd = sdOf(m.t), foe = s.m.find((q) => q.t !== m.t)!, k = s.b.z, C = s.C
  // Về giữa sân, lệch theo góc đối thủ có thể đánh; bên mình vừa đánh ngắn thì dâng lên
  if (s.sport === 'pic') { const up = s.hits >= 3 && s.land && s.turn !== m.t && abs(s.land.x) < C.kit + 1.6; return [sd * (up || (abs(m.x) < C.kit + 1.4 && s.hits > 3) ? C.kit + 0.45 : L - 0.4), foe.y * 0.22] }
  const short = s.turn !== m.t && s.land && abs(s.land.x) < 2.6; return [sd * (short ? 2.7 : k > 3 ? 3.7 : 3.4), foe.y * 0.16]
}
function pair(g: NetSim, m: Man): P2 {
  const s = g.state, C = s.C, sd = sdOf(m.t), mate = s.m.find((q) => q.t === m.t && q !== m)!, land = s.land, mine = s.turn === m.t, side = (m.y === mate.y ? (m.i % 2 ? 1 : -1) : sign(m.y - mate.y)) || 1
  if (s.sport === 'pic') { const up = s.hits >= 3 || (s.hits === 2 && s.sv.t !== m.t) || (s.hits < 2 && s.sv.t !== m.t && s.sv.r !== m.i); const back = land && !mine && abs(land.x) > C.kit + 2.2 && s.b.z > 3; return [sd * (up && !back ? C.kit + 0.4 : C.L - 0.2), side * C.W * 0.47 + clamp(s.b.y * 0.15, -0.5, 0.5)] }
  // Cầu lông đôi: vừa đập hay bỏ nhỏ thì người trước người sau, vừa phông thì dàn ngang đỡ đập
  const lift = !mine && land && abs(land.x) > 4.2 && s.b.n > 0 && g.path.y.length > 70, atk = !lift && s.hits > 0
  if (mine) { const o = g.own >= 0 ? s.m[g.own] : mate, deep = land ? abs(land.x) > 3.4 : false; return deep && s.b.z > 2 ? [sd * 2.3, clamp(-o.y * 0.2, -0.6, 0.6)] : [sd * 4.6, -sign(o.y || 1) * 0.7] }
  if (atk && !lift) { const front = abs(m.x) < abs(mate.x) || (abs(m.x) === abs(mate.x) && m.i < mate.i); return front ? [sd * 2.2, clamp((land?.y ?? 0) * 0.4, -1, 1)] : [sd * 4.8, clamp((land?.y ?? 0) * -0.2, -1, 1)] }
  return [sd * 3.9, side * C.W * 0.48]
}
function volley(g: NetSim, m: Man): P2 {
  const s = g.state, C = s.C, sd = sdOf(m.t), rs = rsOf(m.t), team = s.m.filter((q) => q.t === m.t), n = team.length, k = team.indexOf(m), M = g.mind[m.i]
  if (s.turn === m.t) {
    // Đội mình có bóng: một người chờ chuyền ở lưới, còn lại tản ra hai cánh lấy đà
    const own = g.own, rest = team.filter((q) => q.i !== own), j = rest.indexOf(m); if (s.touch === 0) { if (j === 0) return [sd * 1.5, 0.3 * rs]; return [sd * 3.4, (j % 2 ? 1 : -1) * C.W * 0.62] }
    if (g.tgt >= 0) return j === 0 ? [sd * 3, clamp(s.m[g.tgt].y * 0.5, -2, 2)] : [sd * 4.6, (j % 2 ? 1 : -1) * C.W * 0.5]; return [sd * 3.1, (n === 2 ? sign(m.y || rs) : j % 2 ? 1 : -1) * C.W * 0.66]
  }
  // Phòng thủ: bên kia chuẩn bị đập thì một hoặc hai người lên chắn theo hướng bóng, số còn lại che khoảng trống
  const hit = g.tgt >= 0 && s.m[g.tgt].t !== m.t ? s.m[g.tgt] : null, sorted = [...team].sort((a, b) => abs(a.x) - abs(b.x) || a.i - b.i), nb = n >= 4 ? 2 : 1, bi = sorted.indexOf(m)
  if (s.hits <= 1 && !hit) return g.place(m)
  if (bi < nb) { if (!hit) return [sd * (n === 2 ? 2.6 : 0.9), (nb > 1 ? (bi ? 1 : -1) * 1.1 : 0)]; const y = s.land ? s.land.y : hit.y; return M.re > 0.05 ? [m.x, m.y] : [sd * 0.42, clamp(y * 0.94, -C.W + 0.3, C.W - 0.3) + (nb > 1 ? (bi ? 0.36 : -0.36) : 0)] }
  const j = bi - nb, d = n - nb, hy = hit ? (s.land?.y ?? hit.y) : 0; void k
  return d === 1 ? [sd * C.L * 0.6, hit ? -sign(hy || 1) * C.W * 0.22 : 0] : [sd * C.L * (0.58 + (j % 2) * 0.06), (j % 2 ? 1 : -1) * C.W * 0.48]
}
/** Bấm nút của máy. */
export function act(g: NetSim, m: Man, dt: number) {
  const s = g.state, M = g.mind[m.i], sk = g.skill(m.t); M.re -= dt; if (s.phase !== 'rally') return
  if (m.en >= 1 && !m.arm && s.turn === m.t && g.own === m.i && g.r() < dt * (0.6 + sk * 2)) g.special(m)
  if (s.sport === 'vol' && s.turn !== m.t && abs(m.x) < 0.85) { guard(g, m, sk); return }
  if (g.own !== m.i || !g.may(m) || M.re > 0) return
  if (!M.k) choose(g, m, M, sk)
  let k = M.k as Kind, c = g.meet(m, k, 0.9); if (!c || (c.miss > 0.6 && k !== 'clear')) { const alt = (s.sport === 'vol' ? (s.touch >= 2 ? ['over', 'pass'] : ['pass']) : ['drive', 'clear', 'drop']) as Kind[]; for (const q of alt) { const n = g.meet(m, q, 0.9); if (n && (!c || n.miss < c.miss - 0.15)) { c = n; k = q } } if (c) M.k = k }
  if (!c) return
  const near = g.meet(m, k, 0.6), lead = leadOf(k); if (!near) return
  if (near.miss > 0) { if (near.t < 0.32 + sk * 0.12 && near.miss < (s.sport === 'vol' ? 1.4 : 0.8) && g.r() < dt * (7 + sk * 22)) g.swing(m, k); return }
  // Canh giờ như người: càng giỏi càng sát thời điểm hoàn hảo. Lấy đà khi có dư thời gian
  if (near.t > lead + 0.35) m.ch = min(1, m.ch + dt * 1.6); if (near.t <= lead + M.te) g.swing(m, k)
}
function guard(g: NetSim, m: Man, sk: number) {
  const s = g.state, M = g.mind[m.i], h = g.tgt >= 0 ? s.m[g.tgt] : null, w = h?.sw; if (!w || (w.k !== 'spike' && w.k !== 'tip') || m.act) return
  // Đọc sai thì nhảy trễ hoặc bỏ chắn
  if (M.read > 0.45 + sk * 0.5) return; if (w.tc - s.now < 0.2 + (M.read - 0.5) * 0.16) g.block(m)
}
interface Opt { k: Kind; ax: number; ay: number; v: number }
function choose(g: NetSim, m: Man, M: Mind, sk: number) {
  const s = g.state, C = s.C, st = g.st[m.t], sd = sdOf(m.t), foes = s.m.filter((q) => q.t !== m.t), gs = () => (g.r() + g.r() + g.r() - 1.5) / 0.6, coach = s.mode === 'keep'; M.te = gs() * (0.13 - sk * 0.085); M.fake = 0; M.ax = 0; M.ay = (g.r() - 0.5) * 1.2
  if (s.sport === 'vol') return choosev(g, m, M, sk, foes, st)
  const list: Opt[] = [], add = (k: Kind, tx: (ax: number) => number, T: number, bias: number, c: Meet | null) => {
    if (!c || c.miss > 0.4) return
    for (const ay of [-0.95, -0.4, 0.4, 0.95]) for (const ax of [-0.7, 0.5]) {
      // Đối thủ phải chạy bao xa so với thời gian bóng bay
      const x = -sd * tx(ax), y = ay * C.W; let need = 9; for (const f of foes) need = min(need, max(0, hypot(f.x + f.vx * 0.2 - x, f.y + f.vy * 0.2 - y) - 1) / 4.6); const press = clamp(need / T, 0, 1.5)
      list.push({ k, ax, ay, v: press * (0.8 + sk * 1.4) + bias - abs(ay) * (0.25 - sk * 0.15) + g.r() * (1.1 - sk * 0.6) })
    }
  }
  const M0 = (k: Kind) => g.meet(m, k, 0.9), late = abs(m.x)
  if (coach) { const c = M0('drive'); M.k = c && c.z > 1.2 && g.r() < 0.35 ? 'drive' : 'clear'; if (s.sport === 'pic') M.k = g.r() < 0.6 ? 'drive' : 'clear'; const f = foes[0]; M.ay = clamp(f.y / C.W + (g.r() - 0.5) * min(1.6, 0.4 + s.hits * 0.03), -0.9, 0.9); M.ax = -0.5; M.te *= 0.5; return }
  if (s.sport === 'bad') {
    const c = M0('smash'), hi = c ? (c.z - 2) * 1.2 : 0
    add('smash', (a) => clamp(4.5 + a * 1.5, 2.6, 6.4), 0.62, hi + 0.15 + st.at * 0.7 - max(0, late - 4.8) * 0.3, c && c.z > 2.05 ? c : null)
    add('clear', () => C.L - 0.8, 1.5, 0.35 + st.lb * 0.8 + (late > 4.5 ? 0.35 : 0), M0('clear')); add('drop', () => 1.5, late < 2.6 ? 0.6 : 0.95, 0.15 + st.nt * 0.7, M0('drop'))
    const d = M0('drive'); add('drive', () => 5, 0.7, 0.1 + st.at * 0.2, d && d.z > 1.15 ? d : null)
  } else {
    const c = M0('smash'); add('smash', (a) => clamp(4.6 + a * 1.4, 2.6, 6.4), 0.5, 1.2 + st.at * 0.6, c && c.z > 1.6 ? c : null)
    const upF = foes.every((f) => abs(f.x) < C.kit + 1.2), third = s.hits === 2
    const w = M0('drive'); add('drive', () => 5.2, 0.62, 0.4 + st.at * 0.4 + min(0.9, max(0, s.hits - 6) * 0.07) + (w && !w.b && w.z > 1 ? 0.5 : 0) - (late < C.kit + 0.8 ? 0.35 : 0), M0('drive')); add('drop', () => 1.4, 0.95, 0.1 + st.nt * 0.6 + (late < C.kit + 1.2 && upF ? 0.75 : 0) + (third && upF ? 0.55 : 0), M0('drop')); add('clear', () => C.L - 0.8, 1.5, (upF ? 0.2 : -0.25) + st.lb * 0.6, M0('clear'))
  }
  list.sort((a, b) => b.v - a.v); const o = list[0]; M.k = o?.k ?? g.base(''); if (o) { M.ax = o.ax; M.ay = o.ay * (0.85 + g.r() * 0.15) }
}
function choosev(g: NetSim, m: Man, M: Mind, sk: number, foes: Man[], st: { at: number; nt: number; lb: number }) {
  const s = g.state, C = s.C, sd = sdOf(m.t), team = s.m.filter((q) => q.t === m.t && q !== m)
  if (s.touch === 0) { M.k = 'pass'; return }
  if (s.touch === 1) {
    // Chuyền cho cánh trống chắn, ưu tiên người thật; thỉnh thoảng chuyền nhanh
    M.k = g.meet(m, 'set', 0.95)?.miss === 0 ? 'set' : 'pass'; const ys = [-1, 1].map((y) => ({ y, v: team.reduce((a, q) => max(a, (g.bot(q) ? 0 : 1.2) - hypot(q.x - sd * 3, q.y - y * C.W * 0.7) * 0.35), -9) + foes.reduce((a, f) => a + (abs(f.x) < 1.6 ? abs(f.y - y * C.W * 0.7) * 0.12 : 0), 0) + g.r() * 0.9 })); M.ay = ys[0].v > ys[1].v ? -1 : 1; M.fake = g.r() < 0.1 + sk * 0.25 && team.every((q) => g.bot(q)) ? 1 : 0; return
  }
  const c = g.meet(m, 'spike', 0.95); if (!c || c.miss > 0.3) { M.k = 'over'; M.ay = (g.r() - 0.5) * 1.6; return }
  // Tìm góc xa người đỡ nhất và không vướng tay chắn
  const blk = foes.filter((f) => abs(f.x) < 1.2), back = foes.filter((f) => abs(f.x) >= 1.2); let bv = -9; M.k = 'spike'
  for (const ay of [-0.95, -0.55, 0, 0.55, 0.95]) for (const ax of [-0.8, 0.2, 0.9]) {
    const x = -sd * C.L * (0.68 + ax * 0.2), y = ay * C.W, cy = c.y + ((y - c.y) * abs(c.x)) / (abs(c.x) + abs(x)), wall = blk.some((f) => abs(f.y - cy) < 0.62), gap = back.reduce((a, f) => min(a, hypot(f.x - x, f.y - y)), 6), v = gap * (0.3 + sk * 0.35) - (wall ? 0.9 + sk * 0.6 : 0) + g.r() * (1.4 - sk * 0.8); if (v > bv) { bv = v; M.ax = ax; M.ay = ay }
  }
  const short = back.reduce((a, f) => min(a, hypot(f.x + sd * 2.2, f.y - c.y * 0.6)), 6); if (short > 3 && blk.length && g.r() < 0.18 + st.nt * 0.3) { M.k = 'tip'; M.ax = 0; M.ay = clamp(c.y / C.W, -0.8, 0.8) }
}
