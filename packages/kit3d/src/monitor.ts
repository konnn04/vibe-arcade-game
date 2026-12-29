import * as THREE from 'three'
import { Builder, mesh } from './build'

const W = 256, H = 176
let shell: THREE.BufferGeometry | null = null, stand: THREE.BufferGeometry | null = null, paint: THREE.Material | null = null
/** Một nhịp tim: gợn nhỏ, gai nhọn, gợn sau. p là phần của nhịp, 0 tới 1. */
const wave = (p: number) => 0.13 * Math.exp(-(((p - 0.2) / 0.035) ** 2)) - 0.16 * Math.exp(-(((p - 0.33) / 0.014) ** 2)) + Math.exp(-(((p - 0.37) / 0.018) ** 2)) - 0.3 * Math.exp(-(((p - 0.415) / 0.017) ** 2)) + 0.24 * Math.exp(-(((p - 0.63) / 0.055) ** 2))

/** Máy đo nhịp tim để bàn: số tim còn lại, đường điện tim đập nhanh dần khi sắp hết, chết thì thành vạch thẳng. */
export class Monitor {
  root = new THREE.Group()
  private head = new THREE.Group()
  private g: CanvasRenderingContext2D
  private tex: THREE.CanvasTexture
  private screen: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  private trace = new Float32Array(116).fill(0)
  private at = 0; private beat = Math.random(); private wait = 0; private hp = -1; private hurt = 0; private first = true
  constructor(private color: string) {
    shell ??= new Builder().bevel(0.46, 0.35, 0.13, 0.035, '#e9e4d6', [0, 0, 0]).bevel(0.42, 0.3, 0.03, 0.012, '#2a2f3a', [0, 0.005, 0.062]).torus(0.07, 0.013, '#c9c2b0', [0, 0.19, -0.01]).cyl(0.018, 0.018, 0.02, '#ff5a4a', [0.19, -0.155, 0.068], [Math.PI / 2, 0, 0]).build()
    stand ??= new Builder().cyl(0.12, 0.14, 0.025, '#3a4050', [0, 0.013, 0], undefined, 24).cyl(0.03, 0.04, 0.09, '#3a4050', [0, 0.06, 0]).build()
    paint ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 })
    const c = document.createElement('canvas'); c.width = W; c.height = H; this.g = c.getContext('2d')!
    this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(0.385, 0.265), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false })); this.screen.position.set(0, 0.005, 0.0785)
    const tag = mesh(new Builder().box(0.36, 0.014, 0.012, color, [0, -0.157, 0.066]).build(), paint)
    this.head.position.y = 0.26; this.head.add(mesh(shell, paint), tag, this.screen); this.root.add(mesh(stand, paint), this.head)
  }
  /** Đầu máy xoay theo máy quay nên góc nào cũng đọc được. */
  update(dt: number, cam: THREE.Vector3, hp: number, max: number, alive = hp > 0) {
    const dx = cam.x - this.root.position.x, dz = cam.z - this.root.position.z, want = Math.atan2(dx, dz)
    let d = want - this.head.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d))
    this.head.rotation.y += Math.abs(d) > 0.5 || this.first ? d : d * (1 - Math.exp(-8 * dt)); this.first = false
    this.head.rotation.order = 'YXZ'; this.head.rotation.x = -Math.min(0.75, Math.atan2(Math.max(0, cam.y - this.root.position.y - 0.26), Math.hypot(dx, dz)) * 0.8)
    if (this.hp >= 0 && hp < this.hp) this.hurt = 1
    this.hp = hp; this.hurt = Math.max(0, this.hurt - dt * 0.9)
    const bpm = alive ? 68 + 82 * (1 - (hp - 1) / Math.max(1, max - 1)) ** 1.4 + this.hurt * 30 : 0
    // Vệt quét chạy đều, nhịp nhanh thì gai dày hơn
    const N = this.trace.length, n = Math.min(N, dt * 46); let left = n + (this.at % 1); this.at = Math.floor(this.at)
    while (left >= 1) { left--; this.beat += bpm / 60 / 46; this.at = (this.at + 1) % N; this.trace[this.at] = alive ? wave(this.beat % 1) : 0 }
    this.at += left
    if ((this.wait -= dt) > 0) return
    this.wait = 1 / 18; this.draw(hp, max, alive, bpm)
  }
  private draw(hp: number, max: number, alive: boolean, bpm: number) {
    const g = this.g, tone = !alive ? '#ff4b3e' : hp <= 1 ? '#ff6a4e' : hp < max * 0.6 ? '#ffc93c' : '#4dff9a', N = this.trace.length, step = W / N, mid = 112
    g.fillStyle = this.hurt > 0.55 ? '#4a1014' : '#07161a'; g.fillRect(0, 0, W, H)
    g.strokeStyle = 'rgba(120,220,210,.13)'; g.lineWidth = 1; g.beginPath(); for (let x = 16; x < W; x += 28) { g.moveTo(x, 68); g.lineTo(x, H) } for (let y = 76; y < H; y += 25) { g.moveTo(0, y); g.lineTo(W, y) } g.stroke()
    // Tim: đập phồng theo gai
    const pop = alive ? Math.max(0, 1 - (((this.beat % 1) + 0.63) % 1) * 5) : 0, room = W - 16, w = Math.min(62, room / max), s = Math.min(27, w * 0.43)
    for (let i = 0; i < max; i++) {
      const on = i < hp, k = s * (1 + (on ? pop * 0.14 : 0)), x = W / 2 + w * (i + 0.5 - max / 2), y = 36
      g.beginPath(); g.moveTo(x, y + k * 0.95); g.bezierCurveTo(x - k * 1.5, y - k * 0.1, x - k * 0.85, y - k * 1.15, x, y - k * 0.4); g.bezierCurveTo(x + k * 0.85, y - k * 1.15, x + k * 1.5, y - k * 0.1, x, y + k * 0.95)
      if (on) { g.fillStyle = '#ff4b5c'; g.fill() } g.lineWidth = 2.5; g.strokeStyle = on ? '#ffc2c8' : 'rgba(255,255,255,.28)'; g.stroke()
    }
    g.fillStyle = tone; g.font = '800 26px "Baloo 2",sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(alive ? String(Math.round(bpm)) : '0', W - 8, H - 15)
    g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = tone; const now = Math.floor(this.at)
    g.beginPath(); let pen = false
    for (let i = 0; i < N; i++) { const gap = (i - now + N) % N; if (gap > 0 && gap < 9) { pen = false; continue } const y = mid + 12 - this.trace[i] * 56; if (pen) g.lineTo(i * step, y); else g.moveTo(i * step, y); pen = true } g.stroke()
    g.fillStyle = '#fff'; g.beginPath(); g.arc(now * step, mid + 12 - this.trace[now] * 56, 4.5, 0, 7); g.fill()
    this.tex.needsUpdate = true
  }
  dispose() { this.tex.dispose(); this.screen.geometry.dispose(); this.screen.material.dispose() }
}
