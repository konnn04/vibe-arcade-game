import * as T from 'three'
import type { Box } from '../fps/world'
import { ground, type House } from './island'

/** Mảnh vỡ thật: khối vuông văng ra, xoay, nảy trên đất rồi thu nhỏ biến mất. Nhà sập còn để lại một đống gạch. */
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; ax: number; ay: number; az: number; wx: number; wy: number; wz: number; w: number; h: number; d: number; life: number; still: boolean }
export function rubble(scene: T.Scene, phone: boolean) {
  const max = phone ? 190 : 420, geo = new T.BoxGeometry(1, 1, 1), bits: (Bit | null)[] = Array(max).fill(null), o = new T.InstancedMesh(geo, new T.MeshLambertMaterial(), max), pile = new T.InstancedMesh(geo, new T.MeshLambertMaterial(), 460)
  const dummy = new T.Object3D(), col = new T.Color(), zero = new T.Matrix4().makeScale(0, 0, 0); let head = 0, stock = 0, busy = false
  for (const m of [o, pile]) { m.frustumCulled = false; m.castShadow = m.receiveShadow = !phone; scene.add(m) }
  for (let i = 0; i < max; i++) { o.setMatrixAt(i, zero); o.setColorAt(i, col.set('#fff')) }
  pile.count = 0
  const r = () => Math.random() - .5
  function chip(x: number, y: number, z: number, vx: number, vy: number, vz: number, w: number, h: number, d: number, color: string, life: number) {
    const i = head; head = (head + 1) % max; busy = true
    bits[i] = { x, y, z, vx, vy, vz, ax: r() * 6, ay: r() * 6, az: r() * 6, wx: r() * 14, wy: r() * 9, wz: r() * 14, w, h, d, life, still: false }
    o.setColorAt(i, col.set(color).multiplyScalar(.78 + Math.random() * .35)); o.instanceColor!.needsUpdate = true
  }
  return {
    /** Nhà trúng tên lửa: từng mảng tường, mái theo đúng màu nhà văng ra khỏi tâm nổ. */
    burst(h: House) {
      const big = h.boxes.filter((b) => (b.x1 - b.x0) * (b.y1 - b.y0) * (b.z1 - b.z0) > .25), n = phone ? 85 : 190, from = big.length ? big : h.boxes
      if (!from.length) return
      for (let i = 0; i < n; i++) {
        const b: Box = from[Math.floor(Math.random() * from.length)], x = b.x0 + Math.random() * (b.x1 - b.x0), y = b.y0 + Math.random() * (b.y1 - b.y0), z = b.z0 + Math.random() * (b.z1 - b.z0), dx = x - h.x, dz = z - h.z, l = Math.hypot(dx, dz) || 1, k = 5 + Math.random() * 10, s = .3 + Math.random() ** 2 * 1.5
        chip(x, y, z, dx / l * k + r() * 5, 5 + Math.random() * 11 + (y - h.y) * .35, dz / l * k + r() * 5, s, s * (.35 + Math.random() * .6), s * (.6 + Math.random() * .6), b.c ?? h.color, 5 + Math.random() * 4)
      }
      this.heap(h)
    },
    /** Đống gạch vụn nằm lại chỗ nhà sập. */
    heap(h: House) {
      for (let i = 0; i < 38 && stock < 460; i++) {
        const u = Math.sqrt(Math.random()) * .5, a = Math.random() * 6.28, x = h.x + Math.cos(a) * u * h.w, z = h.z + Math.sin(a) * u * h.d, s = .5 + Math.random() * 1.3, b = h.boxes[Math.floor(Math.random() * h.boxes.length)]
        dummy.position.set(x, ground(x, z) + s * .12 + (.5 - u) * .7, z); dummy.rotation.set(r() * .9, r() * 6, r() * .9); dummy.scale.set(s, s * .35, s * .8); dummy.updateMatrix()
        pile.setMatrixAt(stock, dummy.matrix); pile.setColorAt(stock++, col.set(b?.c ?? h.color).multiplyScalar(.55 + Math.random() * .3))
      }
      pile.count = stock; pile.instanceMatrix.needsUpdate = true; if (pile.instanceColor) pile.instanceColor.needsUpdate = true
    },
    /** Hàng rào gãy: vài thanh gỗ văng theo hướng va. */
    snap(x: number, y: number, z: number, along: number, color: string, vx = 0, vz = 0) {
      for (let i = 0; i < 9; i++) { const u = r() * 2, long = i % 3 === 0; chip(x + Math.sin(along) * u, y + .2 + Math.random() * .8, z + Math.cos(along) * u, vx * .6 + r() * 6, 2.5 + Math.random() * 4, vz * .6 + r() * 6, .12, long ? .12 : .8, long ? 1.1 : .16, color, 3 + Math.random() * 2) }
    },
    update(dt: number) {
      if (!busy || dt <= 0) return
      busy = false
      for (let i = 0; i < max; i++) {
        const q = bits[i]; if (!q) continue
        busy = true; q.life -= dt
        if (q.life <= 0) { bits[i] = null; o.setMatrixAt(i, zero); continue }
        if (!q.still) {
          q.vy -= 19 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.ax += q.wx * dt; q.ay += q.wy * dt; q.az += q.wz * dt
          const f = Math.max(-.6, ground(q.x, q.z)) + q.h * .5
          if (q.y < f) { q.y = f; if (q.vy < -2.5) { q.vy *= -.34; q.vx *= .6; q.vz *= .6; q.wx *= .55; q.wy *= .55; q.wz *= .55 } else { q.still = true; q.ax = Math.round(q.ax / Math.PI) * Math.PI + .1; q.az = Math.round(q.az / Math.PI) * Math.PI + .08 } }
        }
        const k = Math.min(1, q.life / .6); dummy.position.set(q.x, q.y, q.z); dummy.rotation.set(q.ax, q.ay, q.az); dummy.scale.set(q.w * k, q.h * k, q.d * k); dummy.updateMatrix(); o.setMatrixAt(i, dummy.matrix)
      }
      o.instanceMatrix.needsUpdate = true
    },
  }
}
