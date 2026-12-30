// Chụp mọi cặp con thú và màu thành một tấm ảnh để trang chọn nhân vật dùng, không phải mở 3D trên điện thoại.
import * as THREE from 'three'
import { Hero } from '../../packages/kit3d/src/index'
import { COLORS, PETS } from '../../web/src/colors'
const W = 150, H = 190, r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(W * 8, H * PETS.length); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; r.setScissorTest(true); document.body.style.background = 'transparent'; document.body.append(r.domElement)
const s = new THREE.Scene(); s.add(new THREE.HemisphereLight('#fff', '#c0a890', 2)); const d = new THREE.DirectionalLight('#fff0d8', 2.6); d.position.set(-3, 5, 6); s.add(d); const c = new THREE.PerspectiveCamera(20, W / H, 0.1, 50); c.position.set(0, 1.5, 6.4); c.lookAt(0, 1.08, 0)
for (let p = 0; p < PETS.length; p++) COLORS.forEach((k, i) => { const h = new Hero(p, k); h.root.rotation.y = 0.32; s.add(h.root); for (let n = 0; n < 60; n++) h.set({ b: [0, 0, 0, 0], h: [0, -0.1, 0.05], l: [0.05, 0.5, -0.4], r: [0.1, 0.5, -0.4] }, 1 / 60); (h as any).eyes.scale.y = 1; r.setViewport(i * W, (PETS.length - 1 - p) * H, W, H); r.setScissor(i * W, (PETS.length - 1 - p) * H, W, H); r.render(s, c); s.remove(h.root) })
;(window as any).done = 1
