import { BufferAttribute, Color, type BufferGeometry, type ColorRepresentation, type Mesh } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/** Nạp .glb và trả về geometry theo tên vật thể trong Blender. */
export async function loadParts(url: string): Promise<Record<string, BufferGeometry>> {
  const g = await new GLTFLoader().loadAsync(url)
  const out: Record<string, BufferGeometry> = {}
  g.scene.traverse((o) => { if ((o as Mesh).isMesh) out[o.name] = (o as Mesh).geometry })
  return out
}
/** Bản sao đã tô màu. Trong Blender, alpha của đỉnh cho biết phần nào giữ màu riêng (1) và phần nào ăn theo màu này (0). */
export function tint(src: BufferGeometry, color: ColorRepresentation = '#ffffff') {
  const g = src.clone(), a = g.attributes.color, c = new Color(color), o = new Float32Array(a.count * 3)
  for (let i = 0; i < a.count; i++) {
    const k = a.itemSize > 3 ? a.getW(i) : 1
    o[i * 3] = a.getX(i) * (c.r * (1 - k) + k); o[i * 3 + 1] = a.getY(i) * (c.g * (1 - k) + k); o[i * 3 + 2] = a.getZ(i) * (c.b * (1 - k) + k)
  }
  g.setAttribute('color', new BufferAttribute(o, 3))
  return g
}
/** Ghép các phần đã tô thành một mẫu, chỉ tốn một lần vẽ. */
export const merge = (list: BufferGeometry[]) => { const g = mergeGeometries(list)!; list.forEach((p) => p.dispose()); return g }
