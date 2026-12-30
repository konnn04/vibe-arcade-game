import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { CUES } from './audio'
const root = join(__dirname, '../../..'), bank = JSON.parse(readFileSync(join(__dirname, 'sound/sfx.json'), 'utf8'))
const files = readdirSync(join(root, 'games')).map((g) => join(root, 'games', g)).concat(join(root, 'web/src'), join(root, 'packages/cards/src')).flatMap((d) => readdirSync(d).filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.')).map((f) => join(d, f)))
test('mọi tiếng động và bài nhạc game gọi tới đều có bản thu', () => {
  const miss: string[] = []
  for (const f of files) {
    const t = readFileSync(f, 'utf8')
    for (const [, n] of t.matchAll(/sfx\('([a-z]+)'/g)) if (!bank[n]) miss.push(f + ' ' + n)
    for (const [, l] of t.matchAll(/(?:ATK|CAST)[^=]*= (\[.*\])/g)) for (const [, n] of l.matchAll(/'([a-z]+)'/g)) if (!bank[n]) miss.push(f + ' ' + n)
    for (const [, n] of t.matchAll(/snd: '([a-z]+)'/g)) if (!bank[n]) miss.push(f + ' ' + n)
    for (const [, c] of t.matchAll(/sfx\(([^'()]*\?[^()]*)\)/g)) for (const [, n] of c.matchAll(/[?:] '([a-z]+)'/g)) if (!bank[n]) miss.push(f + ' ' + n)
    for (const [, n] of t.matchAll(/(?:playMusic\(|music: )'([a-z]+)'/g)) if (!(CUES[n] ?? [n]).every((k) => existsSync(join(__dirname, `sound/m_${k}.mp3`)))) miss.push(f + ' nhạc ' + n)
  }
  expect(miss).toEqual([])
})
test('mọi câu thoại game gọi tới đều có trong bộ lời của từng ngôn ngữ', () => {
  const book = JSON.parse(readFileSync(join(__dirname, 'sound/say.json'), 'utf8')), miss: string[] = []
  for (const [l, map] of Object.entries<Record<string, unknown>>(book)) {
    expect(existsSync(join(__dirname, `sound/say_${l}.mp3`))).toBe(true)
    for (const f of files) { const t = readFileSync(f, 'utf8'); if (t.includes('sdk/speech')) for (const [, n] of t.matchAll(/\bsay\('([a-zA-Z]+)'/g)) if (!map[n]) miss.push(l + ' ' + f + ' ' + n) }
    for (const w of 'abcd') for (const k of ['last', ...Array.from({ length: 8 }, (_, i) => 'taunt' + i)]) if (!map[k + w]) miss.push(l + ' ' + k + w)
  }
  expect(miss).toEqual([])
})
