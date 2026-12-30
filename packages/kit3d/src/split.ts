import { splitRects, type Rect } from './stage'

export interface Pane { ids: string[]; rect: Rect }
/**
 * Chia màn khi người chơi đi xa nhau: ai gần nhau thì chung một khung, tối đa bốn khung.
 * `at` là vị trí dọc đường chạy. Đang chung khung thì phải cách hơn `far` mới tách, đã tách thì gần hơn `near` mới nhập lại, để khung không nhấp nháy.
 */
export class Splitter {
  private groups: string[][] = []
  private key = ''
  constructor(private far = 13, private near = 9) {}
  update(p: { id: string; at: number }[], max = 4): string[][] {
    if (!p.length) return (this.groups = [])
    const l = [...p].sort((a, b) => a.at - b.at), was = (a: string, b: string) => this.groups.some((g) => g.includes(a) && g.includes(b)), cuts: { i: number; d: number }[] = []
    for (let i = 1; i < l.length; i++) { const d = l[i].at - l[i - 1].at; if (d > (was(l[i].id, l[i - 1].id) || !this.groups.length ? this.far : this.near)) cuts.push({ i, d }) }
    const on = new Set(cuts.sort((a, b) => b.d - a.d).slice(0, max - 1).map((c) => c.i)), out: string[][] = [[]]
    l.forEach((q, i) => { if (on.has(i)) out.push([]); out[out.length - 1].push(q.id) })
    // Cả nhóm kéo dài quá khung dù từng khoảng nhỏ đều ngắn: cắt ở chỗ thưa nhất
    for (let k = 0; k < out.length && out.length < max; k++) { const g = out[k].map((id) => l.find((q) => q.id === id)!); if (g.length < 2 || g[g.length - 1].at - g[0].at <= this.far * 1.7) continue; let m = 1; for (let i = 2; i < g.length; i++) if (g[i].at - g[i - 1].at > g[m].at - g[m - 1].at) m = i; out.splice(k, 1, g.slice(0, m).map((q) => q.id), g.slice(m).map((q) => q.id)); k-- }
    // Khung xếp theo thứ tự người chơi chứ không theo ai dẫn đầu, kẻo vượt nhau là khung đổi chỗ
    const order = p.map((q) => q.id), first = (g: string[]) => Math.min(...g.map((id) => order.indexOf(id)))
    return (this.groups = out.sort((a, b) => first(a) - first(b)))
  }
  /** Ba người thì khung thứ ba nằm giữa hàng dưới, khỏi chừa ô trống. */
  static rects(n: number, W: number, H: number): Rect[] { const r = splitRects(n, W, H); if (n === 3) r[2] = { ...r[2], x: 0, w: W }; return r }
}
