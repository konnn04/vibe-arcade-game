import { expect, test } from 'vitest'
import type { GameManifest } from '@arcade/sdk'
import { findGames, plain } from './search'
const g = (id: string, title: string, kind: GameManifest['kind'], tags = '') => ({ id, title, tagline: '', kind, tags }) as GameManifest
const L = [g('a', 'Bắn Tăng', 'action', 'xe tăng'), g('b', 'Đua Kart', 'race', 'đua xe'), g('c', 'Cờ Tướng', 'board')]
const ids = (t: string, k: any = '') => findGames(L, t, k).map((x) => x.id).join('')
test('tìm không cần dấu, theo nhóm và theo từ khoá', () => {
  expect(plain('Đua Xe Tăng')).toBe('dua xe tang')
  expect(ids('')).toBe('abc'); expect(ids('co tuong')).toBe('c'); expect(ids('CỜ')).toBe('c'); expect(ids('xe')).toBe('ab'); expect(ids('xe', 'race')).toBe('b'); expect(ids('tang xe')).toBe('a'); expect(ids('zzz')).toBe('')
})
