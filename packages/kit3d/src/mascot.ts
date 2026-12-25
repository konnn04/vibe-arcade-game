import url from '../assets/mascots.glb?url'
import { loadParts, tint } from './models'

const parts = await loadParts(url)
/** Tám linh vật, mỗi chỗ ngồi một con để nhìn dáng là biết ai. Gốc toạ độ ở cổ, mặt nhìn về +z. */
export const headGeo = (slot: number, color: string) => tint(parts['head_' + (slot % 8)], color)
/** Thân trên, cổ ở gốc toạ độ, vai rộng 0.6. */
export const torsoGeo = (color: string) => tint(parts.torso, color)
