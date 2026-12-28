import type { Mini } from '../core'
import { RUN } from './run'
import { BEAT } from './beat'
import { TOUCH } from './touch'
import { MIND } from './mind'
import { DUEL } from './duel'
import { ACTION } from './action'
export const MINIS: Mini[] = [...ACTION, ...RUN, ...BEAT, ...TOUCH, ...MIND, ...DUEL]
export const miniById = (id: string) => MINIS.find((m) => m.id === id)!
