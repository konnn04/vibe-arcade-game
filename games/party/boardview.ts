/** Bàn hội: ô, đường đi, lá cờ, rồng và các quân đang nhảy từ ô này sang ô kia. */
import * as THREE from 'three'
import { boardById, type Tile } from './boards'
import type { BoardState } from './board'
import { model, solid, sprite } from './props'
import { scenery, type Scene } from './scenery'

const { PI, sin, max } = Math
export const TILE: Record<Tile, [string, string]> = { start: ['#fff4dc', '🏯'], plus: ['#3a9ae8', '+'], minus: ['#e8504a', '−'], shop: ['#f0a020', '🛒'], event: ['#8a5ad8', '?'], duel: ['#2a2a3a', '⚔'], item: ['#3ab06a', '🎁'] }
export interface BoardView { g: THREE.Group; scene: Scene; /** tâm và bề ngang bàn, để ống kính lấy trọn cả bàn lẫn bảng điểm */ cx: number; span: number; pos(at: number): THREE.Vector3; update(s: BoardState, t: number): void }
export function makeBoard(id: string): BoardView {
  const B = boardById(id), g = new THREE.Group(), scene = scenery(id === 'song' ? 'river' : id === 'nui' ? 'hill' : 'field'); g.add(scene.g)
  // Sân đình và cây quanh giữa bàn
  const pos = (i: number) => new THREE.Vector3(B.nodes[i].x, 0.12, B.nodes[i].z)
  const bridges: { o: THREE.Object3D; tide: number }[] = []
  B.nodes.forEach((n, i) => {
    for (const j of n.next) {
      const a = pos(i), b = pos(j), len = a.distanceTo(b), m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, len), new THREE.MeshStandardMaterial({ color: n.toll || B.nodes[j].toll ? '#8ab4d8' : '#e8cc8a', roughness: 0.9 }))
      m.position.copy(a).lerp(b, 0.5); m.position.y = 0.02; m.lookAt(b.x, 0.02, b.z); m.receiveShadow = true; g.add(m)
      const tide = n.tide ?? B.nodes[j].tide; if (tide !== undefined) bridges.push({ o: m, tide })
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.34, 3).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: '#8a5a2a' })); arrow.position.copy(a).lerp(b, 0.5); arrow.position.y = 0.12; arrow.lookAt(b.x, 0.12, b.z); g.add(arrow)
    }
    const [c, e] = TILE[n.k], disc = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.74, 0.22, 24), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 })); disc.position.copy(pos(i)); disc.position.y = 0.1; disc.receiveShadow = disc.castShadow = true; g.add(disc)
    const s = sprite(e, 0.85); s.position.copy(pos(i)); s.position.y = 0.45; g.add(s)
    if (n.tide !== undefined) bridges.push({ o: disc, tide: n.tide }, { o: s, tide: n.tide })
  })
  const xs = B.nodes.map((n) => n.x), lo = Math.min(...xs), hi = Math.max(...xs)
  const flag = new THREE.Group(), pole = model('neu', '#ffffff', 0.55), banner = sprite('🚩', 1.8); banner.position.y = 4.6; flag.add(pole, banner); g.add(flag)
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.15, 32).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23f', toneMapped: false })); g.add(halo)
  if (id === 'lang') { const d = model('dinh', '#ffffff', 0.55); d.position.set(0, 0, -2.6); g.add(d); for (const x of [-5.5, 5.5]) { const tr = model('tree', '#ffffff', 0.5); tr.position.set(x, 0, 0.5); g.add(tr) } }
  if (id === 'nui') {
    for (const [x, z, s] of [[-5.6, -1.6, 1.3], [0, -1.2, 1.7], [5.6, -1.8, 1.2]]) { const m = solid('peak', (b) => { b.cone(1.5, 1.3, '#7a9a5a', [0, 0.65, 0], undefined, 9); b.cone(0.5, 0.44, '#e8e0d0', [0, 1.1, 0], undefined, 9) }); m.position.set(x, 0, z); m.scale.setScalar(s); g.add(m) }
  }
  const dragon = sprite('🐲', 3); dragon.position.y = 3.6; g.add(dragon)
  const fire = [-8, 0, 8].map((x) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 15).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ff5a1a', transparent: true, opacity: 0, depthWrite: false })); m.position.set(x, 0.3, 0); g.add(m); return m })
  const traps: THREE.Object3D[] = []
  return {
    g, scene, pos, cx: (lo + hi) / 2, span: hi - lo,
    update(s, t) {
      flag.position.copy(pos(s.flag)); flag.position.x += 0.5; flag.position.z -= 0.3; banner.position.y = 4.4 + sin(t * 3) * 0.2; halo.position.copy(pos(s.flag)); halo.position.y = 0.26; halo.scale.setScalar(1 + sin(t * 4) * 0.08)
      for (const b of bridges) b.o.visible = b.tide === s.tide
      dragon.visible = id === 'nui'; dragon.position.x = s.dragon < 0 ? 0 : (s.dragon - 1) * 8; dragon.position.y = 3.4 + sin(t * 2) * 0.3; dragon.position.z = -2; dragon.scale.setScalar(s.dragon < 0 ? 1.8 : 3)
      fire.forEach((m, i) => (m.material.opacity = s.dragon === i ? (s.sub === 'land' || s.sub === 'duel' ? 0.55 : 0.12 + max(0, sin(t * 5)) * 0.12) : 0))
      while (traps.length < s.traps.length) { const m = sprite('🪤', 0.8); g.add(m); traps.push(m) }
      traps.forEach((m, i) => { m.visible = i < s.traps.length; if (m.visible) { m.position.copy(pos(s.traps[i][0])); m.position.y = 0.6; m.position.z += 0.4 } })

    },
  }
}
