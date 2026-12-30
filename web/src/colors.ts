export const COLORS = ['#ff4b3e', '#2f8cff', '#ffb61e', '#22c36b', '#c25bff', '#ff7fb8', '#19c8d6', '#f4f0e6']
/** Thứ tự khớp với packages/kit3d/assets/pets.py. */
export const PETS = ['Mèo', 'Gấu trúc', 'Cáo', 'Thỏ', 'Cún', 'Trâu', 'Voi', 'Cọp', 'Chuột', 'Heo', 'Khỉ', 'Gà']
/** p: con thú, c: màu. */
export interface Look { p: number; c: number }
/** Mỗi người một con và một màu, không ai trùng ai. Giữ lựa chọn cũ nếu còn hợp lệ. */
export function assignLooks(ids: { id: string; slot: number }[], old: Record<string, Look>): Record<string, Look> {
  const out: Record<string, Look> = {}, P = new Set<number>(), C = new Set<number>()
  for (const m of ids) { const o = old[m.id]; if (o && !P.has(o.p) && !C.has(o.c)) { out[m.id] = o; P.add(o.p); C.add(o.c) } }
  const free = (s: Set<number>, want: number, size: number) => { for (let i = 0; i < size; i++) { const k = (want + i) % size; if (!s.has(k)) { s.add(k); return k } } return want % size }
  for (const m of ids) out[m.id] ??= { p: free(P, m.slot, PETS.length), c: free(C, m.slot, COLORS.length) }
  return out
}
/** Đổi con hoặc màu; trả về null nếu người khác đang giữ. */
export function changeLook(looks: Record<string, Look>, id: string, v: Partial<Look>): Record<string, Look> | null {
  const me = looks[id], ok = (n: unknown, size: number): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < size
  if (!me) return null
  const n = { p: ok(v?.p, PETS.length) ? v.p : me.p, c: ok(v?.c, COLORS.length) ? v.c : me.c }
  if ((n.p === me.p && n.c === me.c) || Object.entries(looks).some(([k, l]) => k !== id && (l.p === n.p || l.c === n.c))) return null
  return { ...looks, [id]: n }
}
/** Thú cho máy: bốc ngẫu nhiên trong đủ các con, không trùng con người chơi đang giữ. */
export function botPets(taken: number[], rnd = Math.random): number[] {
  const l = PETS.map((_, i) => i).filter((i) => !taken.includes(i))
  for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(rnd() * (i + 1)); [l[i], l[k]] = [l[k], l[i]] }
  return l
}
