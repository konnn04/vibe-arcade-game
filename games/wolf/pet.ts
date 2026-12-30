import sheet from '../../web/src/assets/pets.webp?url'
import { COLORS, PETS } from '../../web/src/colors'

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) || 0)
const memo = new Map<string, number>()
/** Tấm ảnh chỉ có tám màu, dân máy mặc màu khác thì lấy màu gần nhất. */
const near = (c: string) => {
  let k = memo.get(c)
  if (k === undefined) { const a = rgb(c); k = COLORS.map((x) => rgb(x).reduce((s, v, i) => s + (v - a[i]) ** 2, 0)).reduce((b, v, i, l) => (v < l[b] ? i : b), 0); memo.set(c, k) }
  return k
}
/** Ảnh chân dung con thú của một người, đúng con và màu đang ngồi trên màn hình. */
export const petBg = (p: number, c: string) => ({ backgroundImage: `url(${sheet})`, backgroundPosition: `${(near(c) / 7) * 100}% ${((p % PETS.length) / (PETS.length - 1)) * 100}%` })
export const petHtml = (p: number, c: string) => { const b = petBg(p, c); return `<span class="pt" style="--c:${c}"><i style="background-image:${b.backgroundImage.replace(/"/g, '')};background-position:${b.backgroundPosition}"></i></span>` }
