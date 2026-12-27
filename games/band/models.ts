import { loadParts, tint } from '@arcade/kit3d'
import type { BufferGeometry } from 'three'
import url from './assets/band.glb?url'
const P = await loadParts(url), memo = new Map<string, BufferGeometry>()
/** Mẫu Blender đã tô màu, dùng chung cả ván. */
export const geo = (n: string, c = '#ffffff') => { const k = n + c; let g = memo.get(k); if (!g) memo.set(k, (g = tint(P[n], c))); return g }
/** Bản soi gương trái phải: đàn đặt bên phải sân khấu thì nắp vẫn mở về phía khán giả. */
export const flip = (n: string) => { const k = n + '|'; let g = memo.get(k); if (g) return g; g = tint(P[n], '#ffffff').clone().toNonIndexed(); g.scale(-1, 1, 1); for (const a of Object.values(g.attributes)) for (let i = 0; i < a.count; i += 3) for (let j = 0; j < a.itemSize; j++) { const x = a.getComponent(i, j); a.setComponent(i, j, a.getComponent(i + 1, j)); a.setComponent(i + 1, j, x) } memo.set(k, g); return g }
