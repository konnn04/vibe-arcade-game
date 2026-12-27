import { clamp } from '@arcade/sdk'
import { chordTones, family, inScale, KIT, ladder, LET, NOTE, snap, SPEC, strumNotes, chordName, type Chord, type Inst, type Mode } from './music'
/** Mặt nhạc cụ trên điện thoại: mỗi loại một cách chạm riêng. Vẽ bằng canvas, xử lý ngón tay trực tiếp để không trễ. */
export interface Cfg { inst: Inst; key: number; mode: Mode; lock: boolean; oct: number; two: boolean; solo: boolean; chord: Chord | null; color: string; name: (m: number) => string; t: (s: string) => string }
export interface Out { down(k: number, m: number, v: number, x: number, leg: boolean): void; mod(k: number, x: number, v: number): void; up(k: number): void; hit(m: number, v: number, dir?: number): void }
interface Cell { x: number; y: number; w: number; h: number; m: number; black?: boolean }
interface Finger { x: number; y: number; ox: number; oy: number; m: number; t: number; zone: string; v: number }
const D = '#1b1230', CR = '#fff4dc', { min, max, abs, floor, hypot } = Math
export const noteName = (m: number, vi: boolean) => (vi ? NOTE : LET)[((m % 12) + 12) % 12]
const PENTA = (m: Mode): Mode => (m === 'minor' || m === 'nam' ? 'nam' : 'bac')
export class Surface {
  W = 0; H = 0; cells: Cell[] = []; f = new Map<number, Finger>(); glow = new Map<number, number>(); private sig = ''; private grab: Chord | null = null; private pick: Chord = { r: 0, q: 'M' }; private bow = { x: 0, dir: 1, sp: 0, t: 0, id: -1 }; private lastM = 0; private ring = [0, 0, 0, 0, 0, 0]
  constructor(public c: Cfg, private o: Out) {}
  get kind() { return SPEC[this.c.inst].kind }
  /** Bề rộng vùng kéo vĩ và cột hợp âm. */
  get bowX() { return this.kind === 'bow' ? this.W * 0.68 : this.W }
  get chordW() { return min(this.W * 0.42, 250) }
  set(c: Cfg, W: number, H: number) { this.c = c; const s = [c.inst, c.key, c.mode, c.oct, c.two, c.solo, W, H].join(); if (s === this.sig) return; const old = this.sig.split(',')[0]; this.sig = s; this.W = W; this.H = H; if (old !== c.inst) { this.clear(); this.lastM = 0 } this.layout() }
  clear() { for (const k of this.f.keys()) this.o.up(k); this.f.clear(); this.grab = null; this.bow.id = -1 }
  private layout() {
    const { W, H, c } = this, S = SPEC[c.inst], k = this.kind; this.cells = []
    const rows = (R: number[][], x1: number) => R.forEach((l, r) => l.forEach((m, i) => { const w = x1 / l.length, h = H / R.length; this.cells.push({ x: i * w, y: r * h, w, h, m }) }))
    if (k === 'keys') { const base = 48 + c.oct * 12, man = (y: number, h: number, b: number, n: number) => { const w = W / n, wh: Cell[] = [], bl: Cell[] = []; let i = 0; for (let m = b; i < n; m++) { if ([1, 3, 6, 8, 10].includes(m % 12)) { if (i > 0) bl.push({ x: i * w - w * 0.31, y, w: w * 0.62, h: h * 0.58, m, black: true }) } else wh.push({ x: i++ * w, y, w, h, m }) } this.cells.push(...bl, ...wh) }; if (c.two) { man(0, H / 2 - 3, base + 12, 10); man(H / 2 + 3, H / 2 - 3, base, 10) } else man(0, H, base, 15) }
    else if (k === 'bow') rows((c.inst === 'nhi' ? [[77, 84], [69, 76], [60, 68]] : [[76, 86], [69, 75], [62, 68], [55, 61]]).map(([a, b]) => ladder(a, b, c.key, c.mode)), this.bowX)
    else if (k === 'bass') rows([[43, 50], [38, 42], [33, 37], [28, 32]].map(([a, b]) => ladder(a, b, c.key, c.mode)), W)
    else if (k === 'guitar' && c.solo) rows([[64, 71], [59, 63], [55, 58], [50, 54], [45, 49], [40, 44]].map(([a, b]) => ladder(a + max(0, c.oct) * 12, b + max(0, c.oct) * 12, c.key, c.mode)), W)
    else if (k === 'wind') { let b = S.mid + c.oct * 12; b += ((c.key - b) % 12 + 12) % 12; while (b < S.lo) b += 12; const l = (a: number) => ladder(a, a + 12, c.key, c.mode).filter((m) => m <= S.hi + 3); const up = l(b + 12); rows(up.length > 3 ? [up, l(b)] : [l(b)], W) }
    else if (k === 'tranh') { const md = c.mode === 'bac' || c.mode === 'nam' ? c.mode : PENTA(c.mode), l = ladder(52, 96, c.key, md).slice(0, 16); l.forEach((m, i) => this.cells.push({ x: (i * W) / l.length, y: 0, w: W / l.length, h: H, m })) }
  }
  private at(x: number, y: number) { return this.cells.find((c) => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h) ?? null }
  private fix(m: number) { return this.c.lock ? snap(m, this.c.key, this.c.mode) : m }
  chord(): Chord { return this.grab ?? this.c.chord ?? this.pick }
  private sendDown(k: number, m: number, v: number, x: number, leg: boolean) { this.glow.set(m, performance.now()); this.lastM = m; this.o.down(k, m, v, x, leg) }
  private chordCells() { const l = family(this.c.mode), w = this.chordW, n = l.length; return l.map((c, i) => ({ c, x: (i % 2) * (w / 2), y: floor(i / 2) * (this.H / Math.ceil(n / 2)), w: i === n - 1 && n % 2 ? w : w / 2, h: this.H / Math.ceil(n / 2) })) }
  private strY(i: number) { return this.H * (0.1 + (5 - i) * 0.16) }
  private crowdVel(speed: number) { return clamp(0.42 + speed * 0.32, 0.4, 1) }
  private yv(c: Cell, y: number) { return clamp((y - c.y) / c.h, 0, 1) }

  down(k: number, x: number, y: number) {
    const c = this.c, kd = this.kind, now = performance.now(), F: Finger = { x, y, ox: x, oy: y, m: -1, t: now, zone: '', v: 0.75 }; this.f.set(k, F)
    if (kd === 'kit') { const m = this.piece(x, y); if (m >= 0) { F.m = m; const p = KIT[c.inst as 'drums'][m], d = hypot(x - p.x * this.W, y - p.y * this.H) / (p.r * this.H); this.glow.set(m, now); this.o.hit(m, clamp(1.02 - d * 0.6, 0.35, 1)) } return }
    if (kd === 'guitar' && !c.solo) { if (x < this.chordW) { const q = this.chordCells().find((q) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h); if (q) { F.zone = 'chord'; this.grab = this.pick = q.c } return } F.zone = 'str'; const i = this.near(y); if (abs(this.strY(i) - y) < this.H * 0.07) { F.m = i; this.pluck(i, 0.75, 0) } return }
    if (kd === 'bow' && x >= this.bowX) { F.zone = 'bow'; Object.assign(this.bow, { x, t: now, sp: 0, id: k, dir: 0 }); for (const [j, q] of this.f) if (q.zone === 'note') this.o.mod(j, 0, 0.12); return }
    const q = this.at(x, y); if (!q) return; F.zone = 'note'; const m = kd === 'keys' ? this.fix(q.m) : q.m; F.m = q.m; F.v = kd === 'keys' ? 0.45 + 0.55 * this.yv(q, y) : kd === 'wind' ? 1 - 0.55 * this.yv(q, y) : kd === 'bow' ? (this.bow.id >= 0 ? this.bowVel() : 0.72) : 0.8
    const leg = SPEC[c.inst].mono === true && [...this.f].some(([j, g]) => j !== k && g.zone === 'note'); this.sendDown(k, m, F.v, 0, leg)
  }
  move(k: number, pts: [number, number, number][]) {
    const F = this.f.get(k); if (!F) return; const kd = this.kind, c = this.c
    for (const [x, y, t] of pts) {
      const px = F.x, py = F.y, dt = max(1, t - F.t); F.x = x; F.y = y; F.t = t
      if (F.zone === 'str') { const v = this.crowdVel(abs(y - py) / dt); for (let j = 0; j < 6; j++) { const i = y > py ? 5 - j : j, s = this.strY(i); if ((py < s && y >= s) || (py > s && y <= s)) if (F.m === i) F.m = -1; else this.pluck(i, v, y > py ? -1 : 1) } continue }
      if (F.zone === 'bow') { const b = this.bow, sp = hypot(x - px, y - py) / dt; b.sp += (min(2, sp) - b.sp) * min(1, dt / 45); b.t = performance.now(); const d = Math.sign(y - py) || Math.sign(x - px); if (d && b.dir && d !== b.dir && b.sp > 0.1) this.restroke(); if (d) b.dir = d; this.bowOut(); continue }
      if (kd === 'kit' || kd === 'guitar' && !c.solo) continue
      const q = this.at(x, y); if (!q) continue
      if (q.m !== F.m) { F.m = q.m; F.ox = x; F.oy = y; if (F.zone === '') F.zone = 'note'; const m = kd === 'keys' ? this.fix(q.m) : q.m; if (kd === 'wind') F.v = 1 - 0.55 * this.yv(q, y); if (kd === 'keys' && this.glow.get(m) && this.held(m, k)) continue; this.sendDown(k, m, F.v, 0, SPEC[c.inst].mono === true && kd !== 'keys'); continue }
      // Rung ngón, nhấn dây, thổi mạnh nhẹ
      if (kd === 'wind') { F.v = 1 - 0.55 * this.yv(q, y); this.o.mod(k, clamp((x - F.ox) / q.w, -0.5, 0.5) * 0.9, F.v) } else if (kd === 'bow') this.o.mod(k, clamp((x - F.ox) / q.w, -0.5, 0.5) * 0.9, this.bow.id >= 0 ? this.bowVel() : clamp(0.72 + (F.oy - y) / q.h * 0.4, 0.3, 1)); else if (kd === 'tranh') this.o.mod(k, clamp((abs(y - F.oy) - 10) / (this.H * 0.3), 0, 1) * 2, F.v); else if (kd === 'guitar' || kd === 'bass') this.o.mod(k, clamp((abs(y - F.oy) - 8) / q.h, 0, 1) * 1, F.v)
    }
  }
  private held(m: number, k: number) { for (const [j, g] of this.f) if (j !== k && g.zone === 'note' && this.fix(g.m) === m) return true; return false }
  up(k: number) { const F = this.f.get(k); if (!F) return; this.f.delete(k); if (F.zone === 'chord') this.grab = null; if (F.zone === 'bow') { this.bow.id = -1; let any = false; for (const [j, q] of this.f) if (q.zone === 'note') { any = true; this.o.mod(j, 0, 0.72) } if (!any) this.o.up(BOW) } if (F.zone === 'note') this.o.up(k) }
  /** Kéo vĩ mà tay trái không bấm: vang tiếp nốt vừa rồi. */
  private bowVel() { return clamp(0.08 + this.bow.sp * 1.15, 0.05, 1) }
  private bowOut() { const v = this.bowVel(); let any = false; for (const [j, q] of this.f) if (q.zone === 'note') { any = true; this.o.mod(j, 0, v) } if (!any && this.lastM && v > 0.15) { if (!this.solo) { this.solo = true; this.sendDown(BOW, this.lastM, v, 0, false) } else this.o.mod(BOW, 0, v) } else if (any && this.solo) { this.solo = false; this.o.up(BOW) } }
  private solo = false
  private restroke() { for (const [j, q] of this.f) if (q.zone === 'note') { this.sendDown(j, q.m, max(0.4, this.bowVel()), 0, false); return } if (this.solo) this.sendDown(BOW, this.lastM, max(0.4, this.bowVel()), 0, false) }
  /** Vĩ đứng yên thì tiếng nhỏ dần. Gọi mỗi khung hình. */
  tick() { const b = this.bow; if (b.id < 0) { this.solo = false; return } if (performance.now() - b.t > 60 && b.sp > 0.01) { b.sp *= 0.8; if (b.sp < 0.06) { b.sp = 0; if (this.solo) { this.solo = false; this.o.up(BOW) } } this.bowOut() } }
  private near(y: number) { let b = 0; for (let i = 1; i < 6; i++) if (abs(this.strY(i) - y) < abs(this.strY(b) - y)) b = i; return b }
  private pluck(i: number, v: number, dir: number) { const m = strumNotes(this.chord(), this.c.key)[i]; if (m < 0) return; this.ring[i] = performance.now(); this.o.hit(m, v, dir) }
  private piece(x: number, y: number) { let b = -1, r = 9e9; KIT[this.c.inst as 'drums'].forEach((p, i) => { const R = p.r * this.H * 1.06; if (hypot(x - p.x * this.W, y - p.y * this.H) < R && R < r) { r = R; b = i } }); return b }

  /** Chỗ của một nốt trên mặt đàn, để vẽ vòng gợi ý. Ngoài tầm thì dời quãng tám. */
  locate(m: number) { for (const d of [0, 12, -12, 24, -24, 36, -36]) { const c = this.cells.find((c) => c.m === m + d); if (c) return { x: c.x + c.w / 2, y: this.kind === 'keys' ? c.y + c.h * (c.black ? 0.7 : 0.8) : c.y + c.h * (this.kind === 'tranh' ? 0.55 : 0.5), r: min(c.w, c.h) * 0.36 } } return null }
  draw(g: CanvasRenderingContext2D, cues: { m: number; d: number }[]) {
    const { W, H, c } = this, now = performance.now(), kd = this.kind, tones = c.chord ? chordTones(c.chord, c.key) : [], hot = (m: number) => clamp(1 - (now - (this.glow.get(m) ?? -9e9)) / 260, 0, 1), down = new Set([...this.f.values()].filter((f) => f.zone === 'note').map((f) => (kd === 'keys' ? this.fix(f.m) : f.m)))
    g.clearRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'
    const F = (s: number, w = 800) => (g.font = `${w} ${Math.round(s)}px 'Baloo 2', sans-serif`), rr = (x: number, y: number, w: number, h: number, r: number, f: string, st = '') => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = f; g.fill(); if (st) { g.strokeStyle = st; g.stroke() } }
    if (kd === 'keys') {
      const wood = g.createLinearGradient(0, 0, 0, H); wood.addColorStop(0, '#3a1f14'); wood.addColorStop(1, '#6a3a22'); g.fillStyle = wood; g.fillRect(0, 0, W, H)
      for (const q of [...this.cells].sort((a, b) => Number(!!a.black) - Number(!!b.black))) { const on = down.has(q.m), sc = inScale(q.m, c.key, c.mode), dim = c.lock && !sc, r = min(8, q.w * 0.2); g.lineWidth = 2
        if (q.black) { rr(q.x, q.y - 4, q.w, q.h + 4, r, D); rr(q.x + 3, q.y - 4, q.w - 6, q.h - (on ? 2 : 8), r, on ? c.color : dim ? '#4a4358' : '#352c4a') } else { rr(q.x + 1, q.y - 4, q.w - 2, q.h + 2, r, '#c9bda6'); rr(q.x + 1, q.y - 4, q.w - 2, q.h - (on ? 2 : 8), r, on ? c.color : dim ? '#cfc6b6' : '#fffaf0') }
        if (sc && !q.black) { const t = tones.includes(q.m % 12); if (t) { g.fillStyle = '#ffb61e'; g.beginPath(); g.arc(q.x + q.w / 2, q.y + q.h - 46, 6, 0, 7); g.fill() } g.fillStyle = D; F(min(15, q.w * 0.4)); g.fillText(c.name(q.m), q.x + q.w / 2, q.y + q.h - 25); if (q.m % 12 === c.key) { F(11, 700); g.fillText(String(floor(q.m / 12) - 1), q.x + q.w / 2, q.y + q.h - 64) } } else if (sc && tones.includes(q.m % 12)) { g.fillStyle = '#ffb61e'; g.beginPath(); g.arc(q.x + q.w / 2, q.y + q.h - 18, 5, 0, 7); g.fill() } }
    } else if (kd === 'kit') {
      KIT[c.inst as 'drums'].map((p, i) => ({ p, i })).sort((a, b) => b.p.r - a.p.r).forEach(({ p, i }) => { const h = hot(i), R = p.r * H * (1 - h * 0.05), x = p.x * W, y = p.y * H, cym = c.inst === 'drums' ? [3, 4, 7, 8, 9].includes(i) : i === 4 || i === 5, wood = c.inst === 'hoi' ? i === 2 || i === 3 || i === 6 : i === 2; g.lineWidth = 5
        const gr = g.createRadialGradient(x, y, R * 0.1, x, y, R); if (cym) { gr.addColorStop(0, '#fff0b0'); gr.addColorStop(0.3, '#e8b03c'); gr.addColorStop(1, '#c98a20') } else if (wood) { gr.addColorStop(0, '#e08a50'); gr.addColorStop(1, '#a8522a') } else { gr.addColorStop(0, '#fffdf4'); gr.addColorStop(1, c.inst === 'hoi' ? '#ecd6a4' : '#e6dccb') } g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = gr; g.fill(); g.strokeStyle = cym || wood ? D : c.inst === 'hoi' ? '#c8322a' : c.color; g.stroke()
        if (cym) { g.lineWidth = 1.5; g.strokeStyle = 'rgba(110,66,10,.5)'; for (const k of [0.45, 0.65, 0.84]) { g.beginPath(); g.arc(x, y, R * k, 0, 7); g.stroke() } } if (h) { g.fillStyle = `rgba(255,182,30,${h * 0.6})`; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill() } g.fillStyle = D; F(min(16, R * 0.34)); g.fillText(c.t(p.n), x, c.inst === 'hoi' && i === 1 ? y + R * 0.81 : y) })
    } else if (kd === 'guitar' && !c.solo) {
      const cur = this.chord(), cw = this.chordW; g.fillStyle = '#b87038'; g.fillRect(cw, 0, W - cw, H); g.strokeStyle = 'rgba(90,44,16,.35)'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(cw, H * (i / 8)); g.bezierCurveTo(cw + (W - cw) * 0.3, H * (i / 8) + 9, cw + (W - cw) * 0.6, H * (i / 8) - 12, W, H * (i / 8) + 4); g.stroke() } g.fillStyle = '#2a1410'; g.beginPath(); g.arc(cw + (W - cw) * 0.5, H / 2, H * 0.36, 0, 7); g.fill(); g.strokeStyle = '#ffdf90'; g.lineWidth = 5; g.stroke()
      for (const q of this.chordCells()) { const on = cur.r === q.c.r && cur.q === q.c.q; rr(q.x + 4, q.y + 4, q.w - 8, q.h - 8, 12, on ? '#ffb61e' : '#4a3568'); g.fillStyle = on ? D : CR; F(min(27, q.h * 0.46)); g.fillText(chordName(q.c, c.key), q.x + q.w / 2, q.y + q.h / 2 + 2) }
      for (let i = 0; i < 6; i++) { const y = this.strY(i), a = now - this.ring[i], A = a < 700 ? (1 - a / 700) * 5 : 0; g.strokeStyle = i < 3 ? '#e8c880' : '#f6f2ea'; g.lineWidth = 5.4 - i * 0.7; g.beginPath(); for (let x = cw; x <= W; x += 14) { const Y = y + Math.sin(((x - cw) / (W - cw)) * Math.PI) * Math.sin(a * 0.09) * A; x === cw ? g.moveTo(x, Y) : g.lineTo(x, Y) } g.lineTo(W, y); g.stroke() }
    } else if (kd === 'tranh') {
      g.fillStyle = '#a8622e'; g.fillRect(0, 0, W, H); g.fillStyle = '#7a3e1a'; g.fillRect(0, 0, W, H * 0.1); g.fillRect(0, H * 0.9, W, H * 0.1)
      this.cells.forEach((q, i) => { const x = q.x + q.w / 2, h = hot(q.m), on = down.has(q.m), root = q.m % 12 === c.key, by = H * (0.22 + (i / this.cells.length) * 0.16); g.fillStyle = `rgba(255,214,120,${on ? 0.4 : h * 0.35 + (tones.includes(q.m % 12) ? 0.14 : 0)})`; g.fillRect(q.x, 0, q.w, H); g.strokeStyle = root ? '#ffd24a' : '#fff6e0'; g.lineWidth = 3.4 - i * 0.11; g.beginPath(); g.moveTo(x, 0); const A = h * 5 * Math.sin(now * 0.09); g.quadraticCurveTo(x + A * 2, H / 2, x, H * 0.9); g.stroke(); g.fillStyle = CR; g.beginPath(); g.moveTo(x - 8, by + 14); g.lineTo(x, by - 4); g.lineTo(x + 8, by + 14); g.fill(); F(min(14, q.w * 0.4)); g.fillStyle = CR; g.fillText(c.name(q.m), x, H * 0.95) })
    } else {
      const w1 = this.bowX, str = kd === 'bow' || kd === 'bass' || kd === 'guitar'; g.fillStyle = str ? '#3a2030' : '#2a2148'; g.fillRect(0, 0, W, H)
      for (const q of this.cells) { const on = down.has(q.m), root = q.m % 12 === c.key, t = tones.includes(q.m % 12), h = hot(q.m); g.lineWidth = 3; rr(q.x + 3, q.y + 3, q.w - 6, q.h - 6, 12, on ? c.color : root ? '#7a5a2a' : t ? '#5a467e' : str ? '#57323e' : '#403464', t ? '#ffb61e' : ''); if (kd === 'wind' && !on) { const gr = g.createLinearGradient(0, q.y, 0, q.y + q.h); gr.addColorStop(0, 'rgba(255,244,220,.22)'); gr.addColorStop(1, 'rgba(255,244,220,0)'); rr(q.x + 3, q.y + 3, q.w - 6, q.h - 6, 12, gr as any) } if (h && !on) rr(q.x + 3, q.y + 3, q.w - 6, q.h - 6, 12, `rgba(255,244,220,${h * 0.3})`); if (str) { g.strokeStyle = `rgba(255,236,200,.55)`; g.lineWidth = 2; g.beginPath(); g.moveTo(q.x, q.y + q.h * 0.78); g.lineTo(q.x + q.w, q.y + q.h * 0.78 + (on ? Math.sin(now * 0.09) * 2 : 0)); g.stroke() } g.fillStyle = on ? D : CR; F(min(22, q.w * 0.38, q.h * 0.42)); g.fillText(c.name(q.m), q.x + q.w / 2, q.y + q.h * 0.46) }
      if (kd === 'bow') { const x = w1 + 6, w = W - w1 - 10; rr(x, 3, w, H - 6, 14, '#5a3420', '#e8b04a'); g.fillStyle = 'rgba(255,244,220,.8)'; F(16); const a = this.f.get(this.bow.id); if (a) { g.save(); g.translate(x + w / 2, a.y); g.fillStyle = '#ffe9b8'; g.fillRect(-w / 2 + 8, -5, w - 16, 10); g.restore(); rr(x + 8, H - 16 - (H - 40) * min(1, this.bow.sp), 8, (H - 40) * min(1, this.bow.sp), 4, '#ffb61e') } else { g.fillText(c.t('Kéo vĩ'), x + w / 2, H / 2 - 14); F(13, 700); g.fillText(c.t('lên xuống'), x + w / 2, H / 2 + 8); g.strokeStyle = 'rgba(255,244,220,.6)'; g.lineWidth = 4; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + w / 2 - 10, H / 2 + s * 52); g.lineTo(x + w / 2, H / 2 + s * 64); g.lineTo(x + w / 2 + 10, H / 2 + s * 52); g.stroke() } } }
    }
    // Vòng gợi ý của bài mẫu: khép lại vừa khít là lúc bấm
    for (const q of cues) { const p = this.locate(q.m); if (!p) continue; const k = clamp(q.d, -0.2, 2), near = clamp(1 - k / 2, 0, 1); g.globalAlpha = 0.25 + near * 0.75; g.lineWidth = 4 + near * 2; g.strokeStyle = D; g.beginPath(); g.arc(p.x, p.y, p.r + max(0, k) * 30 + 2.5, 0, 7); g.stroke(); g.strokeStyle = k <= 0.08 ? '#7be05a' : '#ff4fa0'; g.beginPath(); g.arc(p.x, p.y, p.r + max(0, k) * 30, 0, 7); g.stroke(); if (k < 0.5) { g.fillStyle = k <= 0.08 ? 'rgba(123,224,90,.6)' : 'rgba(255,79,160,.35)'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill() } g.globalAlpha = 1 }
    if ([...this.f.values()].some((f) => f.zone === 'str')) for (const f of this.f.values()) if (f.zone === 'str') { g.fillStyle = 'rgba(255,79,160,.7)'; g.beginPath(); g.arc(f.x, f.y, 14, 0, 7); g.fill() }
  }
}
export const BOW = -77

/** Gói gửi máy chủ: danh sách nốt đang giữ và vài cú gảy gần nhất. Rớt gói nào thì gói sau bù, không mất nốt cũng không treo nốt. */
export class Link {
  private id = Date.now(); private v = new Map<number, { id: number; m: number; v: number; x: number; at: number; leg: boolean; sus?: boolean }>(); private h: [number, number, number, number, number][] = []; private c: [number, string, any, number][] = []; private last = 0; private timer = 0; private late = 0; inst: Inst = 'piano'; pedal = false
  /** Loa của chính điện thoại này. */
  local: { on(id: number, m: number, v: number, x: number, leg: boolean): void; hit(m: number, v: number): void; mod(id: number, x: number, v: number): void; off(id: number): void } | null = null
  constructor(private raw: (d: any) => void) { this.timer = window.setInterval(() => { const n = performance.now(); if (n - this.last > 190 && (this.v.size || n - this.late < 700)) this.flush() }, 60) }
  flush() { const n = performance.now(); this.last = n; clearTimeout(this.wait); this.wait = 0; this.h = this.h.filter((q) => n - q[3] < 500); this.c = this.c.filter((q) => n - q[3] < 1500); this.raw({ i: this.inst, v: [...this.v.values()].map((q) => [q.id, q.m, r2(q.v), r2(q.x), Math.round(n - q.at), q.leg ? 1 : 0, q.sus ? 1 : 0]), h: this.h.map((q) => [q[0], q[1], r2(q[2]), Math.round(n - q[3]), 0, q[4]]), c: this.c.map((q) => [q[0], q[1], q[2], Math.round(n - q[3])]) }) }
  private wait = 0; private batch = false
  /** Đổi độ mạnh, rung: gộp lại tối đa 40 gói mỗi giây. */
  private soon() { this.late = performance.now(); if (!this.wait) this.wait = window.setTimeout(() => this.flush(), max(0, 25 - (performance.now() - this.last))) }
  private now() { this.late = performance.now(); if (!this.batch) this.flush() }
  /** Một lần vuốt qua nhiều dây chỉ gửi một gói. */
  group(f: () => void) { this.batch = true; const l = this.late; this.late = 0; f(); this.batch = false; if (this.late && !this.wait) this.flush(); else if (!this.late) this.late = l }
  down(k: number, m: number, v: number, x: number, leg: boolean) { const mono = SPEC[this.inst].mono; for (const [j, q] of this.v) if (j === k || mono || (q.sus && q.m === m)) { this.v.delete(j); this.local?.off(q.id) } const id = ++this.id; this.v.set(k, { id, m, v, x, at: performance.now(), leg }); this.local?.on(id, m, v, x, leg); clearTimeout(this.wait); this.wait = 0; this.now() }
  mod(k: number, x: number, v: number) { const q = this.v.get(k); if (!q || (abs(q.x - x) < 0.02 && abs(q.v - v) < 0.03)) return; q.x = x; q.v = v; this.local?.mod(q.id, x, v); this.soon() }
  up(k: number) { const q = this.v.get(k); if (!q) return; this.v.delete(k); if (this.pedal && this.inst === 'piano') { q.sus = true; this.v.set(1e6 + q.id, q); const s = [...this.v].filter(([, x]) => x.sus); if (s.length > 9) { this.v.delete(s[0][0]); this.local?.off(s[0][1].id) } } else this.local?.off(q.id); clearTimeout(this.wait); this.wait = 0; this.now() }
  setPedal(on: boolean) { this.pedal = on; if (!on) { for (const [j, q] of this.v) if (q.sus) { this.v.delete(j); this.local?.off(q.id) } this.now() } }
  hit(m: number, v: number, dir = 0) { this.h.push([++this.id, m, v, performance.now(), dir]); if (this.h.length > 14) this.h.shift(); this.local?.hit(m, v); clearTimeout(this.wait); this.wait = 0; this.now() }
  cmd(k: string, v: any = 0) { this.c.push([++this.id, k, v, performance.now()]); if (this.c.length > 6) this.c.shift(); this.late = performance.now(); this.flush() }
  clear() { for (const q of this.v.values()) this.local?.off(q.id); if (this.v.size) { this.v.clear(); this.now() } }
  stop() { this.clear(); clearInterval(this.timer); clearTimeout(this.wait) }
}
const r2 = (v: number) => Math.round(v * 100) / 100
