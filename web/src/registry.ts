import type { ControllerModule, GameManifest, Options, ScreenModule } from '@arcade/sdk'

// Thêm game = thêm thư mục trong games/. Manifest nhẹ được nạp sẵn,
// còn luật chơi, hình 3D và tay cầm là các gói riêng, chỉ tải khi mở game.
const manifests = import.meta.glob<GameManifest>('../../games/*/manifest.ts', { eager: true, import: 'default' })
const covers = import.meta.glob<string>('../../games/*/cover.svg', { eager: true, query: '?url', import: 'default' })
const screens = import.meta.glob<ScreenModule>('../../games/*/screen.ts')
const pads = import.meta.glob<ControllerModule>('../../games/*/controller.tsx')

const order = ['wolf', 'goose', 'draw', 'party', 'hide', 'dungeon', 'net', 'band', 'bluff', 'poker', 'fps', 'moba', 'dance', 'raid', 'dash', 'snake', 'tycoon', 'tuong', 'caro', 'cook', 'ball', 'ludo', 'stick', 'bomb', 'fish', 'fight', 'brawl', 'kart', 'zombie', 'duo', 'tank', 'pool', 'buckshot', 'uno', 'tienlen', 'xidach']
const rank = (id: string) => (order.indexOf(id) + 1 || 99)
const dir = (id: string) => `../../games/${id}/`

export const games = Object.values(manifests).sort((a, b) => rank(a.id) - rank(b.id))
export const gameById = (id: string | null) => games.find((g) => g.id === id) ?? null
export const coverOf = (id: string) => covers[dir(id) + 'cover.svg']
export const loadScreen = (id: string) => screens[dir(id) + 'screen.ts']()
export const loadPad = (id: string) => pads[dir(id) + 'controller.tsx']()
export const defaults = (g: GameManifest): Options => Object.fromEntries(g.options.map((o) => [o.id, o.default]))
