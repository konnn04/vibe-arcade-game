import { tr } from '@arcade/sdk'
import { Builder, canvasTex, mesh, paint, scatter, sky, type Stage } from '@arcade/kit3d'
import * as THREE from 'three'

const { sin, cos, PI } = Math
const rnd = (k: number) => { const x = sin(k * 127.1) * 43758.5453; return x - Math.floor(x) }

/** Sân đình làng cổ: đình ngói phía sau, cây đa, luỹ tre, nhà tranh, đống lửa giữa sân. Đổi được ngày, chạng vạng và đêm trăng. */
export function village(stage: Stage, R: number) {
  const { scene } = stage, m = paint(), glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  stage.ambient('#8fc4ee', '#e8d8b8', '#f0c080', '#5a4030', 0.45)
  const skies = [sky('#5aa5e8', '#a8d8f4', '#f6e7c0'), sky('#3a2a68', '#c8607a', '#ffb060'), sky('#05071c', '#101a44', '#24305c', true)]
  skies.forEach((s, i) => { const k = s.material as THREE.MeshBasicMaterial; k.transparent = true; k.opacity = i ? 0 : 1; s.renderOrder = -10 + i; scene.add(s) })
  scene.fog = new THREE.Fog('#f0dcb0', 24, 60)
  const hemi = new THREE.HemisphereLight('#dff0ff', '#8a6a48', 1.5), sun = new THREE.DirectionalLight('#fff0d0', 2.2)
  sun.position.set(-6, 11, 6); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); const c = sun.shadow.camera; c.left = c.bottom = -10; c.right = c.top = 10; sun.shadow.normalBias = 0.03; scene.add(hemi, sun)
  const fireL = new THREE.PointLight('#ff8a30', 6, 14, 1.4); fireL.position.set(0, 0.9, 0); scene.add(fireL)

  const soil = canvasTex(512, 512, (g) => { g.fillStyle = '#b08a5c'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 2600; i++) { g.fillStyle = ['#a27c50', '#bd9a6c', '#977248', '#c6a678'][i % 4]; g.beginPath(); g.arc(rnd(i) * 512, rnd(i + 9) * 512, 1 + rnd(i + 3) * 4, 0, 7); g.fill() } }, true); soil.repeat.set(10, 10)
  const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: soil, roughness: 0.95 })); ground.receiveShadow = true; scene.add(ground)
  // Sân lát gạch Bát Tràng
  const brick = canvasTex(512, 512, (g) => { g.fillStyle = '#7d4a3a'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) { g.fillStyle = ['#b86a4c', '#a85c42', '#c07452'][(x * 5 + y * 3) % 3]; g.fillRect(x * 64 - (y % 2) * 32 + 3, y * 64 + 3, 58, 58) } }, true); brick.repeat.set(3, 3)
  const yard = new THREE.Mesh(new THREE.CircleGeometry(R + 1.2, 48).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: brick, roughness: 0.85 })); yard.position.y = 0.012; yard.scale.set(1.22, 1, 0.95); yard.receiveShadow = true; scene.add(yard)

  // Đình làng: nền đá, cột gỗ lim, mái ngói hai tầng đầu đao cong
  const d = new Builder(), Z = -R - 4.2
  d.box(9.6, 0.42, 3.6, '#9a948a', [0, 0.21, Z]).box(5, 0.2, 0.9, '#8a847a', [0, 0.1, Z + 2.1])
  for (const x of [-4.2, -2.1, 0, 2.1, 4.2]) d.cyl(0.17, 0.2, 2.1, '#7a3226', [x, 1.45, Z + 1.35]).cyl(0.26, 0.26, 0.16, '#8a847a', [x, 0.48, Z + 1.35])
  d.box(8.8, 2.1, 0.2, '#5a3a2c', [0, 1.45, Z - 0.9])
  for (let i = 0; i < 9; i++) d.box(0.06, 1.9, 0.05, '#8a5a3c', [-3.6 + i * 0.9, 1.4, Z - 0.78])
  const roof = (w: number, y: number, depth: number) => {
    for (const s of [1, -1]) { d.box(w, 0.14, depth, '#8e3b2c', [0, y, Z + s * depth * 0.42], [s * 0.5, 0, 0]); for (let i = 0; i < 24; i++) d.box(0.09, 0.07, depth, '#a84a34', [-w / 2 + 0.2 + i * ((w - 0.4) / 23), y + 0.09, Z + s * depth * 0.42], [s * 0.5, 0, 0]) }
    d.box(w + 0.1, 0.22, 0.24, '#c8a060', [0, y + depth * 0.22, Z])
    for (const s of [1, -1]) for (const q of [1, -1]) d.add(new THREE.TorusGeometry(0.42, 0.07, 6, 10, PI * 0.55), '#c8a060', { at: [s * (w / 2 - 0.1), y - depth * 0.2 + 0.4, Z + q * depth * 0.82], rot: [0, s > 0 ? 0 : PI, -PI / 2] })
  }
  roof(10.4, 2.95, 2.5); roof(6.4, 4.05, 1.7)
  scene.add(mesh(d.build(), m))
  const sign = canvasTex(512, 128, (g) => { g.fillStyle = '#6a1a14'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#e8b84a'; g.lineWidth = 10; g.strokeRect(8, 8, 496, 112); g.fillStyle = '#ffd66b'; g.font = "800 66px 'Baloo 2', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(tr('ĐÌNH LÀNG'), 256, 68, 470) })
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.7), new THREE.MeshStandardMaterial({ map: sign, emissive: '#ffffff', emissiveMap: sign, emissiveIntensity: 0.35 })); sm.position.set(0, 2.45, Z + 1.55); scene.add(sm)

  // Cây đa rễ buông bên trái, giếng đá bên phải
  const tree = new Builder(), tx = -R * 1.25 - 3.4, tz = -R * 0.6 - 1
  for (let i = 0; i < 9; i++) tree.cyl(0.13 + rnd(i) * 0.14, 0.24 + rnd(i + 1) * 0.2, 3.4, '#6a4a34', [tx + (rnd(i + 2) - 0.5) * 1.1, 1.7, tz + (rnd(i + 3) - 0.5) * 0.9], [(rnd(i + 4) - 0.5) * 0.3, 0, (rnd(i + 5) - 0.5) * 0.3])
  for (let i = 0; i < 26; i++) tree.ball(0.55 + rnd(i + 7) * 0.6, ['#2f6a3a', '#3a7c42', '#27582f'][i % 3], [tx + (rnd(i + 8) - 0.5) * 3.8, 3.4 + rnd(i + 9) * 1.5, tz + (rnd(i + 10) - 0.5) * 2.4], undefined, 10)
  for (let i = 0; i < 14; i++) tree.cyl(0.015, 0.02, 1.2 + rnd(i) * 1.3, '#8a6a48', [tx + (rnd(i + 21) - 0.5) * 3, 2.4, tz + (rnd(i + 22) - 0.5) * 1.8])
  const wx = R * 1.25 + 2.6, wz = -R * 0.7
  tree.cyl(0.7, 0.75, 0.62, '#8f8a80', [wx, 0.31, wz]).cyl(0.55, 0.55, 0.64, '#22384a', [wx, 0.34, wz]).torus(0.64, 0.1, '#a8a298', [wx, 0.64, wz], [PI / 2, 0, 0])
  scene.add(mesh(tree.build(), m))
  // Nhà tranh hai bên
  const hut = new Builder(), win = new Builder()
  for (const [x, z, a] of [[-R * 1.25 - 6.2, 1.5, 0.9], [R * 1.25 + 5.6, -2.6, -0.7], [R * 1.25 + 6.4, 2.6, -1.1], [-R * 1.25 - 5, -5.5, 0.5]] as const) {
    hut.box(2.6, 1.3, 1.9, '#c8a878', [x, 0.65, z], [0, a, 0]).add(new THREE.ConeGeometry(2.2, 1.25, 4), '#a8843a', { at: [x, 1.9, z], rot: [0, a + PI / 4, 0], scale: [1, 1, 0.85] })
    for (const s of [-0.7, 0.7]) win.box(0.42, 0.45, 0.06, '#ffd27a', [x + cos(a) * s + sin(a) * 0.96, 0.75, z - sin(a) * s + cos(a) * 0.96], [0, a, 0])
  }
  scene.add(mesh(hut.build(), m))
  const winMat = glow.clone(); winMat.transparent = true; winMat.opacity = 0; scene.add(new THREE.Mesh(win.build(), winMat))
  // Luỹ tre
  const bam = new Builder()
  for (let k = 0; k < 6; k++) { const h = 3 + rnd(k) * 1.6, x = (rnd(k + 2) - 0.5) * 0.9, z = (rnd(k + 4) - 0.5) * 0.7, lean = (rnd(k + 6) - 0.5) * 0.24; bam.cyl(0.035, 0.055, h, '#7aa84a', [x - lean * h * 0.5, h / 2, z], [0, 0, lean], 6); for (let j = 0; j < 7; j++) bam.add(new THREE.ConeGeometry(0.07, 0.6, 4), '#5a9040', { at: [x - lean * h + (rnd(j + k * 9) - 0.5) * 0.7, h - rnd(j + k * 7) * 1.2, z + (rnd(j + k * 5) - 0.5) * 0.6], rot: [rnd(j) * 2, rnd(j + 1) * 6, 1.9], scale: [1, 1, 0.3] }) }
  const clumps = Array.from({ length: 34 }, (_, i) => { const a = PI * 0.62 + (i / 33) * PI * 1.76, r = R + 8.5 + rnd(i) * 2.5; return { x: sin(a) * r * 1.2, y: 0, z: cos(a) * r, s: 0.8 + rnd(i + 3) * 0.5, r: rnd(i + 5) * 6 } })
  scene.add(scatter(bam.build(), m, clumps, false))
  // Đống rơm, lồng đèn
  const straw = new Builder().ball(0.8, '#d8b458', [0, 0.45, 0], [1, 1.05, 1], 12).cone(0.66, 0.8, '#c8a048', [0, 1.3, 0]).cyl(0.04, 0.04, 0.5, '#6a4a34', [0, 1.85, 0]).build()
  scene.add(scatter(straw, m, [{ x: -R * 1.25 - 2.6, y: 0, z: -R - 1.6 }, { x: R * 1.25 + 3, y: 0, z: -R - 2, s: 1.15 }]))
  const post = new Builder().cyl(0.05, 0.07, 2.2, '#5a3a28', [0, 1.1, 0]).box(0.5, 0.06, 0.06, '#5a3a28', [0.2, 2.2, 0]).build(), lamp = new Builder().ball(0.2, '#ff5a3a', [0.42, 1.9, 0], [1, 1.2, 1], 10).cyl(0.09, 0.09, 0.06, '#ffd66b', [0.42, 2.13, 0]).cyl(0.09, 0.09, 0.06, '#ffd66b', [0.42, 1.67, 0]).build()
  const posts = [[-1, -0.75], [1, -0.75], [-1, 0.45], [1, 0.45]].map(([a, b]) => ({ x: a * (R * 1.22 + 1.5) - 0.42, y: 0, z: b * (R + 0.6) }))
  scene.add(scatter(post, m, posts), scatter(lamp, glow, posts, false))
  // Củi và lửa
  const logs = new Builder()
  for (let i = 0; i < 6; i++) logs.cyl(0.08, 0.1, 0.9, '#5a3a24', [sin(i) * 0.14, 0.14, cos(i) * 0.14], [PI / 2 - 0.35, i * 1.05, 0], 7)
  for (let i = 0; i < 11; i++) logs.ball(0.13, '#8a847a', [sin(i * 0.571) * 0.55, 0.06, cos(i * 0.571) * 0.55], [1, 0.7, 1], 8)
  scene.add(mesh(logs.build(), m))
  // Trăng
  const moon = new THREE.Mesh(new THREE.CircleGeometry(0.85, 36), new THREE.MeshBasicMaterial({ color: '#fff6d8', fog: false, transparent: true, toneMapped: false })); moon.position.set(R * 1.1 + 2.6, 3.8, -R - 6); scene.add(moon)
  // Đom đóm
  const fly = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 5, 4), new THREE.MeshBasicMaterial({ color: '#d8ff7a', toneMapped: false }), 40); fly.frustumCulled = false; scene.add(fly)
  // Sói đi qua khoảng trống phía trước vòng ghế. Không đi tới ghế của người được chọn.
  const wolf = new THREE.Group(), coat = '#485574', silver = '#a7bedd', dark = '#23283e', cream = '#d6deea'
  const fur = paint({ roughness: 0.93, emissive: '#101429' })
  const body = new Builder()
    .ball(0.37, coat, [0, 0.78, 0], [2.05, 0.9, 0.81], 12)
    .ball(0.32, dark, [-0.05, 0.9, 0], [2.13, 0.72, 0.84], 12)
    .ball(0.41, coat, [0.42, 0.92, 0], [0.94, 1.16, 0.9], 10)
    .ball(0.29, silver, [0.59, 0.87, 0], [0.8, 1.25, 1], 10)
  const face = new Builder()
    .ball(0.355, coat, [0, 0, 0], [1.1, 1, 1.02], 12)
    .ball(0.2, cream, [0.28, -0.106, 0], [1.38, 0.7, 0.92], 10)
    .ball(0.11, dark, [0.49, -0.045, 0], [0.84, 0.82, 1.15], 9)
  const eyes = new Builder()
  for (const side of [-1, 1]) {
    face.cone(0.163, 0.43, dark, [-0.09, 0.34, side * 0.206], [side * 0.27, 0, 0.21], 5)
      .cone(0.095, 0.25, '#a486a6', [-0.023, 0.348, side * 0.22], [side * 0.27, 0, 0.23], 5)
      .cone(0.19, 0.43, silver, [-0.04, -0.097, side * 0.25], [side * 0.28, 0, 2.2], 6)
      .ball(0.108, dark, [0.24, 0.058, side * 0.217], [1, 0.72, 1], 8)
      .box(0.16, 0.05, 0.085, silver, [0.24, 0.145, side * 0.21], [0, 0, -0.34])
    eyes.ball(0.058, '#ffbd35', [0.292, 0.052, side * 0.265], [1, 0.71, 1], 8)
    for (let j = 0; j < 3; j++) body.cone(0.185, 0.54, j === 0 ? dark : coat, [0.23, 1.22 - 0.165 * j, side * 0.19], [side * 0.18, 0, 1.25 + j * 0.42], 6)
  }
  const head = mesh(face.build(), fur), trunk = mesh(body.build(), fur)
  head.add(new THREE.Mesh(eyes.build(), glow)); head.position.set(0.71, 1.22, 0)
  const tail = mesh(new Builder().cyl(0.1, 0.187, 0.57, coat, [-0.26, 0, 0], [0, 0, -PI / 2], 8)
    .cone(0.19, 0.41, silver, [-0.73, 0.04, 0], [0, 0, 1.36], 8).build(), fur)
  tail.position.set(-0.54, 0.84, 0)
  trunk.add(head, tail); wolf.add(trunk); scene.add(wolf)
  const legs = [-1, 1].flatMap(side => [-1, 1].map(end => {
    const leg = mesh(new Builder()
      .ball(0.155, coat, [0, -0.135, 0], [1.03, 1.62, 0.82], 9)
      .cyl(0.089, 0.061, 0.392, dark, [-0.025, -0.453, 0], [0, 0, end * 0.18], 8)
      .ball(0.104, silver, [0.014, -0.651, 0], [1.25, 0.72, 0.89], 8).build(), fur)
    leg.position.set(end * 0.434, 0.724, side * 0.182); wolf.add(leg)
    return { leg, phase: side * end }
  }))
  let patrol = 0

  const fogs = ['#f0dcb0', '#c87a72', '#101838'].map((c) => new THREE.Color(c)), sunC = ['#fff0d0', '#ff9a60', '#8aa8ff'].map((c) => new THREE.Color(c)), hemiC = ['#dff0ff', '#ffc0a0', '#3a50b0'].map((c) => new THREE.Color(c))
  const o = new THREE.Object3D()
  let cur = 0.5
  return {
    fireL,
    /** want: 0 ban ngày, 1 chạng vạng, 2 đêm. */
    update(want: number, time: number, dt: number) {
      cur += (want - cur) * Math.min(1, dt * 1.2)
      const dusk = Math.min(1, cur), night = Math.max(0, cur - 1)
      ;(skies[1].material as THREE.MeshBasicMaterial).opacity = dusk; (skies[2].material as THREE.MeshBasicMaterial).opacity = night
      const i = night > 0 ? 1 : 0, k = night > 0 ? night : dusk
      ;(scene.fog as THREE.Fog).color.lerpColors(fogs[i], fogs[i + 1], k); sun.color.lerpColors(sunC[i], sunC[i + 1], k); hemi.color.lerpColors(hemiC[i], hemiC[i + 1], k)
      sun.intensity = 2.3 - dusk * 0.8 - night * 0.85; hemi.intensity = 1.5 - dusk * 0.4 - night * 0.55; scene.environmentIntensity = 0.45 - dusk * 0.1 - night * 0.3; fireL.intensity = (5 + dusk * 8 + night * 8) * (1 + sin(time * 13) * 0.08 + sin(time * 7.3) * 0.07)
      stage.renderer.toneMappingExposure = 1.05 - night * 0.05
      moon.visible = cur > 1.1; (moon.material as THREE.MeshBasicMaterial).opacity = night
      winMat.opacity = dusk; fly.visible = cur > 0.9
      if (fly.visible) { for (let j = 0; j < 40; j++) { o.position.set((rnd(j) - 0.5) * 18 + sin(time * 0.4 + j) * 0.6, 0.4 + rnd(j + 5) * 1.8 + sin(time * 0.9 + j * 2) * 0.25, -R - 2 + (rnd(j + 9) - 0.3) * 9 + cos(time * 0.3 + j) * 0.5); o.scale.setScalar(night * (0.6 + 0.4 * sin(time * 3 + j))); o.updateMatrix(); fly.setMatrixAt(j, o.matrix) } fly.instanceMatrix.needsUpdate = true }
      wolf.visible = night > 0.7
      if (wolf.visible) {
        patrol += dt
        const width = R * 2.8 + 10, speed = 1.42
        const p = (0.36 + patrol * speed / width) % 2, dir = p < 1 ? 1 : -1, q = p < 1 ? p : 2 - p
        const stride = patrol * 5.35
        wolf.position.set((q - 0.5) * width, 0, R * (0.55 + 0.55 * Math.min(1, Math.abs(q - 0.5) * 7)))
        wolf.rotation.y = (dir > 0 ? 0 : PI) - dir * 0.15
        for (const { leg, phase } of legs) {
          leg.rotation.z = phase * 0.39 * sin(stride)
          leg.position.y = 0.724 * cos(leg.rotation.z) + 0.115 * Math.max(0, phase * cos(stride))
        }
        trunk.position.y = 0.028 * cos(stride * 2)
        head.rotation.y = -dir * (0.43 + 0.33 * sin(patrol * 1.65))
        head.rotation.z = -0.11 + 0.058 * sin(stride * 2)
        tail.rotation.z = 0.38 + 0.13 * sin(stride)
        tail.rotation.y = 0.3 * sin(stride * 0.53)
      } else patrol = 0
    },
  }
}
