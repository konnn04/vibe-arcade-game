import type { BufferGeometry } from 'three'
import url from '../assets/arms.glb?url'
import { loadParts, tint } from './models'

/** Đồ nghề cầm tay, đạn, thùng tiếp tế, lưỡi cưa. Nòng hướng +z, tay nắm ở gốc toạ độ. */
const P = await loadParts(url), memo = new Map<string, BufferGeometry>()
export type ArmPart = 'bat' | 'sword' | 'pistol' | 'shotgun' | 'smg' | 'rail' | 'rocket' | 'bubble' | 'nade' | 'hook' | 'hook_head' | 'melon' | 'egg' | 'chute' | 'supply' | 'medkit' | 'saw'
/** Geometry dùng chung, đừng dispose. */
export const armGeo = (n: ArmPart, color = '#ffffff') => { const k = n + color; let g = memo.get(k); if (!g) memo.set(k, (g = tint(P[n], color))); return g }
