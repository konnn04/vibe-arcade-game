import * as THREE from 'three'
import { Builder } from './build'

const DARK = '#1b1530'
const mix = (c: string, d: string, t: number) => new THREE.Color(c).lerp(new THREE.Color(d), t)

/** Tám linh vật, mỗi chỗ ngồi một con để nhìn dáng là biết ai. Gốc toạ độ ở cổ, mặt nhìn về +z. */
export function headGeo(slot: number, color: string) {
  const b = new Builder()
  const lite = mix(color, '#fff4dc', 0.62)
  const deep = mix(color, DARK, 0.28)
  b.ball(0.42, color, [0, 0.4, 0], [1, 0.94, 0.94], 20)
  const eye = (x = 0.16, y = 0.46, z = 0.34, r = 0.09) => { for (const s of [-1, 1]) b.ball(r, '#ffffff', [s * x, y, z], [1, 1.2, 0.6], 10).ball(r * 0.58, DARK, [s * x * 0.94, y, z + r * 0.42], [1, 1.15, 0.6], 8) }
  switch (slot % 8) {
    case 0: // mèo
      for (const s of [-1, 1]) b.cone(0.15, 0.3, color, [s * 0.24, 0.82, 0], [0, 0, -s * 0.25], 4).cone(0.08, 0.2, lite, [s * 0.235, 0.8, 0.05], [0, 0, -s * 0.25], 4)
      b.ball(0.17, lite, [0, 0.29, 0.31], [1.2, 0.8, 0.8], 12).ball(0.045, DARK, [0, 0.36, 0.45])
      eye(); break
    case 1: // gấu
      for (const s of [-1, 1]) b.ball(0.15, color, [s * 0.3, 0.74, 0], [1, 1, 0.6], 12).ball(0.09, lite, [s * 0.3, 0.74, 0.06], [1, 1, 0.6], 10)
      b.ball(0.2, lite, [0, 0.28, 0.3], [1.1, 0.85, 0.9], 12).ball(0.07, DARK, [0, 0.36, 0.47], [1.2, 0.8, 0.8])
      eye(0.17, 0.5); break
    case 2: // thỏ
      for (const s of [-1, 1]) b.ball(0.11, color, [s * 0.15, 1, -0.05], [1, 3, 0.7], 12).ball(0.06, lite, [s * 0.15, 1, 0.02], [1, 3.6, 0.7], 10)
      b.ball(0.13, lite, [0, 0.29, 0.34], [1.3, 0.8, 0.7], 12).box(0.09, 0.09, 0.03, '#ffffff', [0, 0.19, 0.42])
      eye(); break
    case 3: // ếch
      for (const s of [-1, 1]) b.ball(0.16, color, [s * 0.22, 0.76, 0.12], undefined, 12).ball(0.11, '#ffffff', [s * 0.22, 0.79, 0.2], undefined, 10).ball(0.06, DARK, [s * 0.21, 0.8, 0.29], undefined, 8)
      b.ball(0.36, lite, [0, 0.27, 0.1], [1, 0.5, 0.92], 14).box(0.4, 0.025, 0.03, DARK, [0, 0.36, 0.405]); break
    case 4: // cáo
      for (const s of [-1, 1]) b.cone(0.14, 0.38, color, [s * 0.25, 0.84, 0], [0, 0, -s * 0.2], 4).cone(0.07, 0.16, DARK, [s * 0.27, 0.96, 0], [0, 0, -s * 0.2], 4)
      b.cone(0.17, 0.36, lite, [0, 0.31, 0.44], [Math.PI / 2, 0, 0], 10).ball(0.05, DARK, [0, 0.31, 0.62])
      eye(0.17, 0.5); break
    case 5: // heo
      for (const s of [-1, 1]) b.cone(0.13, 0.22, deep, [s * 0.27, 0.77, 0.1], [0.7, 0, -s * 0.3], 5)
      b.cyl(0.15, 0.16, 0.14, lite, [0, 0.33, 0.42], [Math.PI / 2, 0, 0]).ball(0.035, DARK, [-0.05, 0.33, 0.49]).ball(0.035, DARK, [0.05, 0.33, 0.49])
      eye(0.18, 0.52, 0.32); break
    case 6: // cú
      for (const s of [-1, 1]) b.cone(0.1, 0.24, deep, [s * 0.28, 0.79, 0.05], [0, 0, -s * 0.5], 5).cyl(0.17, 0.17, 0.06, lite, [s * 0.16, 0.45, 0.35], [Math.PI / 2, 0, 0])
      b.cone(0.07, 0.17, '#ffb61e', [0, 0.34, 0.44], [2.2, 0, 0], 6)
      eye(0.16, 0.45, 0.38, 0.1); break
    default: // robot
      b.box(0.62, 0.26, 0.1, DARK, [0, 0.45, 0.35]).cyl(0.02, 0.02, 0.3, deep, [0, 0.92, 0]).ball(0.07, '#ff4b3e', [0, 1.08, 0])
      for (const s of [-1, 1]) b.ball(0.065, '#7dfcff', [s * 0.14, 0.45, 0.41], [1, 1.3, 0.5]).cyl(0.1, 0.1, 0.1, deep, [s * 0.43, 0.42, 0], [0, 0, Math.PI / 2])
  }
  return b.build()
}
/** Thân trên, cổ ở gốc toạ độ, vai rộng 0.6. */
export function torsoGeo(color: string) {
  const b = new Builder()
  b.ball(0.32, mix(color, DARK, 0.18), [0, -0.28, 0], [1, 1.1, 0.8], 14)
  b.ball(0.2, '#fff4dc', [0, -0.3, 0.13], [0.95, 1.1, 0.7], 12)
  b.torus(0.17, 0.05, '#fff4dc', [0, -0.03, 0], [Math.PI / 2, 0, 0])
  return b.build()
}
