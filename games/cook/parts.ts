import { loadParts, tint } from '@arcade/kit3d'
import type { BufferGeometry } from 'three'
import url from './assets/cook.glb?url'
const P = await loadParts(url), memo = new Map<string, BufferGeometry>()
export function part(name: string, color = '#ffffff') { const k = name + color; let g = memo.get(k); if (!g) memo.set(k, (g = tint(P[name], color))); return g }
