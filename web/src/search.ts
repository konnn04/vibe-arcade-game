import type { GameManifest, Kind } from '@arcade/sdk'

/** Bỏ dấu để gõ "co tuong" cũng ra Cờ Tướng. */
export const plain = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim()
export const KINDS: [Kind, string][] = [['action', 'Hành động'], ['race', 'Đua xe'], ['party', 'Tiệc tùng'], ['team', 'Đồng đội'], ['board', 'Cờ và bàn'], ['card', 'Game bài']]
/** Mọi từ đã gõ đều phải có trong tên, câu giới thiệu hay từ khoá; tên khớp đứng trước. */
export function findGames(list: GameManifest[], text: string, kind: Kind | '', word: (t: string) => string = (t) => t) {
  const q = plain(text).split(/\s+/).filter(Boolean), pool = list.filter((g) => !kind || g.kind === kind)
  if (!q.length) return pool
  const name = (g: GameManifest) => plain(g.title + ' ' + word(g.title)), all = (g: GameManifest) => name(g) + ' ' + plain([g.tagline, word(g.tagline), g.tags ?? '', g.id].join(' '))
  return pool.filter((g) => q.every((w) => all(g).includes(w))).sort((a, b) => Number(q.every((w) => name(b).includes(w))) - Number(q.every((w) => name(a).includes(w))))
}
