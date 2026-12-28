// Dựng trận cho bài kiểm thử và bài đo cân bằng.
import type { GamePlayer, GameResult, Options } from '@arcade/sdk'
import { TowerSim } from './sim'

export const mk = (humans: number, bots: number): GamePlayer[] => Array.from({ length: humans + bots }, (_, i) => ({ id: 'p' + i, slot: i, name: 'P' + i, color: '#fff', bot: i >= humans, online: true }))
export const make = (humans: number, bots: number, o: Options = {}, seed = 3, save: Record<string, number> = {}) => {
  const out: { r: GameResult | null; save: Record<string, number> } = { r: null, save }
  const s = new TowerSim({ players: mk(humans, bots), options: { mode: 'camp', stage: '1', level: 'mid', eco: 'own', sell: 'own', ...o }, seed, vibrate() {}, sound() {}, setSave: (k, v) => { out.save[k] = v }, end: (r) => { out.r = r } }, save, 20000)
  return { s, out }
}
export const play = (s: TowerSim, out: { r: GameResult | null }, max = 1500) => { let t = 0; for (; t < max && !out.r; t += 1 / 30) s.step(1 / 30); return t }
