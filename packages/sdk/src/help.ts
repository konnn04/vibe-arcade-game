import { addEnglish } from './i18n'

/** Một câu viết sẵn hai thứ tiếng: [tiếng Việt, English]. */
export type Pair = [string, string]
export interface HelpSource {
  /** Lời giải thích từng lựa chọn: opts[id mục][giá trị]. Khoá '_' là lời giải thích cho cả mục. */
  opts?: Record<string, Record<string, Pair>>
  /** Phần "Cách chơi": mỗi mục là tiêu đề rồi tới các ý. */
  guide?: Pair[][]
}
export interface Help { opts: Record<string, Record<string, string>>; guide: { title: string; lines: string[] }[] }
/** Dùng trong games/<id>/help.ts. Đăng ký luôn bản tiếng Anh, trả về câu tiếng Việt làm khoá cho tr(). */
export function help(s: HelpSource): Help {
  const words: Record<string, string> = {}, take = ([vi, en]: Pair) => { words[vi] = en; return vi }
  const out: Help = {
    opts: Object.fromEntries(Object.entries(s.opts ?? {}).map(([id, o]) => [id, Object.fromEntries(Object.entries(o).map(([v, p]) => [v, take(p)]))])),
    guide: (s.guide ?? []).map(([t, ...l]) => ({ title: take(t), lines: l.map(take) })),
  }
  addEnglish(words)
  return out
}
