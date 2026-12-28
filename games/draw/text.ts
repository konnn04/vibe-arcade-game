/** So chữ không phân biệt dấu tiếng Việt: "con meo" khớp "con mèo". */
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u0111\u0110]/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
/** Chữ người gõ: bỏ ký tự điều khiển, gộp khoảng trắng, cắt theo ký tự thật. */
export const clean = (s: unknown, max: number) => (typeof s === 'string' ? [...s.slice(0, max * 4).normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim() : '')
/** Loại từ và mạo từ có thể bỏ khi đoán. */
const HEADS = /^(con|cai|qua|trai|chiec|cay|bong|ngoi|ong|ba|a|an|the) /
const bare = (s: string) => s.replace(HEADS, '')
export function distance(a: string, b: string, cap = 3): number {
  if (Math.abs(a.length - b.length) >= cap) return cap
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = cur
  }
  return Math.min(cap, prev[b.length])
}
export type Verdict = 'hit' | 'near' | 'no'
/** So lời đoán với các đáp án (tiếng Việt, tiếng Anh). */
export function judge(guess: string, answers: string[]): Verdict {
  const g = fold(guess)
  if (!g) return 'no'
  let near = false
  for (const raw of answers) {
    const a = fold(raw)
    if (!a) continue
    const x = bare(g), y = bare(a)
    if (g === a || x === y || g.replace(/ /g, '') === a.replace(/ /g, '')) return 'hit'
    const words = y.split(' '), said = x.split(' '), same = words.filter((w) => said.includes(w)).length
    if (distance(x, y) <= (y.length > 7 ? 2 : y.length > 3 ? 1 : 0) || (words.length > 1 && same >= words.length - 1 && same > 0) || (x.length > 3 && y.includes(x))) near = true
  }
  return near ? 'near' : 'no'
}
