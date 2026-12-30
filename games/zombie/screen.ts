import { lerpList, type HostCtx } from '@arcade/sdk'
import { ZombieSim, type ZombieGame } from './sim'
export { createView } from './view'
export const createHost = (c: HostCtx) => new ZombieSim(c)
export const interpolate = (a: ZombieGame, b: ZombieGame, t: number): ZombieGame => ({
  ...b,
  heroes: lerpList(a.heroes, b.heroes, t, ['x', 'y', 'z', 'mv', 'pitch'], ['yaw']),
  zeds: lerpList(a.zeds, b.zeds, t, ['x', 'y', 'z', 'atk'], ['h']),
  projs: lerpList(a.projs, b.projs, t, ['x', 'y', 'z']),
  lob: lerpList(a.lob, b.lob, t, ['x', 'y', 'z']),
  cart: a.cart && b.cart ? { x: b.cart.x, z: a.cart.z + (b.cart.z - a.cart.z) * t } : b.cart,
  crate: a.crate && b.crate ? { ...b.crate, y: a.crate.y + (b.crate.y - a.crate.y) * t } : b.crate,
})
