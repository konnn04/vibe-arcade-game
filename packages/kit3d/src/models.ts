import type { BufferGeometry, Mesh } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

/** Nạp .glb và trả về geometry theo tên vật thể trong Blender. */
export async function loadParts(url: string): Promise<Record<string, BufferGeometry>> {
  const g = await new GLTFLoader().loadAsync(url)
  const out: Record<string, BufferGeometry> = {}
  g.scene.traverse((o) => { if ((o as Mesh).isMesh) out[o.name] = (o as Mesh).geometry })
  return out
}
