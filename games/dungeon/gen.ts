import { pick, rng, shuffle, type Rng } from '@arcade/sdk'
/** Sinh một tầng từ hạt giống. Máy chính và điện thoại tự dựng giống hệt nhau nên không phải gửi bản đồ. */
export type RoomKind = 'start' | 'fight' | 'elite' | 'chest' | 'shop' | 'statue' | 'forge' | 'trial' | 'hidden' | 'boss' | 'exit'
/** Khung một ô phòng; phòng nằm giữa ô nên hành lang luôn thẳng. */
export const CW = 36, CH = 30, GX = 6, GY = 4, W = CW * GX, H = CH * GY
/** 0 tường, 1 sàn, 2 khối đá, 3 hố, 4 gai, 5 cửa, 6 vách nứt, 7 lầy. */
export const enum T { wall, floor, rock, pit, spike, door, crack, mud }
export interface Room { i: number; k: RoomKind; gx: number; gy: number; cx: number; cy: number; x0: number; y0: number; x1: number; y1: number; to: number[]; waves: number }
export interface Brk { x: number; y: number; /** 0 thùng, 1 thùng nổ, 2 chum xu. */ k: number; r: number }
export type ObjKind = 'chest' | 'stall' | 'statue' | 'forge' | 'altar' | 'portal' | 'keeper'
export interface Obj { k: ObjKind; x: number; y: number; r: number; v: number }
export interface Floor { seed: number; ch: number; st: number; rooms: Room[]; t: Uint8Array; brk: Brk[]; objs: Obj[]; start: number; exit: number }
export interface Spec { seed: number; ch: number; st: number; boss: boolean; n: number; /** Có trùm mà không có phòng đánh thường. */ rush?: boolean }
export const at = (x: number, y: number) => Math.floor(y) * W + Math.floor(x)
const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]]

export function makeFloor(s: Spec): Floor {
  const r = rng((s.seed ^ Math.imul(s.ch + 1, 7919) ^ Math.imul(s.st + 3, 104729)) >>> 0), t = new Uint8Array(W * H), rooms: Room[] = [], brk: Brk[] = [], objs: Obj[] = [], grid = new Int8Array(GX * GY).fill(-1)
  const add = (gx: number, gy: number, k: RoomKind, from = -1) => {
    const w = k === 'boss' ? 28 : k === 'fight' || k === 'elite' || k === 'trial' ? 20 + 2 * Math.floor(r() * 4) : 14, h = k === 'boss' ? 21 : k === 'fight' || k === 'elite' || k === 'trial' ? 15 + 2 * Math.floor(r() * 3) : 11
    const cx = gx * CW + CW / 2, cy = gy * CH + CH / 2, q: Room = { i: rooms.length, k, gx, gy, cx, cy, x0: cx - w / 2, x1: cx + w / 2, y0: Math.floor(cy - h / 2), y1: Math.floor(cy - h / 2) + h, to: [], waves: 0 }
    rooms.push(q); grid[gy * GX + gx] = q.i
    if (from >= 0) { q.to.push(from); rooms[from].to.push(q.i) }
    return q
  }
  const free = (q: { gx: number; gy: number }) => DIR.map(([x, y]) => [q.gx + x, q.gy + y]).filter(([x, y]) => x >= 0 && y >= 0 && x < GX && y < GY && grid[y * GX + x] < 0)
  // Đường chính: dạo ngẫu nhiên không cắt nhau, ngõ cụt thì làm lại
  const fights = s.rush ? 0 : s.boss ? 1 : 3 + (s.st > 0 ? 1 : 0), line: RoomKind[] = ['start', ...Array<RoomKind>(fights).fill('fight'), ...(s.boss ? (['shop', 'boss'] as RoomKind[]) : []), 'exit']
  for (let tries = 0; tries < 60; tries++) {
    rooms.length = 0; grid.fill(-1)
    let q = add(Math.floor(r() * 2), Math.floor(r() * GY), 'start')
    for (let i = 1; i < line.length; i++) { const l = free(q); if (!l.length) break; const right = l.filter(([x]) => x > q.gx), [x, y] = pick(r, right.length && r() < 0.45 ? right : l); q = add(x, y, line[i], q.i) }
    if (rooms.length === line.length) break
  }
  const exit = rooms.length - 1
  // Nhánh phụ: rương luôn có; còn lại xoay vòng để cả lượt chơi gặp đủ loại
  const side: RoomKind[] = s.rush ? ['chest', s.ch % 2 ? 'forge' : 'statue'] : s.boss ? ['chest', 'forge'] : ['chest', s.st % 2 ? 'forge' : 'shop', 'statue', 'trial', 'fight', ...(r() < 0.8 ? (['hidden'] as RoomKind[]) : [])]
  if (!s.rush && !s.boss) shuffle(r, side)
  for (const k of side) {
    const hosts = shuffle(r, rooms.filter((q) => q.k !== 'boss' && q.k !== 'exit' && q.k !== 'hidden' && q.k !== 'trial' && (k !== 'hidden' || q.k === 'fight') && free(q).length))
    if (hosts.length) { const [x, y] = pick(r, free(hosts[0])); add(x, y, k, hosts[0].i) }
  }
  const mids = rooms.filter((q) => q.k === 'fight')
  if (mids.length > 2 && s.ch + s.st > 0) mids[mids.length - 1].k = 'elite'
  // Đục hành lang trước, rồi tới phòng, cửa nằm ở ô ngay ngoài vách
  for (const q of rooms) for (const o of q.to) if (o > q.i) {
    const p = rooms[o], hid = p.k === 'hidden', x0 = Math.min(q.cx, p.cx), x1 = Math.max(q.cx, p.cx), y0 = Math.min(q.cy, p.cy), y1 = Math.max(q.cy, p.cy)
    if (q.gy === p.gy) for (let x = x0; x < x1; x++) for (let y = q.cy - 2; y < q.cy + 2; y++) t[at(x, y)] = T.floor; else for (let y = y0; y < y1; y++) for (let x = q.cx - 2; x < q.cx + 2; x++) t[at(x, y)] = T.floor
    for (const [a, b] of [[q, p], [p, q]] as const) for (let k = -2; k < 2; k++) { const x = b.gx > a.gx ? a.x1 : b.gx < a.gx ? a.x0 - 1 : a.cx + k, y = b.gy > a.gy ? a.y1 : b.gy < a.gy ? a.y0 - 1 : a.cy + k; t[at(x, y)] = hid && a === q ? T.crack : T.door }
  }
  for (const q of rooms) for (let y = q.y0; y < q.y1; y++) for (let x = q.x0; x < q.x1; x++) t[at(x, y)] = T.floor
  for (const q of rooms) furnish(q, r, t, brk, objs, s)
  return { seed: s.seed, ch: s.ch, st: s.st, rooms, t, brk, objs, start: 0, exit }
}
/** Bày đồ trong phòng. Hình đối xứng nên nhìn gọn mắt mà mỗi phòng một khác. */
function furnish(q: Room, r: Rng, t: Uint8Array, brk: Brk[], objs: Obj[], s: Spec) {
  const obj = (k: ObjKind, x: number, y: number, v = 0) => objs.push({ k, x: q.cx + x, y: q.cy + y, r: q.i, v }), hw = (q.x1 - q.x0) / 2, y0 = q.y0 - q.cy, y1 = q.y1 - q.cy, hh = Math.min(-y0, y1)
  if (q.k === 'start') return
  if (q.k === 'exit') { obj('portal', 0, 0); return }
  if (q.k === 'chest') { obj('chest', 0, 0, 1); pots(3); return }
  if (q.k === 'hidden') { obj('chest', 0, 0, 2); pots(8); return }
  if (q.k === 'shop') { obj('keeper', 0, -3.6); for (let i = 0; i < 4; i++) obj('stall', -4.5 + i * 3, -1.200, i); return }
  if (q.k === 'statue') { const l = shuffle(r, [0, 1, 2, 3, 4, 5]); obj('statue', -3.2, -1.500, l[0]); obj('statue', 3.2, -1.500, l[1]); return }
  if (q.k === 'forge') { obj('forge', 0, -1.200); return }
  if (q.k === 'boss') { for (const [x, y] of [[-10, -6.500], [9, -6.500], [-10, 5.500], [9, 5.500]]) rock(x, y, 1, 1); q.waves = 1; return }
  if (q.k === 'trial') { obj('altar', 0, 0); q.waves = 3 } else q.waves = (q.k === 'elite' ? 3 : 2) + (s.ch > 1 && r() < 0.5 ? 1 : 0)
  function put(x: number, y: number, v: T) { const X = q.cx + Math.floor(x), Y = q.cy + Math.floor(y); if (X > q.x0 && Y > q.y0 && X < q.x1 - 1 && Y < q.y1 - 1 && !(Math.abs(X + 0.5 - q.cx) < 2.5 && (Y < q.y0 + 3 || Y > q.y1 - 4)) && !(Math.abs(Y + 0.5 - q.cy) < 2.5 && (X < q.x0 + 3 || X > q.x1 - 4))) t[at(X, Y)] = v }
  function rock(x: number, y: number, w: number, h: number, v: T = T.rock) { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) put(x + i, y + j, v) }
  /** Đặt đối xứng bốn góc. */
  function four(x: number, y: number, w: number, h: number, v: T = T.rock) { for (const sx of [-1, 1]) for (const sy of [-1, 1]) rock(sx > 0 ? x : -x - w, sy > 0 ? y : -y - h, w, h, v) }
  function pots(n: number) { for (let i = 0; i < n; i++) crate(-hw + 1.500 + r() * (hw * 2 - 3), r() < 0.5 ? y0 + 1 : y1 - 1, 2) }
  function crate(x: number, y: number, k: number) { const X = q.cx + Math.floor(x) + 0.5, Y = q.cy + Math.floor(y) + 0.5; if (X > q.x0 && Y > q.y0 && X < q.x1 && Y < q.y1 && t[at(X, Y)] === T.floor && !brk.some((b) => b.x === X && b.y === Y) && !objs.some((o) => Math.hypot(o.x - X, o.y - Y) < 2.2) && !(Math.abs(X - q.cx) < 2.6 && (Y < q.y0 + 2 || Y > q.y1 - 2)) && !(Math.abs(Y - q.cy) < 2.6 && (X < q.x0 + 2 || X > q.x1 - 2))) brk.push({ x: X, y: Y, k, r: q.i }) }
  const tpl = q.k === 'trial' ? pick(r, [0, 5, 8]) : Math.floor(r() * 12), ph = Math.floor(hh * 0.45), pw = Math.floor(hw * 0.5)
  if (tpl === 0) four(pw, ph, 2, 1)
  else if (tpl === 1) { four(3, ph, Math.floor(hw * 0.5), 1); if (r() < 0.5) four(hw - 4, ph + 1, 1, 2, T.spike) }
  else if (tpl === 2) { rock(-2, -1, 4, 2); four(pw + 1, ph, 1, 1) }
  else if (tpl === 3) { four(4, 1.99, 3, 3, T.pit); four(hw - 3, ph, 1, 1) }
  else if (tpl === 4) for (let i = 0; i < 5; i++) { const x = -hw + 3 + r() * (hw * 2 - 7), y = y0 + 3 + r() * (hh * 2 - 6); rock(x, y, 1 + Math.floor(r() * 2), 1); crate(x + 2, y, 0); crate(x + 2, y + 1, 0) }
  else if (tpl === 5) for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.52; rock(Math.cos(a) * hw * 0.58 - 0.5, Math.sin(a) * hh * 0.62 - 0.5, 1, 1) }
  else if (tpl === 6) { for (const x of [-pw, pw - 1]) rock(x, -hh + 3, 1, hh * 2 - 6, T.spike); rock(-1, -ph - 1, 2, 1); rock(-1, ph, 2, 1) }
  else if (tpl === 7) { rock(-5, -1, 4, 2, T.pit); rock(1, -1, 4, 2, T.pit); four(pw + 1, ph + 1, 2, 1) }
  else if (tpl === 8) { four(hw - 4, hh - 3, 4, 3); four(3, 2, 1, 1) }
  else if (tpl === 9) for (let x = -hw + 4; x < hw - 3; x += 4) { rock(x, -ph - 1, 1, 1); rock(x, ph, 1, 1) }
  else if (tpl === 10) { for (let i = 0; i < 3; i++) { const x = -hw + 4 + r() * (hw * 2 - 10), y = y0 + 3 + r() * (hh * 2 - 8); rock(x, y, 4, 3, T.mud) } four(pw, ph, 1, 2) }
  else { rock(-pw, -1, 2, 2); rock(pw - 2, -1, 2, 2); rock(-1, -ph - 1, 2, 1, T.pit); rock(-1, ph, 2, 1, T.pit) }
  for (let i = 0, n = 2 + Math.floor(r() * 3); i < n; i++) { const x = (r() - 0.5) * (hw * 2 - 4), y = (r() - 0.5) * (hh * 2 - 4); for (let j = 0; j < 1 + r() * 3; j++) crate(x + (j & 1), y + (j >> 1), 0) }
  if (r() < 0.75) for (let i = 0; i < 1 + r() * 2.5; i++) crate((r() - 0.5) * (hw * 2 - 6), (r() - 0.5) * (hh * 2 - 6), 1)
  // Lỡ chắn kín lối thì dọn hết đá trong phòng
  const seen = new Set<number>(), st = [at(q.cx - hw + 1, q.cy)], ok = (i: number) => { const v = t[i]; return v !== T.wall && v !== T.rock && v !== T.pit && v !== T.crack }
  let open = 0
  for (let y = q.y0; y < q.y1; y++) for (let x = q.x0; x < q.x1; x++) if (ok(at(x, y))) open++
  while (st.length) { const i = st.pop()!, x = i % W, y = (i / W) | 0; if (seen.has(i) || x < q.x0 || y < q.y0 || x >= q.x1 || y >= q.y1 || !ok(i)) continue; seen.add(i); st.push(i + 1, i - 1, i + W, i - W) }
  if (seen.size < open) for (let y = q.y0; y < q.y1; y++) for (let x = q.x0; x < q.x1; x++) if (t[at(x, y)] === T.rock || t[at(x, y)] === T.pit) t[at(x, y)] = T.floor
}
export const roomAt = (f: Floor, x: number, y: number, pad = 0) => f.rooms.findIndex((q) => x > q.x0 + pad && x < q.x1 - pad && y > q.y0 + pad && y < q.y1 - pad)
export const solid = (v: number) => v === T.wall || v === T.rock || v === T.crack
