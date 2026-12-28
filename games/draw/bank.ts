/** Kho chữ đóng sẵn: từ để đoán, câu gợi ý để viết. Câu tiếng Việt là khoá, kèm bản tiếng Anh. */
import { addEnglish, msg, type Rng, type Text } from '@arcade/sdk'
import data from './bank.json'

export type Pair = [vi: string, en: string]
const split = (s: string) => s.split(';').map((x) => x.split('=') as Pair)
export interface Word { vi: string; en: string; level: number; cat: string }
export const CATS = data.cats.map((c) => ({ id: c.id, name: c.name.split('=')[0] }))
export const WORDS: Word[] = data.cats.flatMap((c) => c.words.flatMap((s, i) => split(s).map(([vi, en]) => ({ vi, en, level: i + 1, cat: c.id }))))
export const PROMPTS: Pair[] = data.prompts.flatMap(split)
export const MODS: Pair[] = data.mods.map((s) => s.split('=') as Pair)

export const english: Record<string, string> = Object.fromEntries([
  ...data.cats.map((c) => c.name.split('=') as Pair), ...WORDS.map((w) => [w.vi, w.en] as Pair), ...PROMPTS, ...MODS,
])
addEnglish(english)

/** Gợi ý ngẫu nhiên cho người bí ý: nửa là câu có sẵn, nửa ghép từ với tình huống. */
export function idea(r: Rng, cat = 'all'): Text {
  const pool = WORDS.filter((w) => cat === 'all' || w.cat === cat)
  if (cat === 'all' && r() < 0.6) return msg(PROMPTS[Math.floor(r() * PROMPTS.length)][0])
  const w = pool[Math.floor(r() * pool.length)]
  return r() < 0.5 && (w.cat === 'thu' || w.cat === 'nghe') ? msg('{0} {1}', msg(w.vi), msg(MODS[Math.floor(r() * MODS.length)][0])) : msg(w.vi)
}
