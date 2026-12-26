import { loadParts, tint } from '@arcade/kit3d'
import type { BufferGeometry } from 'three'
import url from './assets/tycoon.glb?url'
const P = await loadParts(url), memo = new Map<string, BufferGeometry>()
/** Mẫu Blender đã tô màu, dùng chung nên đừng dispose. */
export const geo = (n: string, c = '#ffffff') => { const k = n + c; let g = memo.get(k); if (!g) memo.set(k, (g = tint(P[n], c))); return g }
