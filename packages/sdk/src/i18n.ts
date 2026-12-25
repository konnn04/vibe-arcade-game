/**
 * Câu tiếng Việt trong code chính là khoá. Mỗi game tự khai báo bản tiếng Anh bằng addEnglish().
 * Luật chơi chạy trên màn hình chính nhưng mỗi máy có thể dùng ngôn ngữ khác nhau,
 * nên sim chỉ gửi msg('câu {0}', tham số), nơi hiển thị mới gọi tr().
 */
export type Lang = 'vi' | 'en'
export type Text = string | { m: string; a: (Text | number)[] }

const words: Record<string, string> = {}
export const addEnglish = (d: Record<string, string>) => { Object.assign(words, d) }
export const hasEnglish = (k: string) => k in words

const saved = () => { try { return localStorage.getItem('lang') } catch { return null } }
const first = (): Lang => {
  if (typeof document === 'undefined') return 'vi'
  const s = saved()
  return s === 'vi' || s === 'en' ? s : navigator.language.toLowerCase().startsWith('vi') ? 'vi' : 'en'
}
let cur: Lang = first()
const subs = new Set<() => void>()
const mark = () => { if (typeof document !== 'undefined') document.documentElement.lang = cur }
mark()
export const getLang = () => cur
export function setLang(l: Lang) {
  cur = l
  try { localStorage.setItem('lang', l) } catch { /* chế độ ẩn danh */ }
  mark()
  subs.forEach((f) => f())
}
export const onLang = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

export const msg = (m: string, ...a: (Text | number)[]): Text => ({ m, a })
/** Tham số là chuỗi thường (như tên người) thì giữ nguyên, là msg() thì cũng được dịch. */
export function tr(x: Text, ...a: (Text | number)[]): string {
  const m = typeof x === 'string' ? x : x.m
  const args = typeof x === 'string' ? a : x.a
  return ((cur === 'en' && words[m]) || m).replace(/\{(\d)\}/g, (_, i) => { const v = args[Number(i)]; return typeof v === 'object' ? tr(v) : String(v ?? '') })
}
