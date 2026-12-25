import { lerpList, type HostCtx } from '@arcade/sdk'
import { ZombieSim, type ZombieGame } from './sim'
export { createView } from './view'
export const createHost = (c: HostCtx) => new ZombieSim(c)
export const interpolate = (a: ZombieGame, b: ZombieGame, t: number): ZombieGame => ({
  ...b,
  heroes: lerpList(a.heroes, b.heroes, t, ['x', 'z', 'mv', 'pitch'], ['yaw']),
  zeds: lerpList(a.zeds, b.zeds, t, ['x', 'z', 'atk'], ['h']),
  projs: lerpList(a.projs, b.projs, t, ['x', 'y', 'z']),
})
