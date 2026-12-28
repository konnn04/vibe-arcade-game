import { rng } from '@arcade/sdk'
import { Builder, canvasTex, mesh, paint, scatter, sky, tint } from '@arcade/kit3d'
import * as THREE from 'three'
import { parts } from './parts'
import { cuttable } from './cam'
import { seeThrough } from './see'
import type { Level, Solid } from './levels'
import { templeSide } from './temple'

type V3 = [number, number, number]
const X: V3 = [Math.PI / 2, 0, 0], Z: V3 = [0, 0, Math.PI / 2]
export interface Look { top: string; mid: string; low: string; fog: string; hs: string; hg: string; hk: number; sun: string; sk: number; near: number; far: number; music: string }
export const LOOKS: Look[] = [
  { top: '#3a86c8', mid: '#a8dcec', low: '#ffe9b8', fog: '#b4dcdc', hs: '#e4f6ff', hg: '#7a9a5a', hk: 1.7, sun: '#fff0cc', sk: 3, near: 40, far: 120, music: 'garden' },
  { top: '#241c3a', mid: '#5a3a5c', low: '#e0894a', fog: '#4a3048', hs: '#ffe0c8', hg: '#5a4460', hk: 1.5, sun: '#ffd8a8', sk: 2.6, near: 34, far: 95, music: 'works' },
  { top: '#0c1036', mid: '#2c2a6e', low: '#7a4a9a', fog: '#231f56', hs: '#b8b8ff', hg: '#4a3a70', hk: 1.35, sun: '#c8d0ff', sk: 2, near: 28, far: 85, music: 'night' },
  { top: '#3a4a9a', mid: '#e88aa0', low: '#ffe0a0', fog: '#e8a8a8', hs: '#ffe4e8', hg: '#8a7aa8', hk: 1.55, sun: '#ffdca0', sk: 2.8, near: 42, far: 125, music: 'garden' },
  { top: '#0c2230', mid: '#1f5458', low: '#e0a060', fog: '#1c4448', hs: '#d8f0e0', hg: '#6a5a48', hk: 1.5, sun: '#ffe2b0', sk: 2.7, near: 38, far: 115, music: 'works' },
  { top: '#2a6a7a', mid: '#9ad8b8', low: '#f4e8b0', fog: '#a0d0b0', hs: '#e8fff0', hg: '#6a7a4a', hk: 1.6, sun: '#fff2c8', sk: 2.8, near: 40, far: 120, music: 'garden' },
  { top: '#16305e', mid: '#5a8ccc', low: '#c8dcf8', fog: '#8cb0dc', hs: '#d8e8ff', hg: '#5a6a98', hk: 1.05, sun: '#ffe8c8', sk: 2, near: 40, far: 120, music: 'night' },
]
const mul = (c: string, k: number) => new THREE.Color(c).multiplyScalar(k)

/** Vẽ một khối theo kiểu của nó và chương đang chơi. Gốc toạ độ ở giữa mặt trên. */
export function solidGeo(b: Builder, s: Solid, ch: number, at: V3 = [0, 0, 0], r: () => number = Math.random) {
  const { w, h, d } = s, [x, y, z] = at
  const P = (dx: number, dy: number, dz: number): V3 => [x + dx, y + dy, z + dz]
  const bev = Math.min(0.14, h * 0.4, w * 0.2, d * 0.2)
  switch (s.k) {
    case 'pad': case 'ledge': case 'step': {
      if (ch === 5) {
        // Đất đầm phủ rêu, lốm đốm nấm con
        b.bevel(w, 0.45, d, 0.12, '#5aae7a', P(0, -0.225, 0)).box(w - 0.14, Math.max(0.2, h - 0.4), d - 0.14, '#6a4a5a', P(0, -0.4 - Math.max(0.2, h - 0.4) / 2, 0))
        for (let i = 0; i < w + d; i++) { const q = r() * 2 - 1, s = r() > 0.5 ? 1 : -1, side = r() < w / (w + d); b.ball(0.2 + r() * 0.18, r() > 0.6 ? '#e8907a' : '#4a9a68', P(side ? (q * w) / 2 : s * (w / 2 - 0.02), -0.3, side ? s * (d / 2 - 0.02) : (q * d) / 2), [1, 0.8, 1], 7) }
        // Rêu và lá rụng trên mặt cho đỡ trống
        for (let i = 0; i < (w * d) / 7; i++) b.cyl(0.18 + r() * 0.4, 0.18 + r() * 0.4, 0.012, ['#4a9a68', '#6cc088', '#8ac86a', '#c89a5a'][Math.floor(r() * 4)], P((r() - 0.5) * (w - 1), 0.004 + r() * 0.004, (r() - 0.5) * (d - 1)), undefined, 7)
      } else if (ch === 6) {
        // Băng xanh phủ tuyết
        b.bevel(w, 0.4, d, 0.16, '#dce8fa', P(0, -0.2, 0)).box(w - 0.2, Math.max(0.2, h - 0.4), d - 0.2, '#6a9ac8', P(0, -0.4 - Math.max(0.2, h - 0.4) / 2, 0))
        for (let i = 0; i < w + d; i++) { const q = r() * 2 - 1, s = r() > 0.5 ? 1 : -1, side = r() < w / (w + d); b.cone(0.14 + r() * 0.1, 0.5 + r() * 0.6, '#cfe8ff', P(side ? (q * w) / 2 : s * (w / 2 - 0.1), -0.65, side ? s * (d / 2 - 0.1) : (q * d) / 2), [Math.PI, 0, 0], 6) }
        // Mảng băng và đụn tuyết nhỏ sát mép
        for (let i = 0; i < (w * d) / 9; i++) b.cyl(0.2 + r() * 0.45, 0.2 + r() * 0.45, 0.012, ['#b8d4f4', '#c8e0fa', '#f8fbff'][Math.floor(r() * 3)], P((r() - 0.5) * (w - 1), 0.004 + r() * 0.004, (r() - 0.5) * (d - 1)), undefined, 7)
        if (w > 6) for (let i = 0; i < d; i++) for (const s of [-1, 1]) b.ball(0.18 + r() * 0.16, '#f8fbff', P(s * (w / 2 - 0.2), 0, -d / 2 + i + r()), [1, 0.5, 1.2], 7)
      } else if (ch === 0) {
        b.bevel(w, 0.45, d, 0.12, '#7cc04e', P(0, -0.225, 0)).box(w - 0.14, Math.max(0.2, h - 0.4), d - 0.14, '#9a6238', P(0, -0.4 - Math.max(0.2, h - 0.4) / 2, 0))
        for (let i = 0; i < w * 2 + d * 2; i++) { const e = r(), q = r() * 2 - 1, side = e < w / (w + d); const a: V3 = side ? P((q * w) / 2, -0.34, (r() > 0.5 ? 1 : -1) * (d / 2 - 0.02)) : P((r() > 0.5 ? 1 : -1) * (w / 2 - 0.02), -0.34, (q * d) / 2); b.ball(0.2 + r() * 0.16, '#6bb043', a, [1, 0.9, 1], 7) }
        if (h > 1.5) for (let i = 0; i < w; i++) b.ball(0.22 + r() * 0.2, r() > 0.5 ? '#c8b89a' : '#7a4a2a', P((r() - 0.5) * w, -0.9 - r() * (h - 1.2), d / 2 - 0.08), [1, 0.8, 0.5], 8)
      } else if (ch === 1) {
        b.bevel(w, 0.3, d, 0.05, '#8d93a6', P(0, -0.15, 0)).box(w - 0.2, Math.max(0.2, h - 0.3), d - 0.2, '#4a4458', P(0, -0.3 - Math.max(0.2, h - 0.3) / 2, 0))
        for (const q of [-1, 1]) { b.box(w - 0.3, 0.02, 0.16, '#e8b83a', P(0, 0.006, q * (d / 2 - 0.2))); for (const e of [-1, 1]) b.cyl(0.1, 0.1, 0.06, '#d8dce6', P(e * (w / 2 - 0.28), 0.02, q * (d / 2 - 0.42)), undefined, 8) }
        if (h > 1.5) for (let i = -w / 2 + 0.7; i < w / 2 - 0.3; i += 1.4) b.box(0.18, h - 0.5, 0.12, '#6a6478', P(i, -h / 2 - 0.15, d / 2 - 0.06))
      } else if (ch === 3) {
        // Sàn đá kem viền đồng, dưới là thân tháp xanh cổ vịt
        const nx = Math.max(1, Math.round(w / 1.8)), nz = Math.max(1, Math.round(d / 1.8))
        for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) b.bevel(w / nx - 0.04, 0.3, d / nz - 0.04, 0.05, (i + j) % 2 ? '#f2e2c4' : '#e6d0ac', P(-w / 2 + (w / nx) * (i + 0.5), -0.15, -d / 2 + (d / nz) * (j + 0.5)))
        b.box(w + 0.1, 0.16, d + 0.1, '#d8963a', P(0, -0.36, 0)).box(w - 0.3, Math.max(0.2, h - 0.4), d - 0.3, '#2f6a78', P(0, -0.4 - Math.max(0.2, h - 0.4) / 2, 0))
        if (h > 1.5) for (let i = -w / 2 + 1; i < w / 2 - 0.5; i += 1.8) b.cyl(0.42, 0.42, 0.1, '#ffe6a8', P(i, -h / 2 - 0.3, d / 2 - 0.12), X, 18).torus(0.44, 0.07, '#d8963a', P(i, -h / 2 - 0.3, d / 2 - 0.08))
      } else if (ch === 4) {
        // Phiến đá cổ so le, rêu bám mép
        const nx = Math.max(1, Math.round(w / 2)), nz = Math.max(1, Math.round(d / 1.7))
        for (let j = 0; j < nz; j++) { const o = j % 2 && nx > 1 ? w / nx / 2 : 0; for (let i = 0; i < nx + (o ? 1 : 0); i++) { const a = Math.max(-w / 2, -w / 2 + (w / nx) * i - o), e = Math.min(w / 2, -w / 2 + (w / nx) * (i + 1) - o); b.bevel(e - a - 0.04, 0.3, d / nz - 0.04, 0.05, ['#a3ad98', '#96a290', '#aeb59e', '#8b9889'][Math.floor(r() * 4)], P((a + e) / 2, -0.15, -d / 2 + (d / nz) * (j + 0.5))) } }
        b.box(w - 0.16, Math.max(0.2, h - 0.3), d - 0.16, '#46605a', P(0, -0.3 - Math.max(0.2, h - 0.3) / 2, 0))
        if (h > 1.5) { b.box(w - 0.1, 0.24, 0.06, '#e0b050', P(0, -1, d / 2 - 0.06)); for (let i = -w / 2 + 0.8; i < w / 2 - 0.4; i += 1.5) b.bevel(0.8, 0.8, 0.12, 0.04, '#6f8a7e', P(i, -1.9, d / 2 - 0.06)) }
        for (let i = 0; i < (w + d) * 0.6; i++) { const u = r() * 2 - 1, s = r() > 0.5 ? 1 : -1, q = r() < w / (w + d); b.ball(0.2 + r() * 0.2, r() > 0.5 ? '#5f9a4a' : '#4a8444', P(q ? (u * w) / 2 : s * (w / 2 - 0.02), -0.14, q ? s * (d / 2 - 0.02) : (u * d) / 2), [1.2, 0.5, 1.2], 7) }
      } else {
        const n = Math.max(1, Math.round(d / 0.9))
        for (let i = 0; i < n; i++) b.bevel(w, 0.3, d / n - 0.03, 0.04, ['#8a5a3e', '#96643f', '#7e5038'][Math.floor(r() * 3)], P(0, -0.15, -d / 2 + (d / n) * (i + 0.5)))
        b.box(w - 0.3, Math.max(0.2, h - 0.3), d - 0.3, '#4a2e3c', P(0, -0.3 - Math.max(0.2, h - 0.3) / 2, 0))
      }
      break
    }
    case 'wall': {
      if (ch === 6) { const al = w > d, L = Math.max(w, d), n = Math.max(1, Math.round(h / 0.7)), m = Math.max(1, Math.round(L / 1.3)); for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const q = -L / 2 + (L / m) * (i + 0.5); b.bevel(al ? L / m - 0.04 : w, h / n - 0.04, al ? d : L / m - 0.04, 0.06, (i + j) % 2 ? '#a8d0f0' : '#8ab8e4', P(al ? q : 0, -h + (h / n) * (j + 0.5), al ? 0 : q)) } b.bevel(w + 0.14, 0.2, d + 0.14, 0.07, '#f8fbff', P(0, -0.05, 0)) }
      else if (ch === 0 || ch === 5) { const n = Math.max(1, Math.round(Math.max(w, d) / 0.75)), along = w > d; for (let i = 0; i < n; i++) { const t = -Math.max(w, d) / 2 + (Math.max(w, d) / n) * (i + 0.5), q = 0.94 + r() * 0.06; b.bevel(along ? w / n - 0.06 : w * 0.7, h * q, along ? d * 0.5 : d / n - 0.06, 0.05, r() > 0.5 ? '#f4ead2' : '#e8dcc0', P(along ? t : 0, -h + (h * q) / 2, along ? 0 : t)) } b.box(along ? w : 0.2, 0.2, along ? 0.2 : d, '#d8c8a8', P(0, -h * 0.35, along ? d * 0.28 : 0)).box(along ? w : 0.2, 0.2, along ? 0.2 : d, '#d8c8a8', P(0, -h * 0.75, along ? d * 0.28 : 0)) }
      else if (ch === 1) { b.bevel(w, h, d, 0.06, '#6a6f86', P(0, -h / 2, 0)); for (let i = 0; i < Math.max(w, d); i += 1.1) { const t = i - Math.max(w, d) / 2 + 0.5; if (w > d) b.box(0.14, h - 0.3, 0.1, '#858ba2', P(t, -h / 2, d / 2)); else b.box(0.1, h - 0.3, 0.14, '#858ba2', P(w / 2, -h / 2, t)) } b.box(w + 0.1, 0.16, d + 0.1, '#e8b83a', P(0, -0.05, 0)) }
      else if (ch === 4) { const n = Math.max(1, Math.round(h / 0.8)), al = w > d, L = Math.max(w, d); for (let j = 0; j < n; j++) { const m = Math.max(1, Math.round(L / 1.5)); for (let i = 0; i < m; i++) { const q = -L / 2 + (L / m) * (i + 0.5); b.bevel(al ? L / m - 0.04 : w, h / n - 0.04, al ? d : L / m - 0.04, 0.05, ['#8b9889', '#7f8f84', '#97a28f'][Math.floor(r() * 3)], P(al ? q : 0, -h + (h / n) * (j + 0.5), al ? 0 : q)) } } b.bevel(w + 0.14, 0.2, d + 0.14, 0.05, '#aab59c', P(0, -0.06, 0)).box(w + 0.05, 0.1, d + 0.05, '#e0b050', P(0, -0.42, 0)); for (let i = 0; i < L * 0.8; i++) { const q = (r() - 0.5) * L; b.ball(0.2 + r() * 0.16, '#5f9a4a', P(al ? q : (r() - 0.5) * w, 0.03, al ? (r() - 0.5) * d : q), [1.3, 0.5, 1.2], 7) } }
      else { b.bevel(w, h, d, 0.05, '#5a3a5e', P(0, -h / 2, 0)).box(w + 0.1, 0.18, d + 0.1, '#c89a5a', P(0, -0.08, 0)).box(w + 0.08, 0.3, d + 0.08, '#4a2c4a', P(0, -h + 0.15, 0)); if (w > 1.5) for (let i = 0; i < 3; i++) b.add(new THREE.OctahedronGeometry(0.17), '#ffd98a', { at: P(-w / 3 + (i * w) / 3, -h * 0.45, d / 2 + 0.01), scale: [1, 1, 0.3] }) }
      break
    }
    case 'gate': {
      const c = ['#e0567a', '#e08a2a', '#7a5ac8', '#2a8a96', '#3a7a6a', '#c86a4a', '#3a7ac8'][ch], l = ['#ffd0dc', '#ffd98a', '#d8c8ff', '#ffd98a', '#e0b050', '#fff0c8', '#e8f4ff'][ch]
      b.bevel(w, h, d, 0.1, c, P(0, -h / 2, 0)).bevel(w - 0.7, h - 0.7, d + 0.1, 0.05, mul(c, 0.72), P(0, -h / 2, 0))
      for (const q of [-1, 1]) for (const e of [-1, 1]) b.ball(0.33, l, P(e * 0.21, -h / 2 + 0.16, q * (d / 2 + 0.04)), [1, 1, 0.35], 14).cone(0.44, 0.56, l, P(0, -h / 2 - 0.2, q * (d / 2 + 0.04)), [Math.PI, 0, 0], 16)
      break
    }
    case 'bridge': { const n = Math.round(d / 0.8); for (let i = 0; i < n; i++) b.bevel(w, 0.24, d / n - 0.08, 0.05, i % 2 ? '#d89a58' : '#c88848', P(0, -0.12, -d / 2 + (d / n) * (i + 0.5))); for (const q of [-1, 1]) b.cyl(0.09, 0.09, d, '#a86a34', P(q * (w / 2 - 0.2), -0.32, 0), X, 8); break }
    case 'lift': { const c = ['#ff9ab8', '#ffb61e', '#8a7aff', '#e8a83a', '#e0b050', '#e8907a', '#7ab8f0'][ch]; b.bevel(w, h, d, bev, c, P(0, -h / 2, 0)).bevel(w - 0.5, 0.05, d - 0.5, 0.02, '#fff4dc', P(0, 0.012, 0)); if (ch === 0) b.cyl(0.35, 0.5, 1.2, '#8ac05a', P(0, -h - 0.6, 0)); else b.cyl(0.24, 0.24, 1.4, '#aab2c0', P(0, -h - 0.7, 0)).cyl(0.4, 0.4, 0.14, c, P(0, -h - 0.1, 0)); break }
    case 'cart': {
      b.bevel(w, h, d, 0.1, '#c8ced8', P(0, -h / 2, 0))
      if (s.cart!.ax === 'z') { b.bevel(w - 0.6, 0.06, d - 0.6, 0.02, '#9aa4b4', P(0, 0.02, 0)); for (const q of [-1, 1]) b.box(w / 2, h * 0.5, 0.08, q > 0 ? '#e8352a' : '#2f6fe0', P(-q * (w / 4), -h / 2, d / 2)).box(w / 2, h * 0.5, 0.08, q > 0 ? '#e8352a' : '#2f6fe0', P(-q * (w / 4), -h / 2, -d / 2)) }
      else for (const q of [-1, 1]) { b.torus(0.62, 0.2, '#e8352a', P(0, -h * 0.55, q * (d / 2)), [0, 0, 0]).box(0.9, 0.7, 0.42, '#c8ced8', P(0, -h * 0.55 - 0.55, q * (d / 2))).box(0.38, 0.3, 0.44, '#fff4dc', P(-0.62, -h * 0.55 - 0.32, q * (d / 2))).box(0.38, 0.3, 0.44, '#fff4dc', P(0.62, -h * 0.55 - 0.32, q * (d / 2))) }
      break
    }
    case 'beam': { b.bevel(w, h, d, 0.1, '#e8453a', P(0, -h / 2, 0)); for (let i = -w / 2 + 0.5; i < w / 2; i += 1.1) b.box(0.45, h + 0.02, d + 0.02, '#fff4dc', P(i, -h / 2, 0)); break }
    case 'leaf': { b.bevel(w, 0.14, d, 0.06, '#9ae05a', P(0, -0.07, 0)).box(0.14, 0.04, d - 0.3, '#5a9a3a', P(0, 0.012, 0)); for (let i = -d / 2 + 0.7; i < d / 2 - 0.4; i += 0.9) for (const s of [-1, 1]) b.box(w * 0.42, 0.03, 0.08, '#5a9a3a', P(s * w * 0.22, 0.01, i), [0, s * 0.5, 0]); break }
    default: b.bevel(w, h, d, bev, '#ffffff', P(0, -h / 2, 0))
  }
}

export function build(L: Level) {
  const g = new THREE.Group(), T = LOOKS[L.ch], r = rng(L.n * 7 + 3), vc = paint({ roughness: L.ch === 1 ? 0.45 : 0.78, metalness: L.ch === 1 ? 0.25 : 0 })
  g.add(sky(T.top, T.mid, T.low, L.ch === 2))
  const b = new Builder()
  // Địa hình chia khúc theo chiều dài để ống kính và bóng đổ bỏ qua khúc ở xa; tường để riêng vì bị khoét được
  const chunk = [new Map<number, Builder>(), new Map<number, Builder>()], cutM = seeThrough(vc.clone())
  for (const s of L.solids) if (!s.mv && !s.cart && !s.push && !s.id.startsWith('pot') && s.k !== 'glow' && s.k !== 'veil') { const m = chunk[+cuttable(s)], k = Math.floor(s.z / 28); let q = m.get(k); if (!q) m.set(k, (q = new Builder())); solidGeo(q, s, L.ch, [s.x, s.y, s.z], r) }
  chunk.forEach((m, i) => m.forEach((q) => g.add(mesh(q.build(), i ? cutM : vc))))
  // Ray của xe kim loại
  for (const s of L.solids) if (s.cart) {
    const c = s.cart
    if (c.ax === 'z') for (const q of [-0.9, 0.9]) b.box(0.16, 0.2, c.max - c.min + s.d, '#e8b83a', [q, s.y - s.h - 0.12, (c.min + c.max) / 2])
    else b.box(c.max - c.min + s.w, 0.1, 0.3, '#e8b83a', [(c.min + c.max) / 2, s.y - s.h + 0.05, s.z]).box(c.max - c.min + s.w, 0.16, 0.3, '#e8b83a', [(c.min + c.max) / 2, s.y + 0.1, s.z])
  }
  g.add(mesh(b.box(0.01, 0.01, 0.01, '#000').build(), vc))

  const yAt = (z: number) => { let y = 0; for (const c of L.checks) if (z < c.z + 3) y = c.y; return y }
  const zEnd = L.goal.z - 14, side = new Builder(), glow = new Builder()
  const spots = (n: number, x0: number, x1: number, dy: number) => Array.from({ length: n }, () => { const z = 10 + (zEnd - 20) * r(), s = r() > 0.5 ? 1 : -1; return { x: s * (x0 + r() * (x1 - x0)), y: yAt(z) + dy, z, r: r() * 6.28, s: 0.7 + r() * 0.8 } })
  if (L.ch === 0) {
    const water = new THREE.Mesh(new THREE.PlaneGeometry(260, 460).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#4ab0c8', roughness: 0.12, metalness: 0.2 }))
    water.position.set(0, -6, zEnd / 2); g.add(water)
    for (const c of ['#ff7aa0', '#fff4f0', '#a87af0']) g.add(scatter(tint(parts.flower, c), vc, spots(9, 15, 24, 0).map((q) => ({ ...q, r: (r() - 0.5) * 0.9 }))))
    g.add(scatter(tint(parts.mushroom), vc, spots(12, 15, 26, -1.5)))
    g.add(scatter(tint(parts.grass), vc, spots(46, 14.5, 32, -1)))
    g.add(scatter(tint(parts.lily), vc, spots(26, 5, 26, 0).map((q) => ({ ...q, y: -5.85 }))))
    for (let i = 0; i < 22; i++) { const x = (i - 10.5) * 7; side.bevel(6.2, 30, 0.8, 0.3, i % 2 ? '#f0e4c8' : '#e4d6b6', [x, 4, zEnd - 26]).cone(4.3, 4, i % 2 ? '#f0e4c8' : '#e4d6b6', [x, 21, zEnd - 26], [0, Math.PI / 4, 0], 4) }
    for (let i = 0; i < 12; i++) side.ball(4 + r() * 4, '#ffffff', [(r() - 0.5) * 150, 30 + r() * 16, -r() * 160], [1.7, 0.6, 1], 10)
  } else if (L.ch === 1) {
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(260, 460).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2a2036', roughness: 0.7 })); fl.position.set(0, -11, zEnd / 2); g.add(fl)
    const gearG = ['#d89a3a', '#b8683a', '#8d93a6'].map((c, i) => tint(parts['gear_' + (i % 2)], c))
    const gs: THREE.Object3D[] = []
    spots(26, 15, 25, 0).forEach((q, i) => { const m = mesh(gearG[i % 3], vc); m.scale.setScalar(2.2 + r() * 2.6); m.position.set(q.x, q.y - 4 + r() * 9, q.z); m.rotation.y = q.x > 0 ? -0.5 : 0.5; gs.push(m); g.add(m) })
    g.userData.gears = gs
    g.add(scatter(tint(parts.bolt), vc, spots(24, 14.5, 28, -1)))
    for (let i = 0; i < 9; i++) { const z = 6 - i * (Math.abs(zEnd) / 8), y = yAt(z); for (const s of [-1, 1]) { side.cyl(0.7, 0.7, 40, '#5a5468', [s * 17, y, z], undefined, 14).torus(0.75, 0.16, '#d89a3a', [s * 17, y + 3, z], X); glow.ball(0.55, '#ffcf7a', [s * 15, y + 6, z + 1]).cyl(0.05, 0.05, 8, '#ffcf7a', [s * 15, y + 10, z + 1]) } side.cyl(0.5, 0.5, 30, '#6a6078', [0, y + 15, z], Z, 12) }
    for (let i = 0; i < 9; i++) side.box(30, 60, 1, i % 2 ? '#3a2c48' : '#42324e', [(i - 4) * 30, 8, zEnd - 30])
    for (let i = 0; i < 6; i++) glow.box(9, 12, 0.3, '#ff9a4a', [(i - 2.5) * 22, 16, zEnd - 29])
  } else if (L.ch === 3) {
    // Biển mây và những tháp đồng hồ xa
    const puff = new THREE.IcosahedronGeometry(1, 2), cm = new THREE.MeshStandardMaterial({ color: '#fff0ec', roughness: 1, emissive: '#e8a0a8', emissiveIntensity: 0.25 })
    const cloud = new THREE.InstancedMesh(puff, cm, 170), M = new THREE.Matrix4()
    for (let i = 0; i < 170; i++) { const z = 16 + (zEnd - 60) * r(), k = 4 + r() * 7; M.makeScale(k * 1.5, k * 0.6, k).setPosition((r() - 0.5) * 110, yAt(z) - 13 - r() * 5, z); cloud.setMatrixAt(i, M) }
    cloud.frustumCulled = false; g.add(cloud)
    const base = new THREE.Mesh(new THREE.PlaneGeometry(400, 560).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#eab4b4' })); base.position.set(0, -19, zEnd / 2); g.add(base)
    const gs: THREE.Object3D[] = [], gearG = ['#d8963a', '#b8703a', '#e8c06a'].map((c, i) => tint(parts['gear_' + (i % 2)], c))
    spots(16, 15, 24, 0).forEach((q, i) => { const m = mesh(gearG[i % 3], vc); m.scale.setScalar(1.8 + r() * 2.4); m.position.set(q.x, q.y - 3 + r() * 7, q.z); m.rotation.y = q.x > 0 ? -0.5 : 0.5; gs.push(m); g.add(m) })
    g.userData.gears = gs
    const tower = (x: number, y: number, z: number, k: number) => {
      side.bevel(5 * k, 26 * k, 5 * k, 0.2, '#e6d0ac', [x, y - 9 * k, z]).bevel(5.8 * k, 0.7 * k, 5.8 * k, 0.15, '#d8963a', [x, y + 4 * k, z]).cone(4.2 * k, 5.5 * k, '#2a8a96', [x, y + 7.2 * k, z], [0, Math.PI / 4, 0], 4).ball(0.4 * k, '#ffd23f', [x, y + 10.2 * k, z])
      glow.cyl(1.8 * k, 1.8 * k, 0.12, '#fff0c0', [x, y + 1.2 * k, z + 2.55 * k], X, 32)
      side.torus(1.85 * k, 0.2 * k, '#b8703a', [x, y + 1.2 * k, z + 2.6 * k]).box(0.2 * k, 1.4 * k, 0.1, '#2a2040', [x + 0.35 * k, y + 1.7 * k, z + 2.7 * k], [0, 0, -0.7]).box(0.16 * k, 1 * k, 0.1, '#2a2040', [x - 0.3 * k, y + 1.5 * k, z + 2.7 * k], [0, 0, 0.8])
    }
    for (let i = 0; i < 9; i++) { const z = -4 - i * (Math.abs(zEnd) / 8); tower((i % 2 ? 1 : -1) * (17 + r() * 6), yAt(z) - 2 + r() * 4, z, 0.7 + r() * 0.5) }
    tower(0, yAt(zEnd) + 9, zEnd - 30, 3)
  } else if (L.ch === 4) templeSide(g, L, r, side, glow, yAt, zEnd)
  else if (L.ch === 5) {
    // Đầm nấm: mặt nước đục, nấm khổng lồ và lá súng
    const water = new THREE.Mesh(new THREE.PlaneGeometry(260, 700).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3a7a6a', roughness: 0.15, metalness: 0.25 })); water.position.set(0, -6, zEnd / 2); g.add(water)
    const cap = tint(parts.mushroom)
    g.add(scatter(cap, vc, spots(26, 18, 32, -5).map((q) => ({ ...q, s: q.s * 3.4 }))), scatter(cap, vc, spots(30, 14, 24, -5.5).map((q) => ({ ...q, s: q.s * 1.4 }))), scatter(tint(parts.lily), vc, spots(40, 12, 28, 0).map((q) => ({ ...q, y: -5.85 }))), scatter(tint(parts.grass), vc, spots(40, 16, 34, -3)))
    for (let i = 0; i < 90; i++) { const z = 8 + (zEnd - 10) * r(), s = r() > 0.5 ? 1 : -1; glow.ball(0.07 + r() * 0.09, r() > 0.5 ? '#e8ff8a' : '#8affd0', [s * (9 + r() * 16), yAt(z) + r() * 7, z], undefined, 6) }
  } else if (L.ch === 6) {
    // Đỉnh tuyết: biển mây trắng, rừng thông và núi xa
    const base = new THREE.Mesh(new THREE.PlaneGeometry(400, 800).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#9cb8e0', roughness: 0.9 })); base.position.set(0, -13, zEnd / 2); g.add(base)
    const t = new Builder().cyl(0.25, 0.35, 1.4, '#6a4a3a', [0, 0.7, 0], undefined, 8)
    for (let i = 0; i < 4; i++) t.cone(1.9 - i * 0.36, 1.7, '#2f6a5a', [0, 1.9 + i * 0.95, 0], undefined, 10).cone(1.15 - i * 0.22, 0.75, '#f4f8ff', [0, 2.45 + i * 0.95, 0], undefined, 10)
    const tree = t.build()
    g.add(scatter(tree, vc, spots(44, 15, 32, -6)), scatter(tree, vc, spots(16, 22, 40, -9).map((q) => ({ ...q, s: q.s * 2 }))))
    for (let i = 0; i < 9; i++) { const x = (i - 4) * 34 + r() * 14, k = 20 + r() * 20; side.cone(k, k * 1.5, '#8aa4d0', [x, -13 + k * 0.7, zEnd - 70 - r() * 20], undefined, 7).cone(k * 0.45, k * 0.68, '#ffffff', [x, -13 + k * 1.12, zEnd - 70 - r() * 20], undefined, 7) }
    for (let i = 0; i < 220; i++) { const z = 10 + (zEnd - 20) * r(); glow.ball(0.05 + r() * 0.05, '#ffffff', [(r() - 0.5) * 50, yAt(z) + 1 + r() * 12, z], undefined, 5) }
  }
  else {
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(300, 480).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#191544' })); fl.position.set(0, -12, zEnd / 2); g.add(fl)
    for (const k of [0, 1, 2]) g.add(scatter(tint(parts['books_' + k]), vc, spots(8, 15, 26, 0)))
    g.add(scatter(tint(parts.crate), vc, spots(14, 15, 28, -4)))
    for (let i = 0; i < 46; i++) { const z = 8 + (zEnd - 10) * r(), s = r() > 0.5 ? 1 : -1; glow.add(new THREE.OctahedronGeometry(0.2 + r() * 0.24), ['#ffe27a', '#8ae0ff', '#ff9ad8'][i % 3], { at: [s * (6.5 + r() * 14), yAt(z) + 1 + r() * 9, z] }) }
    for (let i = 0; i < 9; i++) { const z = 4 - i * (Math.abs(zEnd) / 8), y = yAt(z) + 13; for (const s of [-1, 1]) side.box(1.1, 26, 1.1, '#5a3a4a', [s * 11, y - 3, z], [0, 0, s * 0.62]); side.box(24, 1, 1, '#6a4454', [0, y + 0.5, z]) }
    const moon = new THREE.Mesh(new THREE.CircleGeometry(15, 40), new THREE.MeshBasicMaterial({ color: '#fff0c8', fog: false, toneMapped: false })); moon.position.set(20, 40, zEnd - 90); g.add(moon)
  }
  g.add(mesh(side.box(0.01, 0.01, 0.01, '#000').build(), vc, false), new THREE.Mesh(glow.box(0.01, 0.01, 0.01, '#000').build(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })))

  // Vòng đích, riêng ngôi đền có hai cửa
  if (L.ch === 4) return g
  const gt = new Builder().torus(2.3, 0.16, '#ffd23f', [0, 0.1, 0], X)
  for (const s of [-1, 1]) gt.cyl(0.24, 0.3, 4.6, '#fff4dc', [s * 2.7, 2.3, -1.6]).ball(0.42, '#ffd23f', [s * 2.7, 4.8, -1.6])
  gt.box(5.4, 1, 0.24, ['#e0567a', '#e08a2a', '#7a5ac8', '#2a8a96', '', '#c86a4a', '#3a7ac8'][L.ch], [0, 4.3, -1.6])
  const go = mesh(gt.build(), paint({ roughness: 0.4 })); go.position.set(L.goal.x, L.goal.y, L.goal.z); g.add(go)
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 7, 36, 1, true), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, map: canvasTex(4, 64, (c) => { const q = c.createLinearGradient(0, 0, 0, 64); q.addColorStop(0, 'rgba(255,220,120,0)'); q.addColorStop(1, 'rgba(255,220,120,.6)'); c.fillStyle = q; c.fillRect(0, 0, 4, 64) }) }))
  beam.position.set(L.goal.x, L.goal.y + 3.5, L.goal.z); g.add(beam)
  return g
}
