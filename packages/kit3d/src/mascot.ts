import url from '../assets/mascots.glb?url'
import { loadParts, tint } from './models'

export const mascotParts = await loadParts(url)
const parts = mascotParts
/** Tám linh vật, mỗi chỗ ngồi một con để nhìn dáng là biết ai. Gốc toạ độ ở cổ, mặt nhìn về +z. */
export const headGeo = (slot: number, color: string) => tint(parts['head_' + (slot % 8)], color)
/** Thân trên với trang phục riêng của từng con, cổ ở gốc toạ độ, vai rộng 0.6. */
export const torsoGeo = (slot: number, color: string) => tint(parts['torso_' + (slot % 8)], color)
