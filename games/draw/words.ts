/** Từ riêng của nhóm: kho lưu của máy chủ chỉ nhận số, nên mỗi số chứa ba ký tự. */
import type { Save } from '@arcade/sdk'
import { MAX_WORD, MAX_WORDS } from './modes'

const B = 65536
export function packWord(w: string): number[] {
  const out: number[] = []
  for (let i = 0; i < MAX_WORD; i += 3) out.push((w.charCodeAt(i) || 0) * B * B + (w.charCodeAt(i + 1) || 0) * B + (w.charCodeAt(i + 2) || 0))
  return out
}
export function readWords(s: Save): string[] {
  const out: string[] = []
  for (let i = 0; i < MAX_WORDS; i++) {
    if (!s[`w${i}_0`]) continue
    let w = ''
    for (let j = 0; j < MAX_WORD / 3; j++) { const v = s[`w${i}_${j}`] || 0; for (const c of [Math.floor(v / B / B), Math.floor(v / B) % B, v % B]) if (c) w += String.fromCharCode(c) }
    out.push(w)
  }
  return out
}
