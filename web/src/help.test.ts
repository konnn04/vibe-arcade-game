import { expect, test } from 'vitest'
import { hasEnglish } from '@arcade/sdk'
import { games, helpOf } from './registry'
import { mainOf } from './Settings'

test('game nào cũng có hướng dẫn, chế độ nào cũng có lời giải thích', () => {
  const miss: string[] = []
  for (const g of games) {
    const h = helpOf(g.id), main = mainOf(g.options)
    if (h.guide.length < 2) miss.push(`${g.id}: thiếu phần Cách chơi`)
    if (main && !(main.id in h.opts && '_' in h.opts[main.id] && main.choices.length > 12)) for (const c of main.choices) if (!c.desc && !h.opts[main.id]?.[c.value]) miss.push(`${g.id}.${main.id}=${c.value}: ${c.label}`)
    for (const [id, o] of Object.entries(h.opts)) { const x = g.options.find((p) => p.id === id); if (!x) miss.push(`${g.id}: không có mục ${id}`); else for (const v of Object.keys(o)) if (v !== '_' && !x.choices.some((c) => c.value === v)) miss.push(`${g.id}.${id}: không có lựa chọn ${v}`) }
    for (const s of h.guide) for (const t of [s.title, ...s.lines]) if (!hasEnglish(t)) miss.push(`${g.id}: ${t}`)
  }
  expect(miss).toEqual([])
})
