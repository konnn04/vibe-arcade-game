import type { ControllerModule, GameManifest, Help, Options, ScreenModule } from '@arcade/sdk'

// Thêm game = thêm thư mục trong games/. Manifest nhẹ được nạp sẵn,
// còn luật chơi, hình 3D và tay cầm là các gói riêng, chỉ tải khi mở game.
const manifests = import.meta.glob<GameManifest>('../../games/*/manifest.ts', { eager: true, import: 'default' })
const covers = import.meta.glob<string>('../../games/*/cover.webp', { eager: true, query: '?url', import: 'default' })
const helps = import.meta.glob<Help>('../../games/*/help.ts', { eager: true, import: 'default' })
const pics = import.meta.glob<string>('../../games/*/pics/*.webp', { eager: true, query: '?url', import: 'default' })
const clips = import.meta.glob<string>('../../games/*/clip.mp4', { eager: true, query: '?url', import: 'default' })
const screens = import.meta.glob<ScreenModule>('../../games/*/screen.ts')
const pads = import.meta.glob<ControllerModule>('../../games/*/controller.tsx')

const order = ['wolf', 'goose', 'draw', 'party', 'golf', 'tower', 'movers', 'hide', 'dungeon', 'net', 'band', 'bluff', 'poker', 'fps', 'survival', 'moba', 'fruit', 'duck', 'dance', 'raid', 'dash', 'snake', 'tycoon', 'tuong', 'caro', 'cook', 'ball', 'ludo', 'stick', 'bomb', 'fish', 'fight', 'brawl', 'kart', 'zombie', 'duo', 'tank', 'pool', 'buckshot', 'uno', 'tienlen', 'xidach']
const rank = (id: string) => (order.indexOf(id) + 1 || 99)
const dir = (id: string) => `../../games/${id}/`

export const games = Object.values(manifests).sort((a, b) => rank(a.id) - rank(b.id))
export const gameById = (id: string | null) => games.find((g) => g.id === id) ?? null
export const coverOf = (id: string) => covers[dir(id) + 'cover.webp']
/** Clip chơi thử ngắn, quay bằng scripts/clips.mjs. */
export const clipOf = (id: string) => clips[dir(id) + 'clip.mp4'] as string | undefined
export const helpOf = (id: string): Help => helps[dir(id) + 'help.ts'] ?? { opts: {}, guide: [] }
/** Ảnh của một lựa chọn: games/<id>/pics/<mục>-<giá trị>.webp, chụp bằng scripts/pics.mjs. */
export const picOf = (id: string, opt: string, value: string) => pics[`${dir(id)}pics/${opt}-${value}.webp`] as string | undefined
const boot = (id: string) => gameById(id)?.boot?.().catch(() => {})
export const loadScreen = async (id: string) => (await Promise.all([screens[dir(id) + 'screen.ts'](), boot(id)]))[0]
/** Mọi lựa chọn đang đặt đều đã biết? Chưa thì nạp thêm (máy khác vừa thêm bài nhạc). */
export const known = (g: GameManifest, o: Options) => g.options.every((x) => o[x.id] === undefined || !x.add || x.choices.some((c) => c.value === o[x.id]))
export const learn = boot
export const loadPad = async (id: string) => (await Promise.all([pads[dir(id) + 'controller.tsx'](), boot(id)]))[0]
export const defaults = (g: GameManifest): Options => Object.fromEntries(g.options.map((o) => [o.id, o.default]))

export const controlOption = (g: GameManifest, o: Options) => g.options.find((q) => q.individual && q.individual === o[q.id] && (!q.when || q.when(o)))
