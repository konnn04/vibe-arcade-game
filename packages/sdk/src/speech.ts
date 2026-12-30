import { getLang } from './i18n'
import { talk } from './audio'
import book from './sound/say.json'
/** Lời thoại theo ngôn ngữ giao diện. Mỗi ngôn ngữ một tệp say_xx.mp3; câu nào chưa thu thì đọc bằng tiếng Anh. */
const lines = book as unknown as Record<string, Record<string, [at: number, len: number]>>
const files = import.meta.glob('./sound/say_*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
/** by: ai nói. Cùng một người thì câu mới cắt câu cũ, người khác thì được nói chồng. */
export function say(id: string, vol = 1, by = 'host') {
  for (const l of [getLang(), 'en']) {
    const c = lines[l]?.[id], url = files[`./sound/say_${l}.mp3`]
    if (c && url) return talk(url, c, vol, by)
  }
}
/** Giọng của từng người chơi: nam trẻ, nữ trẻ, ông già, bà cô. */
export const voiceOf = (seat: number) => 'abcd'[((seat % 4) + 4) % 4]
