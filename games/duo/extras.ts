/** Hình của những thứ mới: khối lăn đuổi theo, trùm, vòng giẫm, sân đấu, khối băng, đèn gợi ý. */
import { damp } from '@arcade/sdk'
import { Builder, mesh, paint, type Particles } from '@arcade/kit3d'
import * as THREE from 'three'
import type { Level } from './levels'
import { seeThrough } from './see'
import { miniPad, type DuoGame } from './sim'

const X: [number, number, number] = [Math.PI / 2, 0, 0]
const flat = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })

/** Trùm mỗi chương: một thân to, hai mắt, thêm vài nét riêng. */
function bossGeo(kind: number) {
  const b = new Builder(), C = ['#d8a84a', '#8a90a8', '#8a6ae0', '#c88a3a', '#5a8a5a', '#6ab84a', '#eef6ff'][kind], D = ['#8a5a2a', '#4a4e68', '#4a3a9a', '#6a3a1a', '#3a4a3a', '#3a7a2a', '#a8c8e8'][kind]
  b.ball(1.35, C, [0, 1.15, 0], [1, 0.9, 1], 22).ball(0.95, C, [0, 2.5, 0.1], [1, 0.95, 1], 20)
  for (const s of [-1, 1]) b.ball(0.26, '#fff8ec', [s * 0.42, 2.65, 0.92], [1, 1, 0.6], 12).ball(0.12, '#241830', [s * 0.42, 2.62, 1.09], [1, 1, 0.6], 8).box(0.62, 0.14, 0.14, D, [s * 0.42, 3, 0.95], [0, 0, s * 0.35]).ball(0.5, D, [s * 1.5, 1.2, 0.25], [0.8, 1.1, 0.8], 12).ball(0.55, D, [s * 0.75, 0.2, 0.35], [1, 0.55, 1.3], 12)
  if (kind === 0) b.cone(1.5, 1, '#c8862a', [0, 3.65, 0], undefined, 18).cyl(1.7, 1.7, 0.14, '#c8862a', [0, 3.2, 0], undefined, 22)
  else if (kind === 1) b.cyl(0.08, 0.08, 0.8, D, [0, 3.7, 0]).ball(0.22, '#ff5a3a', [0, 4.15, 0]).box(1.3, 0.5, 0.3, D, [0, 1.3, 1.25]).torus(0.3, 0.09, '#e8b83a', [0, 1.3, 1.42])
  else if (kind === 2) for (let i = -2; i <= 2; i++) b.cone(0.2, 0.7, '#ffd23f', [i * 0.34, 3.55 - Math.abs(i) * 0.1, 0.1])
  else if (kind === 3) { for (const s of [-1, 1]) b.cone(0.3, 0.8, D, [s * 0.6, 3.5, 0], [0, 0, -s * 0.4]); b.cone(0.18, 0.5, '#ffb03a', [0, 2.35, 1.15], X).cyl(0.55, 0.55, 0.12, '#fff0c0', [0, 1.3, 1.3], X, 24).box(0.08, 0.45, 0.1, D, [0, 1.45, 1.4]) }
  else if (kind === 4) { b.ball(1.55, D, [0, 1.6, -0.35], [1.1, 0.85, 1], 18); for (let i = 0; i < 7; i++) b.cone(0.3, 0.7, '#ff7a2a', [Math.cos(i) * 0.9, 2.75 + Math.sin(i * 2) * 0.15, -0.5 + Math.sin(i) * 0.6]) }
  else if (kind === 5) { for (const s of [-1, 1]) b.ball(0.4, C, [s * 0.5, 3.2, 0.3]).ball(0.24, '#fff8ec', [s * 0.5, 3.3, 0.6]).ball(0.11, '#241830', [s * 0.5, 3.3, 0.83]); b.torus(0.5, 0.08, '#c83a5a', [0, 2.25, 0.85]).cone(0.45, 0.5, '#ffd23f', [0, 3.75, 0], [Math.PI, 0, 0], 6) }
  else b.cone(0.16, 0.8, '#ff8a2a', [0, 2.45, 1.35], X).cyl(0.7, 0.7, 0.9, '#33304a', [0, 3.7, 0], undefined, 18).cyl(1.05, 1.05, 0.12, '#33304a', [0, 3.25, 0], undefined, 22).torus(1.02, 0.16, '#e0567a', [0, 1.98, 0], X)
  return b.build()
}

export function makeExtras(L: Level, scene: THREE.Scene, fx: Particles) {
  // Khối lăn: một hàng cầu gai chắn hết lối, thấp để không che người
  const roller = new THREE.Group()
  if (L.chases.length) {
    const b = new Builder().ball(1.05, ['#8a5a3e', '#6a6478', '#4a3a70', '#b8703a', '#5a6a60', '#7a4a9a', '#d8ecff'][L.ch], [0, 0, 0], undefined, 14)
    for (let i = 0; i < 14; i++) { const a = i * 2.4, y = 1 - (i / 13) * 2, r = Math.sqrt(1 - y * y); const n = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), g = new THREE.ConeGeometry(0.2, 0.55, 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n)); b.add(g, '#fff4dc', { at: [n.x * 1.2, n.y * 1.2, n.z * 1.2] }) }
    const geo = b.build(), mat = seeThrough(paint({ roughness: 0.7 }))
    for (let i = -3; i <= 3; i++) { const m = mesh(geo, mat); m.position.x = i * 2.3; roller.add(m) }
    roller.visible = false; scene.add(roller)
  }
  // Trùm
  const B = L.boss
  let boss: THREE.Mesh | null = null, hurt = 0, dead = 0, hp = -1
  if (B) { boss = mesh(bossGeo(B.kind), seeThrough(paint({ roughness: 0.55 }))); boss.position.set(B.x, B.y, B.z); scene.add(boss) }
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.5, 36).rotateX(-Math.PI / 2), flat('#ff3a2a', 0.95)), fill = new THREE.Mesh(new THREE.CircleGeometry(1.2, 36).rotateX(-Math.PI / 2), flat('#ff3a2a', 0.35))
  const foot = mesh(new Builder().ball(1.2, '#3a2c48', [0, 0, 0], [1.1, 0.6, 1.1], 14).build(), paint())
  for (const o of [ring, fill, foot]) { o.visible = false; scene.add(o) }
  // Sân đấu: hai ô xuất phát và mục tiêu
  const pads = L.minis.flatMap((m) => [0, 1].map((r) => { const p = miniPad(m, r), o = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.15, 4).rotateX(-Math.PI / 2), flat('#fff4dc', 0.9)); o.position.set(p.x, m.y + 0.05, p.z); o.userData.role = r; scene.add(o); return o }))
  const coin = mesh(new Builder().cyl(0.45, 0.45, 0.16, '#ffd23f', [0, 0, 0], X, 22).torus(0.45, 0.06, '#e09a20').build(), paint({ roughness: 0.3, metalness: 0.4, emissive: '#7a5000' }))
  const hill = new THREE.Mesh(new THREE.RingGeometry(2, 2.2, 48).rotateX(-Math.PI / 2), flat('#fff4a0', 0.95))
  const bomb = mesh(new Builder().ball(0.38, '#2a2438').cyl(0.06, 0.06, 0.3, '#e0b050', [0, 0.45, 0]).ball(0.12, '#ff6a2a', [0, 0.66, 0]).build(), paint({ roughness: 0.3 }))
  for (const o of [coin, hill, bomb]) { o.visible = false; scene.add(o) }
  // Vạch sân: vòng giữa và đường biên
  for (const m of L.minis) {
    const lines = [new THREE.RingGeometry(3.6, 3.8, 48).rotateX(-Math.PI / 2), new THREE.PlaneGeometry(19, 0.16).rotateX(-Math.PI / 2).translate(0, 0, -5.6), new THREE.PlaneGeometry(19, 0.16).rotateX(-Math.PI / 2).translate(0, 0, 5.6), new THREE.PlaneGeometry(0.16, 11.2).rotateX(-Math.PI / 2).translate(-9.5, 0, 0), new THREE.PlaneGeometry(0.16, 11.2).rotateX(-Math.PI / 2).translate(9.5, 0, 0)]
    for (const g of lines) { const o = new THREE.Mesh(g, flat('#fff4dc', 0.55)); o.position.set(0, m.y + 0.03, m.z); scene.add(o) }
  }
  // Đèn gợi ý trên nút chưa xong
  const beamG = new THREE.CylinderGeometry(0.55, 1.1, 6, 20, 1, true).translate(0, 3, 0)
  const hints = [...L.plates.map((p) => ({ x: p.x, y: p.y, z: p.z, f: p.f })), ...L.mills.filter((m) => !m.pot).map((m) => ({ x: m.x, y: m.y, z: m.z, f: m.f })), ...L.levers.map((m) => ({ x: m.x, y: m.y, z: m.z, f: m.f }))].map((q) => { const m = new THREE.Mesh(beamG, flat('#ffe27a', 0.3)); m.position.set(q.x, q.y, q.z); m.visible = false; scene.add(m); return { m, q } })
  let t = 0

  return {
    render(s: DuoGame, dt: number, colors: string[]) {
      t += dt
      roller.visible = s.chase !== null
      if (s.chase !== null) {
        const y = L.chases.find((c) => s.chase! <= c.z0 + 10.1 && s.chase! >= c.z1 - 0.1)?.y ?? 0
        roller.position.set(0, y + 1.05, s.chase + 0.9)
        roller.children.forEach((m, i) => { m.rotation.x = -s.time * 3.3; m.position.y = Math.abs(Math.sin(s.time * 6 + i)) * 0.18 })
        if (Math.random() < 0.7) fx.emit({ x: (Math.random() - 0.5) * 14, y: y + 0.2, z: s.chase, n: 1, spread: 1.5, vy: 1.5, color: '#e8dcc8', size: 0.5, grow: 1.4, life: 0.6 })
      }
      if (boss && s.boss) {
        if (hp >= 0 && s.boss.hp < hp) hurt = 1
        hp = s.boss.hp
        hurt = Math.max(0, hurt - dt * 1.4); dead = damp(dead, s.boss.hp <= 0 ? 1 : 0, 2.5, dt)
        boss.scale.set(1 + hurt * 0.25, 1 - hurt * 0.3 + Math.sin(t * 2.4) * 0.025, 1 + hurt * 0.25)
        boss.rotation.set(dead * -1.3, Math.sin(t * 0.9) * 0.18 + hurt * Math.sin(t * 30) * 0.2, 0)
        boss.position.y = B!.y - dead * 2.2; boss.visible = dead < 0.95
        const warn = s.boss.st > 0
        ring.visible = fill.visible = foot.visible = warn
        if (warn) {
          ring.position.set(s.boss.sx, B!.y + 0.08, s.boss.sz); fill.position.set(s.boss.sx, B!.y + 0.06, s.boss.sz)
          fill.scale.setScalar(Math.max(0.05, 1 - s.boss.st / 1.6))
          foot.position.set(s.boss.sx, B!.y + 0.7 + s.boss.st * s.boss.st * 4.5, s.boss.sz)
        }
      }
      pads.forEach((o) => { (o.material as THREE.MeshBasicMaterial).color.set(colors[o.userData.role] ?? '#fff'); o.rotation.y = Math.PI / 4 + t * 0.4 })
      const g = s.mini, kind = g ? L.minis[g.i].kind : null
      coin.visible = kind === 'stars'; hill.visible = kind === 'hill'; bomb.visible = kind === 'tag'
      if (g) {
        const y = L.minis[g.i].y
        coin.position.set(g.x, y + 0.8 + Math.sin(t * 5) * 0.15, g.z); coin.rotation.y = t * 4
        hill.position.set(g.x, y + 0.07, g.z)
        const it = s.heroes.find((h) => h.role === g.it)
        if (it) bomb.position.set(it.x, it.y + 2.9, it.z)
        if (kind === 'tag') bomb.scale.setScalar(1 + Math.sin(t * (g.t < 5 ? 22 : 8)) * 0.12)
      }
      // Gợi ý: cột sáng trên những nút của chặng đang đứng
      const back = Math.max(...s.heroes.map((h) => h.z))
      for (const { m, q } of hints) { m.visible = !!s.hint && !s.flags.includes(q.f) && q.z < back + 3 && q.z > back - 24; if (m.visible) (m.material as THREE.MeshBasicMaterial).opacity = 0.2 + Math.sin(t * 4) * 0.1 }
    },
  }
}
