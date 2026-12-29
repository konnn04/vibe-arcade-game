import { tr } from '@arcade/sdk'
import type { setup } from './sim'
import { stepOf, type Note } from './songs'
import { strike, KAT, TIME } from './taiko'

/** Đỏ là mặt, xanh là vành, vàng là nốt dồn: đúng quy ước của trống Taiko. */
export const DON = '#eb4526', KATC = '#3f9fd8', ROLL = '#fcb800'
const JUDGE = [['Tuyệt!', '#ffd84a'], ['', ''], ['Được', '#8fe36a'], ['Hụt', '#ff5a4a']] as const
const PI = Math.PI, ease = (u: number) => 1 - (1 - u) ** 3
type G = CanvasRenderingContext2D

/** Khớp cỡ canvas với màn hình rồi trả về bút vẽ theo điểm ảnh CSS. */
export function pen(canvas: HTMLCanvasElement) {
  const g = canvas.getContext('2d')!, w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(2, devicePixelRatio || 1)
  if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d) }
  g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h)
  return { g, w, h }
}
const disc = (g: G, x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, PI * 2) }

/** Một nốt: lõi màu, viền trắng, vòng tối bên ngoài. Nốt lớn có thêm vành sáng. */
function drawNote(g: G, x: number, y: number, r: number, color: string, big = false, pulse = 0) {
  disc(g, x, y, r); g.fillStyle = '#1b1220'; g.fill()
  disc(g, x, y, r * .93); g.fillStyle = '#fffaf0'; g.fill()
  disc(g, x, y, r * .76); g.fillStyle = color; g.fill()
  g.save(); disc(g, x, y, r * .76); g.clip(); g.globalAlpha *= .2; disc(g, x - r * .2, y - r * .5, r * .72); g.fillStyle = '#fff'; g.fill(); g.restore()
  if (big) { disc(g, x, y, r * .47); g.lineWidth = r * .09; g.strokeStyle = '#fffaf0'; g.stroke() }
  if (pulse > 0) { disc(g, x, y, r * (1 + pulse * .14)); g.lineWidth = r * .07; g.strokeStyle = `rgba(255,255,255,${pulse * .55})`; g.stroke() }
}

/** Trạng thái phần nhìn của một đường trống. Điện thoại tự đoán cú gõ nên nốt bay ngay, không chờ máy chính trả lời. */
export class DrumField {
  done: Uint8Array
  zone = [-9, -9, -9, -9]
  roll = 0
  combo = 0
  private from = 0
  private fly: { t: number; l: number; big: boolean }[] = []
  private word = { t: -9, j: 0 }
  private burst = { t: -9, j: 0, big: false }
  private side = -1
  constructor(public notes: Note[], private cfg: ReturnType<typeof setup>, private player?: number) { this.done = new Uint8Array(notes.length) }
  private mine = (n: Note) => this.player === undefined || n.w < 0 || n.w === this.player
  /** Gõ tại vùng z lúc t; off là độ lệch tai mà máy chính đã học được. */
  tap(z: number, t: number, off = 0) {
    this.zone[z] = t
    const l = KAT(z), q = strike(this.notes, this.done, this.from, t - off, l, this.cfg.lvl, this.mine)
    if (!q) return
    const n = this.notes[q.k]
    if (q.j > 3) { if (n.roll === 2 && this.side === l) return; this.side = l; this.roll++; this.fly.push({ t, l, big: false }); return }
    this.mark(q.k, q.j, t)
  }
  private mark(k: number, j: number, t: number) {
    const n = this.notes[k]; this.done[k] = 1; this.word = { t, j }
    if (j !== 3) { this.fly.push({ t, l: n.l, big: !!n.big }); this.burst = { t, j, big: !!n.big } }
  }
  /** TV nhận sự kiện từ máy chính, tìm nốt gần nhất cùng màu. */
  seen(kind: string, l: number, j: number, t: number) {
    if (kind === 'roll') { this.roll = j; this.fly.push({ t, l, big: false }); return }
    let b = -1; for (let k = this.from; k < this.notes.length && this.notes[k].t < t + .16; k++) if (!this.done[k] && !this.notes[k].roll && this.notes[k].l === l && (b < 0 || Math.abs(this.notes[k].t - t) < Math.abs(this.notes[b].t - t))) b = k
    if (kind === 'miss') { this.word = { t, j: 3 }; return }
    if (b >= 0) this.mark(b, j, t); else { this.word = { t, j }; this.burst = { t, j, big: false } }
  }
  miss(t: number) { this.word = { t, j: 3 } }

  /** Vẽ dải nốt trong khung x, y, w, h. */
  draw(g: G, x: number, y: number, w: number, h: number, t: number, o: { side?: boolean; score?: string } = {}) {
    const { cfg, notes } = this, beat = stepOf(cfg.song) * 4, pulse = (1 - (t / beat - Math.floor(t / beat))) ** 2
    const kiai = cfg.song.form[Math.floor(t / beat / 16)] === 'B' && t > 0
    const panel = o.side ? Math.min(h * 1.25, w * .17) : Math.min(h * .72, w * .12), hx = x + panel + h * .62, cy = y + h * .5 + (cfg.mod === 'sway' ? Math.sin(t / beat) * h * .07 : 0), r = h * .235, R = r * 1.5
    const speed = (w - (hx - x)) / ([2.3, 1.95, 1.65, 1.4][cfg.lvl] / (cfg.mod === 'fast' ? 1.4 : 1)), X = (at: number) => hx + (at - t) * speed
    g.save(); g.beginPath(); g.rect(x, y - h * .9, w, h * 2.4); g.clip()
    // Nền dải, cao trào thì ánh lên cam
    g.fillStyle = '#120d1c'; g.fillRect(x, y, w, h)
    const bg = g.createLinearGradient(x, y, x, y + h); bg.addColorStop(0, kiai ? '#5a2418' : '#33293f'); bg.addColorStop(.5, kiai ? '#3a1a1c' : '#241c30'); bg.addColorStop(1, kiai ? '#5a2418' : '#33293f'); g.fillStyle = bg; g.fillRect(x, y + h * .06, w, h * .88)
    if (kiai) { const k = g.createLinearGradient(hx, 0, hx + w * .5, 0); k.addColorStop(0, `rgba(255,140,40,${.28 + pulse * .22})`); k.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = k; g.fillRect(x, y + h * .06, w, h * .88) }
    const lit = Math.max(0, ...this.zone.map((z) => 1 - (t - z) / .13))
    if (lit > 0) { const z = this.zone.indexOf(Math.max(...this.zone)), k = g.createLinearGradient(x + panel, 0, x + w * .55, 0); k.addColorStop(0, (KAT(z) ? '#3f9fd8' : '#eb4526') + Math.round(lit * 90).toString(16).padStart(2, '0')); k.addColorStop(1, '#00000000'); g.fillStyle = k; g.fillRect(x, y + h * .06, w, h * .88) }
    g.fillStyle = '#0a0711'; g.fillRect(x, y, w, h * .06); g.fillRect(x, y + h * .94, w, h * .06)
    // Vạch ô nhịp
    for (let i = Math.max(0, Math.floor(t / beat / 4)); X(i * 4 * beat) < x + w; i++) { g.fillStyle = 'rgba(255,255,255,.34)'; g.fillRect(X(i * 4 * beat) - 1, y + h * .06, 2, h * .88) }
    // Đích
    disc(g, hx, cy, R * 1.02); g.fillStyle = 'rgba(255,255,255,.07)'; g.fill(); g.lineWidth = Math.max(2, r * .09); g.strokeStyle = 'rgba(255,255,255,.4)'; g.stroke()
    disc(g, hx, cy, r); g.fillStyle = `rgba(255,255,255,${.12 + pulse * .1})`; g.fill(); g.lineWidth = Math.max(2, r * .12); g.strokeStyle = 'rgba(255,255,255,.85)'; g.stroke()
    const b = this.burst, bu = (t - b.t) / .26
    if (bu >= 0 && bu < 1) { const c = b.j ? '#a5f07a' : '#ffe27a'; g.globalAlpha = 1 - bu; disc(g, hx, cy, (b.big ? R : r) * (1 + ease(bu) * .75)); g.lineWidth = r * .34 * (1 - bu); g.strokeStyle = c; g.stroke(); disc(g, hx, cy, r * (1.1 - bu * .4)); g.fillStyle = c; g.globalAlpha = (1 - bu) * .55; g.fill(); g.globalAlpha = 1 }
    // Nốt: xa vẽ trước để nốt sắp tới nằm trên
    while (this.from < notes.length && notes[this.from].t + notes[this.from].d < t - .4) { this.from++; this.roll = 0 }
    let end = this.from; while (end < notes.length && X(notes[end].t) < x + w + R) end++
    let den: Note | null = null
    for (let k = end - 1; k >= this.from; k--) {
      const n = notes[k], dt = n.t - t; if (this.done[k]) continue
      const fade = cfg.mod === 'hide' ? Math.max(0, Math.min(1, (dt - .22) * 5)) : cfg.mod === 'blink' && Math.floor(t / beat / 2) % 4 === 3 ? .12 : 1
      g.globalAlpha = fade * (this.mine(n) ? 1 : .2)
      if (n.roll === 1) {
        const a = X(n.t), e = X(n.t + n.d), rr = r * 1.02; if (e < x) { g.globalAlpha = 1; continue }
        g.lineCap = 'round'; for (const [lw, c] of [[rr * 2, '#1b1220'], [rr * 1.86, '#fffaf0'], [rr * 1.52, ROLL]] as const) { g.lineWidth = lw; g.strokeStyle = c; g.beginPath(); g.moveTo(a, cy); g.lineTo(e, cy); g.stroke() }
        for (let q = n.t + beat / 4; q < n.t + n.d - .02; q += beat / 4) { disc(g, X(q), cy, r * .14); g.fillStyle = 'rgba(255,255,255,.75)'; g.fill() }
        drawNote(g, a, cy, r, ROLL, false, pulse)
      } else if (n.roll) {
        if (dt <= 0 && t < n.t + n.d) den = n; else if (dt > 0) { drawNote(g, X(n.t), cy, r * 1.15, '#ff8a2a', true, pulse); g.fillStyle = '#fffaf0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${r * .8}px 'Baloo 2', sans-serif`; g.fillText(String(n.need), X(n.t), cy + 1) }
      } else if (dt > -.28) drawNote(g, X(n.t), cy, n.big ? R : r, n.l ? KATC : DON, n.big, pulse)
      g.globalAlpha = 1
    }
    if (den) this.swell(g, hx, cy, h, r, t, den)
    // Nốt trúng bay vòng lên góc phải như osu!
    this.fly = this.fly.filter((f) => t - f.t < .5 && t >= f.t - .2)
    for (const f of this.fly) { const u = Math.max(0, (t - f.t) / .5), a = ease(u); g.globalAlpha = Math.min(1, (1 - u) * 2.2); drawNote(g, hx + a * w * .42, cy - Math.sin(a * PI * .62) * h * .95, (f.big ? R : r) * (1 - u * .3), f.l ? KATC : DON, f.big); g.globalAlpha = 1 }
    // Lời chấm
    const j = this.word, ju = (t - j.t) / .5
    if (ju >= 0 && ju < 1) { const [s, c] = JUDGE[j.j]; g.globalAlpha = Math.min(1, (1 - ju) * 2.5); g.font = `800 ${h * .27 * (1 + Math.max(0, .15 - ju) * 2)}px 'Baloo 2', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineWidth = h * .06; g.strokeStyle = '#1b1220'; const Y = y + h * .1 - ease(ju) * h * .1; g.strokeText(tr(s), hx, Y); g.fillStyle = c; g.fillText(tr(s), hx, Y); g.globalAlpha = 1 }
    // Bảng bên trái: trống nhỏ trên TV, chuỗi liên tiếp
    const pg = g.createLinearGradient(x, 0, x + panel, 0); pg.addColorStop(0, '#b3261c'); pg.addColorStop(1, '#7e1a1c'); g.fillStyle = pg; g.fillRect(x, y, panel, h); g.fillStyle = '#0a0711'; g.fillRect(x + panel, y, 3, h)
    if (o.side) drum(g, x + panel / 2, cy, h * .42, this.zone.map((z) => 1 - (t - z) / .16))
    if (this.combo > 4 || !o.side) { g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const s = String(this.combo), f = Math.min(h * (o.side ? .3 : .42), panel * 1.35 / Math.max(2, s.length)); g.font = `800 ${f}px 'Baloo 2', sans-serif`; g.lineWidth = f * .2; g.strokeStyle = '#1b1220'; g.strokeText(s, x + panel / 2, cy + f * .06); g.fillStyle = this.combo >= 50 ? '#ffd84a' : '#fffaf0'; g.fillText(s, x + panel / 2, cy + f * .06) }
    g.restore()
  }
  /** Trống lắc: vòng tròn khép dần, gõ đỏ xanh luân phiên tới khi hết số. */
  private swell(g: G, x: number, y: number, h: number, r: number, t: number, n: Note) {
    const u = (t - n.t) / n.d, left = Math.max(0, n.need! - this.roll), S = h * .5, sh = Math.sin(t * 60) * (this.roll ? 1.5 : 0)
    disc(g, x, y, S * (1.7 - u * .9)); g.lineWidth = r * .16; g.strokeStyle = 'rgba(255,210,90,.9)'; g.stroke()
    disc(g, x, y, S); g.fillStyle = '#1b1220'; g.fill(); disc(g, x, y, S * .94); g.fillStyle = '#fffaf0'; g.fill()
    g.beginPath(); g.moveTo(x, y); g.arc(x, y, S * .84, -PI / 2, -PI / 2 + PI * 2 * Math.min(1, this.roll / n.need!)); g.closePath(); g.fillStyle = '#ffb02e'; g.fill()
    disc(g, x, y, S * .62); g.fillStyle = '#ff7a2a'; g.fill()
    g.font = `800 ${S * .72}px 'Baloo 2', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = S * .12; g.lineJoin = 'round'; g.strokeStyle = '#1b1220'; g.strokeText(String(left), x + sh, y + S * .05); g.fillStyle = '#fff'; g.fillText(String(left), x + sh, y + S * .05)
  }
  /** Mốc hụt tự tính trên máy: nốt trôi qua mà chưa gõ. */
  late(t: number, off = 0) { const W = TIME[this.cfg.lvl][1]; for (let k = this.from; k < this.notes.length && this.notes[k].t < t - off - W; k++) { const n = this.notes[k]; if (!this.done[k] && !n.roll && this.mine(n) && this.word.t < n.t + W) this.word = { t, j: 3 } } }
}

/** Mặt trống nhìn thẳng: trong đỏ, ngoài xanh; nửa nào vừa gõ thì sáng. */
export function drum(g: G, x: number, y: number, r: number, lit: number[]) {
  const half = (rad: number, side: number, c: string | CanvasGradient, a = 1) => { g.globalAlpha = Math.max(0, Math.min(1, a)); g.beginPath(); g.moveTo(x, y); g.arc(x, y, rad, side ? -PI / 2 : PI / 2, side ? PI / 2 : PI * 1.5); g.closePath(); g.fillStyle = c; g.fill(); g.globalAlpha = 1 }
  disc(g, x, y, r * 1.05); g.fillStyle = '#1b1220'; g.fill()
  const rim = g.createRadialGradient(x, y - r * .3, r * .4, x, y, r); rim.addColorStop(0, '#5a4a52'); rim.addColorStop(1, '#2c2230'); disc(g, x, y, r); g.fillStyle = rim; g.fill()
  half(r, 0, '#4fc0ff', lit[1]); half(r, 1, '#4fc0ff', lit[3])
  // Đinh tán quanh vành
  for (let i = 0; i < 24; i++) { const a = i * PI / 12 + PI / 24; disc(g, x + Math.cos(a) * r * .885, y + Math.sin(a) * r * .885, r * .03); g.fillStyle = '#e9c25a'; g.fill() }
  disc(g, x, y, r * .76); g.fillStyle = '#1b1220'; g.fill()
  const skin = g.createRadialGradient(x, y - r * .2, r * .1, x, y, r * .74); skin.addColorStop(0, '#fff4dc'); skin.addColorStop(1, '#e6cfa4'); disc(g, x, y, r * .73); g.fillStyle = skin; g.fill()
  half(r * .73, 0, '#ff5a38', lit[0]); half(r * .73, 1, '#ff5a38', lit[2])
  g.fillStyle = '#1b1220'; g.fillRect(x - r * .012, y - r, r * .024, r * 2)
}
