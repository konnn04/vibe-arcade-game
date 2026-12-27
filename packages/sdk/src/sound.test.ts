import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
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
    for (const [, n] of t.matchAll(/(?:playMusic\(|music: )'([a-z]+)'/g)) if (!existsSync(join(__dirname, `sound/m_${n}.mp3`))) miss.push(f + ' nhạc ' + n)
  }
  expect(miss).toEqual([])
})
