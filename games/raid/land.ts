import { rng } from '@arcade/sdk'
import { Builder, canvasTex, mesh, paint, scatter, sky } from '@arcade/kit3d'
import * as THREE from 'three'
import { geo } from './models'
import { at, H, solid, T, type Theme, type World } from './world'

interface Look { sky: [string, string, string]; stars?: boolean; sun: string; k: number; hs: string; hg: string; fog: string; near: number; far: number; env: [string, string, string, string]; dirt: string; rock: string; brick: string; cap: string; back: [string, string]; acid: string; dust: string }
export const LOOK: Record<Theme, Look> = {
  field: { sky: ['#3f9ce0', '#aee2f4', '#ffe8b8'], sun: '#fff0cc', k: 2.8, hs: '#e4f4ff', hg: '#a08a5a', fog: '#c4e6ee', near: 34, far: 110, env: ['#3f9ce0', '#b8e6f6', '#fff2d0', '#7a9a5a'], dirt: '#b8804c', rock: '#a89c98', brick: '#d0684a', cap: '#74c04a', back: ['#6fae58', '#4f8e52'], acid: '#7ae03a', dust: '#d8b890' },
  sand: { sky: ['#e07a3a', '#ffc070', '#fff0c0'], sun: '#ffe0a8', k: 2.9, hs: '#ffe8c0', hg: '#b06a3a', fog: '#ffd090', near: 34, far: 110, env: ['#e08a4a', '#ffd090', '#fff4d0', '#b0703a'], dirt: '#d08a4a', rock: '#c0705a', brick: '#e0a05a', cap: '#f0c878', back: ['#c8683c', '#a84f38'], acid: '#ff9a2a', dust: '#ecc890' },
  snow: { sky: ['#2a4a8a', '#7ab4e0', '#e8f4fa'], sun: '#f0f4ff', k: 2.5, hs: '#d8ecff', hg: '#6a84b0', fog: '#b4d4ea', near: 32, far: 105, env: ['#3a5a9a', '#a0cce8', '#f4faff', '#8aa4c8'], dirt: '#8a86a8', rock: '#9ab4d4', brick: '#8a7ab0', cap: '#f6fbff', back: ['#8ab4d8', '#6a94c0'], acid: '#4ae0e8', dust: '#e8f2fa' },
  town: { sky: ['#1c1c4a', '#6a3a7a', '#ff9a6a'], stars: true, sun: '#ffc8a0', k: 2.4, hs: '#c0a8e8', hg: '#6a4a5a', fog: '#7a4a78', near: 30, far: 95, env: ['#2a2a5a', '#8a4a8a', '#ffb088', '#5a4a6a'], dirt: '#7a6074', rock: '#8a84a4', brick: '#c85a4a', cap: '#a89ab8', back: ['#453a70', '#352c5a'], acid: '#b04af0', dust: '#c0a8b8' },
  swamp: { sky: ['#1e4a5a', '#5a9a8a', '#e0e8a0'], sun: '#f0f0b0', k: 2.3, hs: '#c0e8c8', hg: '#4a6a4a', fog: '#88b498', near: 26, far: 88, env: ['#2a5a6a', '#7ab49a', '#f0f4c0', '#4a6a4a'], dirt: '#7a6a4a', rock: '#7a8a7a', brick: '#8a7a5a', cap: '#5a9a5a', back: ['#3f7462', '#2f5c52'], acid: '#a0e02a', dust: '#b4c09a' },
  forge: { sky: ['#160a14', '#4a1820', '#ff6a2a'], sun: '#ffb080', k: 2.3, hs: '#ff9a80', hg: '#ff6a2a', fog: '#5a2420', near: 28, far: 88, env: ['#2a1018', '#7a2a28', '#ff8a3a', '#ff5a1a'], dirt: '#6a4a50', rock: '#7a6470', brick: '#b0503a', cap: '#8a7078', back: ['#3a2028', '#2c1820'], acid: '#ff6a1a', dust: '#b09088' },
}
const VW = 27

/** Địa hình vẽ bằng khối lặp, chỉ dựng phần quanh máy quay và chỉ dựng lại khi có ô bị phá. */
export class Land {
  g = new THREE.Group(); private im: THREE.InstancedMesh[]; private D = new THREE.Object3D(); private c = new THREE.Color(); private ver = -1; private cx = -999; private seen = ''; private acid: THREE.InstancedMesh; private mv: ((t: number, cx: number) => void)[] = []; private mats: THREE.Material[] = []
  constructor(public w: World) {
    const L = LOOK[w.th], dim = w.dark ? 0.55 : 1, vc = paint({ roughness: 0.82 }), col = (c: string) => '#' + new THREE.Color(c).multiplyScalar(dim).getHexString(); this.mats.push(vc)
    const g = [geo('dirt_0', L.dirt), geo('dirt_1', L.dirt), geo('dirt_2', L.dirt), geo('rock_0', L.rock), geo('rock_1', L.rock), geo('brick', L.brick), geo('steel'), geo('wood'), geo('tnt'), geo('plank'), geo('steel', '#ff8a6a'), geo('cap', L.cap)]
    this.im = g.map((q, i) => { const m = new THREE.InstancedMesh(q, vc, i === 11 || i < 3 ? 1500 : 900); m.count = 0; m.frustumCulled = false; m.castShadow = i > 4 && i < 11; m.receiveShadow = true; this.g.add(m); return m })
    const am = new THREE.MeshStandardMaterial({ color: L.acid, emissive: L.acid, emissiveIntensity: 0.75, roughness: 0.15, transparent: true, opacity: 0.88 }); this.mats.push(am)
    this.acid = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1.9), am, 500); this.acid.frustumCulled = false; this.g.add(this.acid)
    this.g.add(sky(col(L.sky[0]), col(L.sky[1]), col(L.sky[2]), L.stars || w.dark))
    // Vách sau của hang và hậu cảnh ba lớp trôi chậm dần
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(w.W + 80, 15), new THREE.MeshStandardMaterial({ map: canvasTex(512, 256, (x) => { const r = rng(4); x.fillStyle = col(L.dirt); x.fillRect(0, 0, 512, 256); x.fillStyle = 'rgba(20,10,30,.55)'; x.fillRect(0, 0, 512, 256); for (let i = 0; i < 260; i++) { x.fillStyle = r() > 0.5 ? 'rgba(255,240,220,.05)' : 'rgba(10,5,20,.16)'; x.beginPath(); x.ellipse(r() * 512, r() * 256, 10 + r() * 30, 6 + r() * 14, r() * 3, 0, 7); x.fill() } }, true), roughness: 1 })); (wall.material.map as THREE.Texture).repeat.set((w.W + 80) / 20, 1.5); wall.position.set(w.W / 2, 2.2, -1.9); wall.receiveShadow = true; this.g.add(wall)
    const r = rng(w.W * 7 + w.gates.length), far = [new THREE.Group(), new THREE.Group()]
    far.forEach((G, k) => {
      const B = new Builder(), z = -11 - k * 17, c = [col(L.back[0]), col(L.back[1])], n = Math.ceil((w.W * (1 - k * 0.3)) / 6) + 14
      for (let i = 0; i < n; i++) {
        const x = i * 6 - 30 + r() * 4, s = (1.5 + r() * 1.6) * (1 + k * 0.7), y = 5 + k * 2
        if (w.th === 'town' || w.th === 'forge') { const h = 7 + r() * 13 + k * 4; B.box(s * 1.9, h, 3, c[(i + k) % 2], [x, h / 2, z]); if (r() < 0.5) B.cyl(0.5, 0.7, 5, c[(i + k + 1) % 2], [x, h + 2, z], undefined, 10).torus(0.6, 0.12, '#ff9a4a', [x, h + 4.2, z], [Math.PI / 2, 0, 0]); for (let q = 0; q < 6; q++) if (r() < 0.6) B.box(0.5, 0.7, 0.1, w.th === 'town' ? '#ffd48a' : '#ff8a3a', [x + (q % 3 - 1) * s * 0.55, h - 1.4 - Math.floor(q / 3) * 1.8, z + 1.55]) }
        else if (w.th === 'sand') { const h = 6 + r() * 11; B.cyl(s * 1.1, s * 1.5, h, c[i % 2], [x, h / 2 + 2, z], undefined, 8).cyl(s * 1.35, s * 1.15, h * 0.16, c[(i + 1) % 2], [x, h * 0.75 + 2, z], undefined, 8) }
        else if (w.th === 'snow') B.cone(s * 2, s * 5, c[i % 2], [x, y + s, z], [0, r() * 3, 0], 6).cone(s * 0.9, s * 2.2, '#f4faff', [x, y + s * 2.45, z], [0, 0, 0], 6)
        else if (w.th === 'swamp') { const h = 9 + r() * 8; B.cyl(0.25, 0.5, h, c[1], [x, h / 2 + 2, z], [0, 0, (r() - 0.5) * 0.2], 7); for (let q = 0; q < 4; q++) B.ball(s * (0.7 + r() * 0.4), c[q % 2], [x + (r() - 0.5) * s * 1.8, h + 1 + r() * 2, z + r()], [1.3, 0.7, 1], 9); for (let q = 0; q < 3; q++) B.cyl(0.04, 0.02, 3 + r() * 2, c[1], [x + (q - 1) * s * 0.6, h - 1, z + 0.6], undefined, 4) }
        else B.ball(s * 3, c[i % 2], [x, y - 3, z - 2], [1.5, 1, 0.6], 14).cyl(0.18, 0.28, 2.4, col('#7a5236'), [x + 2, y + 1.2, z], undefined, 7).add(new THREE.IcosahedronGeometry(1.3 + r() * 0.6, 1), c[(i + 1) % 2], { at: [x + 2, y + 3.4, z] }).add(new THREE.IcosahedronGeometry(1, 1), c[i % 2], { at: [x + 2.9, y + 2.7, z + 0.3] })
      }
      G.add(mesh(B.build(), vc, false)); this.g.add(G); this.mv.push((_, cx) => (G.position.x = cx * (0.28 + k * 0.24)))
    })
    const cm = new THREE.MeshLambertMaterial({ color: col(w.th === 'forge' ? '#7a3a38' : w.th === 'town' ? '#a87aa8' : '#ffffff'), emissive: col(L.fog), emissiveIntensity: 0.45 }), cg = new Builder().ball(1.6, '#fff', [0, 0, 0], [1.5, 0.7, 0.8], 10).ball(1.1, '#fff', [1.9, -0.2, 0], [1.3, 0.7, 0.8], 10).ball(1, '#fff', [-1.9, -0.2, 0], [1.3, 0.7, 0.8], 10).build(); this.mats.push(cm)
    const cl = scatter(cg, cm, Array.from({ length: 34 }, (_, i) => ({ x: i * 16 - 30 + r() * 8, y: 24 + r() * 15, z: -30 - r() * 14, s: 1 + r() * 1.4 })), false); this.g.add(cl); this.mv.push((t, cx) => (cl.position.x = cx * 0.5 + ((t * 0.5) % 16)))
  }
  /** Đánh dấu ô đã phá từ trạng thái chung. */
  sync(cut: string, ver: number, own: boolean) { if (ver === this.ver) return; this.ver = ver; this.seen = ''; if (own || !cut) return; const b = atob(cut), c = this.w.c; for (let i = 0; i < b.length; i++) { const v = b.charCodeAt(i); if (v) for (let k = 0; k < 8; k++) if (v & (1 << k)) c[i * 8 + k] = 0 } }
  draw(cx: number, t: number) {
    this.mv.forEach((f) => f(t, cx)); this.acid.position.y = Math.sin(t * 1.8) * 0.06 - 0.12
    if (this.seen === 'y' && Math.abs(cx - this.cx) < 3) return
    this.seen = 'y'; this.cx = cx; const n = new Array(12).fill(0), w = this.w, D = this.D, x0 = Math.max(0, Math.floor(cx) - VW), x1 = Math.min(w.W - 1, Math.floor(cx) + VW), put = (k: number, x: number, y: number, s = 1, f = 1) => { const m = this.im[k]; if (n[k] >= m.instanceMatrix.count) return; D.position.set(x + 0.5, y + 0.5, 0); D.scale.set(s * f, s, s); D.updateMatrix(); m.setMatrixAt(n[k], D.matrix); const h = (x * 73 + y * 151) % 11; m.setColorAt(n[k], this.c.setScalar((w.dark ? 0.62 : 1) * (0.9 + h * 0.012) * (k < 5 ? Math.max(0.62, 1 - Math.max(0, 9 - y) * 0.045) : 1))); n[k]++ }
    let a = 0
    for (let x = x0; x <= x1; x++) for (let y = 0; y < H; y++) {
      const q = at(w, x, y); if (!q) continue
      if (q === T.acid) { D.position.set(x + 0.5, y + 0.5 + (at(w, x, y + 1) === T.acid ? 0 : -0.1), 0); D.scale.set(1, 1, 1); D.updateMatrix(); if (a < 500) this.acid.setMatrixAt(a++, D.matrix); continue }
      const h = (x * 31 + y * 17) % 7; put(q === T.dirt ? h % 3 : q === T.rock ? 3 + (h & 1) : q === T.brick ? 5 : q === T.steel || q === T.hover ? 6 : q === T.wood ? 7 : q === T.tnt ? 8 : q === T.plank ? 9 : 10, x, y)
      if ((q === T.dirt || q === T.rock) && !solid(at(w, x, y + 1)) && at(w, x, y + 1) !== T.acid) { let up = 0; while (up < 9 && !solid(at(w, x, y + 1 + up))) up++; if (up > 5 || y >= 10) put(11, x, y) }
    }
    this.im.forEach((m, i) => { m.count = n[i]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true }); this.acid.count = a; this.acid.instanceMatrix.needsUpdate = true
  }
  dispose() { this.g.traverse((o: any) => { if (o.isInstancedMesh) o.dispose(); else o.geometry?.dispose(); o.material?.map?.dispose(); }); this.mats.forEach((m) => m.dispose()) }
}
export const tileColor = (t: number, th: Theme) => { const L = LOOK[th]; return t === T.dirt ? L.dirt : t === T.rock ? L.rock : t === T.brick ? L.brick : t === T.tnt ? '#e8402e' : t === T.wood || t === T.plank ? '#c89256' : '#8a90a4' }
