import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { hasEnglish, msg, setLang, tr } from './i18n'
import '../../../web/src/en'

const root = join(import.meta.dirname, '../../..')
// Tên riêng của máy chơi cùng, và phần đuôi chỉ dùng để phân biệt khoá
const names = ['Còi', 'Sún', 'Tẹt', 'Ròm', 'Cu Tỏi', 'Mập', 'Xoăn', 'Lùn', 'Hí', 'Tèo', 'Bông', 'Cà Pháo', 'Mít Ướt', 'Sấm Sét', 'Ốc Tiêu', 'Ba Khía', 'Lì Xì', 'Tí', 'Bơ', 'Mây', ' (số)', 'Tiếng Việt']
const code = ['web/src', ...readdirSync(join(root, 'games')).map((g) => 'games/' + g)].flatMap((d) =>
  readdirSync(join(root, d)).filter((f) => /\.tsx?$/.test(f) && f !== 'en.ts' && f !== 'help.ts' && !f.includes('.test.')).map((f) => join(d, f)))

test('mọi câu tiếng Việt trong code đều có bản tiếng Anh', async () => {
  for (const g of readdirSync(join(root, 'games'))) await import(join(root, 'games', g, 'en.ts'))
  const miss: string[] = []
  for (const f of code) {
    const src = readFileSync(join(root, f), 'utf8').replace(/tags: "[^"]*"/, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
    // Chữ Việt nằm ngoài tr() trong template literal thì không dịch được
    for (const [t] of src.matchAll(/`[^`]*`/g)) if (/[à-ỹđ]/i.test(t.replace(/'[^'\n]*'/g, ''))) miss.push(f + ': ' + t.slice(0, 90))
    // Chuỗi trong nháy đơn, nháy kép, và chữ nằm trần giữa hai thẻ JSX
    for (const [, a, b, c] of src.matchAll(/'((?:[^'\\\n]|\\.)*)'|"([^"\n]*)"|>([^<>{}\n]+)</g)) {
      const s = a ?? b ?? c
      if (/[à-ỹđ]/i.test(s) && !names.includes(s) && !hasEnglish(s)) miss.push(f + ': ' + s)
    }
  }
  expect(miss).toEqual([])
})

test('tham số lồng nhau được dịch, tên người giữ nguyên', () => {
  setLang('en')
  expect(tr(msg('Viên thứ {0} là {1}', 3, msg('đạn giả')))).toBe('Shell number 3 is: a blank')
  expect(tr('Lượt của {0}', 'Khó')).toBe("Khó's turn")
  setLang('vi')
  expect(tr(msg('Đợt {0}', 2))).toBe('Đợt 2')
})
