import { clamp, damp, EventLog, msg, rng, round, shuffle, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { CLS, PERKS, type Perk } from './kit'
import { at, build, H, MISSIONS, randomMission, solid, T, THP, type Boss, type Foe, type Mission, type World } from './world'

export type Wp = 'smg' | 'shotgun' | 'rocket' | 'sword' | 'rail' | 'nade'
export interface Pl { id: string; c: number; x: number; y: number; f: 1 | -1; a: number; hp: number; max: number; sp: number; g: boolean; mv: number; wall: number; swing: number; /** Giây còn lại của cú đá. */ kick: number; dash: number; /** Gục: giây còn lại chờ cứu. */ down: number; rev: number; /** Đang ngồi bóng bay về đội. */ bub: number; inv: number; beam: number; pet: number }
export interface En { id: number; k: Foe | Boss | 'ally'; x: number; y: number; f: 1 | -1; a: number; hp: number; max: number; st: number; mv: number; /** Trùm: 0 thường, 1 báo hiệu, 2 ra đòn, 3 choáng. */ s: number; ph: number }
export interface Sh { id: number; x: number; y: number; a: number; k: Wp | 'b' | 's' | 'lob' | 'wave' | 'melon' | 'corn' | 'pea' }
export interface It { id: number; k: 'cage' | 'gen' | 'crate'; x: number; y: number; hp: number }
export interface RaidGame { mission: number; seed: number; hard: number; phase: 'pick' | 'play' | 'camp' | 'clear' | 'fail' | 'over'; t: number; clock: number; ver: number; cut: string; p: Pl[]; e: En[]; sh: Sh[]; it: It[]; cx: number; cy: number; hearts: number; saved: number; cages: number; kills: Record<string, number>; camp: number; goal: { x: number; y: number; k: 'gen' | 'go' | 'boss' | 'hold' }; left: number; /** Số quân tiếp viện còn phải dẹp. */ hold: number; chase: number; boss: number; arena: [number, number] | null; ready: string[]; note: Text; ev: GameEvent[] }
interface In { mx: number; my: number; ax: number; ay: number; fire: boolean; j: number; s: number; k: number; c?: number; ok?: boolean; pk?: number; seen: { j: number; s: number; k: number } }
interface PB { vx: number; vy: number; cd: number; jumps: number; coy: number; far: number; perks: Perk[]; offer: Perk[]; plan: In; think: number; stuck: number; bx: number; by: number; pcd: number; kcd: number; hits: Set<number>; dig: number }
interface EB { vx: number; vy: number; cd: number; warn: number; burst: number; home: number; n: number; sx: number; life: number; tgt: string; jx: number }
interface SB { vx: number; vy: number; own: string; dmg: number; life: number; foe: boolean; boom: number; hit?: Set<number>; ref?: boolean }
const blank = (): In => ({ mx: 0, my: 0, ax: 0, ay: 0, fire: false, j: 0, s: 0, k: 0, seen: { j: 0, s: 0, k: 0 } })
const PW = 0.36, PH = 1.5, G = 38, HX = 19
export const EH: Record<string, [number, number, number]> = { grunt: [0.38, 1.6, 6], shield: [0.42, 1.6, 9], bomber: [0.4, 1.2, 4], sniper: [0.35, 1.8, 6], heavy: [0.8, 2.1, 42], bee: [0.45, 0.8, 6], turret: [0.45, 0.95, 14], hound: [0.45, 0.95, 5], drill: [1.4, 3.3, 420], queen: [1.4, 2.2, 440], crab: [1.8, 2.8, 620], king: [1.5, 4.6, 900], ally: [0.45, 0.95, 20] }
export const isBoss = (k: string): k is Boss => k === 'drill' || k === 'queen' || k === 'crab' || k === 'king'
export const missionOf = (s: { mission: number; seed: number }): Mission => (s.mission ? MISSIONS[s.mission - 1] : randomMission(s.seed))
export const worldOf = (s: { mission: number; seed: number; hard: number }) => build(missionOf(s), s.mission ? 0 : s.seed, s.hard)

export class RaidSim implements GameHost<RaidGame> {
  state: RaidGame; w: World
  private ev = new EventLog(); private r: Rng; private inp = new Map<string, In>(); private off = new Set<string>(); private pb = new Map<string, PB>(); private eb = new Map<number, EB>(); private sb = new Map<number, SB>()
  private hp = new Map<number, number>(); private bits: Uint8Array; private dirty = false; private loose: [number, number][] = []; private looseT = 0; private ids = 0; private gi = 0; private asleep: { k: string; x: number; y: number }[]; private genId = new Map<number, number>(); private ended = false; private skill: number; private diff: number; private lost = 0; private camps: boolean[]; private bossIn = false
  constructor(private ctx: HostCtx) {
    const o = ctx.options, P = ctx.players; this.r = rng(ctx.seed); this.skill = { easy: 0.35, mid: 0.6, hard: 0.85, night: 0.9 }[o.level ?? 'mid'] ?? 0.6; const hard = { easy: 0, mid: 1, hard: 2, night: 3 }[o.level ?? 'mid'] ?? 1
    this.diff = [0.75, 1, 1.25, 1.6][hard] * (1 + 0.2 * (P.length - 1))
    const s0 = { mission: o.mode === 'rand' ? 0 : clamp(Number(o.mission) || 1, 1, MISSIONS.length), seed: ctx.seed, hard: Math.min(2, hard) }; this.w = worldOf(s0)
    this.bits = new Uint8Array(Math.ceil(this.w.c.length / 8)); this.asleep = []; this.camps = this.w.camps.map((_, i) => i === 0)
    for (const p of P) { this.inp.set(p.id, blank()); if (!p.online) this.off.add(p.id) }
    const c = this.w.camps[0]
    this.state = { ...s0, phase: 'pick', t: 25, clock: 0, ver: 0, cut: '', p: P.map((p, i) => { const k = i % CLS.length; this.pb.set(p.id, { vx: 0, vy: 0, cd: 0, jumps: 0, coy: 0, far: 0, perks: [], offer: [], plan: blank(), think: this.r() * 0.3, stuck: 0, bx: 0, by: 0, pcd: 0, kcd: 0, hits: new Set(), dig: 0 }); return { id: p.id, c: k, x: c.x - 2 + (i % 5) * 1.1, y: c.y, f: 1, a: 0, hp: o.life === 'one' ? 1 : CLS[k].hp, max: o.life === 'one' ? 1 : CLS[k].hp, sp: 2, g: true, mv: 0, wall: 0, swing: 0, kick: 0, dash: 0, down: 0, rev: 0, bub: 0, inv: 0, beam: 0, pet: 0 } }), e: [], sh: [], it: [], cx: c.x + 6, cy: c.y + 4, hearts: [10, 8, 6, 4][hard], saved: 0, cages: 0, kills: Object.fromEntries(P.map((p) => [p.id, 0])), camp: 0, goal: { x: 0, y: 0, k: 'go' }, left: 0, hold: 0, chase: -99, boss: 0, arena: null, ready: [], note: missionOf(s0).name, ev: this.ev.list }
    this.w.sp.forEach((q, i) => { if (q.k === 'cage' || q.k === 'gen' || q.k === 'crate') { const id = ++this.ids; if (q.k === 'gen') this.genId.set(i, id); if (q.k === 'cage') this.state.cages++; this.state.it.push({ id, k: q.k, x: q.x, y: q.y, hp: q.k === 'gen' ? 24 * this.diff : 1 }) } else this.asleep.push(q) })
    this.goal()
  }
  private bot(id: string) { return this.off.has(id) || !!this.ctx.players.find((p) => p.id === id)?.bot }
  private has(p: Pl, k: Perk) { return this.pb.get(p.id)!.perks.filter((q) => q === k).length }
  input(id: string, d: any) {
    const q = this.inp.get(id); if (!q || !d) return
    const n = (v: any) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0); q.mx = n(d.mx); q.my = n(d.my); q.ax = n(d.ax); q.ay = n(d.ay); q.fire = !!d.fire
    for (const k of ['j', 's', 'k'] as const) if (Number.isInteger(d[k])) { if (d[k] < q.seen[k]) q.seen[k] = 0; q[k] = Math.min(d[k], q.seen[k] + 2) }
    const p = this.state.p.find((v) => v.id === id)!
    if (this.state.phase === 'pick') { if (Number.isInteger(d.c) && CLS[d.c] && !this.state.ready.includes(id)) this.setClass(p, d.c); if (d.ok) this.ready(id) } else if (this.state.phase === 'camp' && Number.isInteger(d.pk) && d.pk >= this.state.camp * 10 && d.pk < this.state.camp * 10 + 3) this.choose(p, d.pk % 10)
  }
  private setClass(p: Pl, c: number) { p.c = c; p.hp = p.max = (this.ctx.options.life === 'one' ? 1 : CLS[c].hp) + this.has(p, 'hp') }
  /** Cứu được ai thì người đó vào thay mình, còn mình về nghỉ. Ưu tiên nghề cả đội chưa có. */
  private swap(p: Pl) { const all = CLS.map((_, i) => i).filter((i) => i !== p.c), rest = all.filter((i) => !this.state.p.some((q) => q.c === i)), L = rest.length ? rest : all, c = L[Math.floor(this.r() * L.length)]; this.setClass(p, c); p.beam = p.dash = 0; p.inv = Math.max(p.inv, 1); this.pb.get(p.id)!.cd = 0.15; this.ev.push('swap', { x: p.x, y: p.y + 1, a: p.id, b: CLS[c].name }) }
  private ready(id: string) { if (!this.state.ready.includes(id)) this.state.ready.push(id) }
  private choose(p: Pl, i: number) { const b = this.pb.get(p.id)!, k = b.offer[i]; if (!k || this.state.ready.includes(p.id)) return; b.perks.push(k); if (k === 'hp') { p.max++; p.hp = p.max } if (k === 'spec') p.sp++; if (k === 'pet') p.pet++; this.ready(p.id); this.ev.push('perk', { x: p.x, y: p.y + 1, a: p.id, b: k }) }
  setOnline(id: string, on: boolean) { on ? this.off.delete(id) : this.off.add(id); const q = this.inp.get(id); if (q) Object.assign(q, blank()) }
  snapshot() { const s = this.state, n = (q: { x: number }) => Math.abs(q.x - s.cx) < 30; return { ...s, e: s.e.filter(n), it: s.it.filter(n) } }
  hud(id: string) { const s = this.state, p = s.p.find((q) => q.id === id); if (!p) return {}; const b = this.pb.get(id)!; return { phase: s.phase, c: p.c, ok: s.ready.includes(id), t: Math.ceil(s.t), hp: p.hp, max: p.max, sp: p.sp, down: p.down > 0, bub: p.bub > 0, hearts: s.hearts, saved: s.saved, cages: s.cages, kills: s.kills[id], camp: s.camp, offer: s.phase === 'camp' ? b.offer : [], perks: b.perks } }

  // ---------- Đất đá ----------
  private wound(x: number, y: number, dmg: number, by = '') {
    const t = at(this.w, x, y); if (!THP[t] || y < 1) return false
    const i = y * this.w.W + x, h = (this.hp.get(i) ?? THP[t]) - dmg
    if (h > 0) { this.hp.set(i, h); return false }
    this.cut(x, y); this.ev.push('dig', { x: x + 0.5, y: y + 0.5, a: t }); if (t === T.tnt) this.fuse.push({ x: x + 0.5, y: y + 0.5, t: 0.08 + this.r() * 0.1, by }); this.loose.push([x, y]); return true
  }
  private fuse: { x: number; y: number; t: number; by: string }[] = []
  private cut(x: number, y: number) { const i = y * this.w.W + x; this.w.c[i] = 0; this.bits[i >> 3] |= 1 << (i & 7); this.hp.delete(i); this.dirty = true }
  /** Khối mất chân đỡ thì sập xuống. */
  private collapse() {
    const w = this.w, xs = this.loose.map((q) => q[0]), x0 = Math.max(0, Math.min(...xs) - 26), x1 = Math.min(w.W - 1, Math.max(...xs) + 26), n = x1 - x0 + 1, ok = new Uint8Array(n * H), st: number[] = []
    this.loose = []
    const hard = (x: number, y: number) => { const t = w.c[y * w.W + x]; return t > 0 && t !== T.acid }
    for (let y = 0; y < H; y++) for (let x = x0; x <= x1; x++) { const t = w.c[y * w.W + x]; if (hard(x, y) && (y === 0 || x === x0 || x === x1 || t === T.hover || t === T.gate)) { ok[y * n + x - x0] = 1; st.push(x, y) } }
    while (st.length) { const y = st.pop()!, x = st.pop()!; for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (a >= x0 && a <= x1 && b >= 0 && b < H && !ok[b * n + a - x0] && hard(a, b)) { ok[b * n + a - x0] = 1; st.push(a, b) } }
    const drop: [number, number, number][] = []
    for (let y = 1; y < H; y++) for (let x = x0; x <= x1; x++) if (!ok[y * n + x - x0] && hard(x, y)) { const t = w.c[y * w.W + x]; drop.push([x, y, t]); this.cut(x, y); if (t === T.tnt) this.fuse.push({ x: x + 0.5, y: y + 0.5, t: 0.4, by: '' }) }
    if (!drop.length) return
    this.ev.push('fall', { x: drop[0][0], y: drop[0][1], a: drop.slice(0, 60) })
    if (drop.length > 3) for (const e of [...this.state.e]) if (e.k !== 'ally' && drop.some(([x, y]) => Math.abs(x + 0.5 - e.x) < 0.9 && y >= e.y && y < e.y + 9)) this.hurtFoe(e, 8, '', 0)
  }
  private boom(x: number, y: number, r: number, dmg: number, own: string, foe: boolean) {
    this.ev.push('boom', { x: round(x), y: round(y), a: r })
    for (let b = Math.floor(y - r); b <= y + r; b++) for (let a = Math.floor(x - r); a <= x + r; a++) { const d = Math.hypot(a + 0.5 - x, b + 0.5 - y); if (d < r) this.wound(a, b, dmg * (1.3 - d / r), own) }
    if (!foe) { for (const e of [...this.state.e]) if (e.k !== 'ally') { const [w, h] = EH[e.k], d = Math.hypot(Math.max(0, Math.abs(e.x - x) - w), Math.max(0, Math.abs(e.y + h / 2 - y) - h / 2)); if (d < r) this.hurtFoe(e, dmg * (1.2 - d / r), own, x) } for (const i of this.state.it) if (i.k === 'gen' && Math.hypot(i.x - x, i.y + 1 - y) < r + 0.7) this.hurtGen(i, dmg) }
    else for (const p of this.state.p) if (Math.hypot(p.x - x, p.y + 0.7 - y) < r + 0.25) this.hurt(p, 1, x)
  }
  private hurtGen(i: It, dmg: number) { if (i.hp <= 0) return; i.hp -= dmg; this.ev.push('spark', { x: i.x, y: i.y + 1 }); if (i.hp <= 0) { this.boom(i.x, i.y + 1, 2.6, 5, '', false); this.ev.push('gen', { x: i.x, y: i.y + 1 }); this.state.it = this.state.it.filter((q) => q !== i); this.goal() } }
  private goal() {
    const s = this.state, w = this.w, front = Math.max(...s.p.map((p) => p.x), 0)
    while (this.gi < w.gates.length) {
      const g = w.gates[this.gi], left = g.gens.filter((q) => s.it.some((i) => i.id === this.genId.get(q))); s.left = left.length
      if (left.length) { const L = left.map((q) => s.it.find((i) => i.id === this.genId.get(q))!).sort((a, b) => Math.abs(a.x - front) - Math.abs(b.x - front))[0]; s.goal = { x: L.x, y: L.y + 1, k: 'gen' }; return }
      // Phá hết máy phát thì còi báo động: dẹp xong ba lượt tiếp viện cổng mới mở
      if (this.alarmed !== this.gi) { this.alarmed = this.gi; this.alarm = { left: 3, t: 1.2, clock: 0, ids: new Set() }; s.note = 'Báo động! Dẹp tiếp viện'; this.ev.push('siren', { x: s.cx, y: s.cy }) }
      if (this.alarm) { s.hold = Math.max(1, this.alarm.ids.size); const e = s.e.find((q) => this.alarm!.ids.has(q.id)); s.goal = e ? { x: e.x, y: e.y + 0.5, k: 'hold' } : { x: g.x - 3, y: g.y, k: 'hold' }; return }
      s.hold = 0
      for (let y = g.y; y < g.y + 5; y++) this.cut(g.x, y); this.ev.push('gate', { x: g.x + 0.5, y: g.y + 2 }); this.gi++
    }
    s.left = 0; s.goal = w.arena && s.boss >= 0 && !this.over ? { x: (w.arena.x0 + w.arena.x1) / 2, y: w.arena.y + 2, k: 'boss' } : { x: w.pad.x, y: w.pad.y, k: 'go' }
  }
  private over = false
  private alarmed = -1
  private alarm: { left: number; t: number; clock: number; ids: Set<number> } | null = null
  private siren(dt: number) {
    const a = this.alarm, s = this.state; if (!a) return
    a.clock += dt; for (const id of a.ids) if (!s.e.some((e) => e.id === id)) a.ids.delete(id)
    if (a.left > 0 && (a.t -= dt) <= 0 && a.ids.size < 3) { a.left--; a.t = 2.5; const n = 2 + s.hard + Math.floor(s.p.length / 2), foes = missionOf(s).foes.filter((k) => k !== 'turret' && k !== 'sniper'); for (let i = 0; i < n; i++) { const x = clamp(s.cx + (i % 2 ? 1 : -1) * (6 + this.r() * 8), 3, this.w.gates[this.gi].x - 1.5); let y = Math.min(H - 3, Math.floor(s.cy) + 9); while (y > 3 && solid(at(this.w, Math.floor(x), y))) y--; const e = this.spawn(foes[Math.floor(this.r() * foes.length)] ?? 'grunt', x, y); a.ids.add(e.id); this.ev.push('drop', { x, y }) } }
    if ((!a.left && !a.ids.size) || a.clock > 75) this.alarm = null
    this.goal()
  }
  private moved = false

  step(dt: number) {
    const s = this.state; if (s.phase === 'over') return
    if (s.phase === 'pick' || s.phase === 'camp') {
      s.t -= dt; for (const p of s.p) if (this.bot(p.id) && !s.ready.includes(p.id) && this.r() < dt * 1.5) s.phase === 'camp' ? this.choose(p, Math.floor(this.r() * 3)) : this.ready(p.id)
      if (s.t <= 0 || s.ready.length === s.p.length) { if (s.phase === 'camp') for (const p of s.p) this.choose(p, 0); s.phase = 'play'; s.t = 0; s.ready = []; s.note = missionOf(s).intro; this.ev.push('go') }
      return
    }
    s.t += dt
    if (s.phase !== 'play') { if (s.phase === 'clear') for (const p of s.p) { p.g = true; p.mv = 0 } if (s.t > 3.4) this.finish(); return }
    s.clock += dt; this.siren(dt); this.wake(); this.chase(dt)
    for (const p of s.p) this.hero(p, dt)
    for (const e of [...s.e]) if (Math.abs(e.x - s.cx) < 32) isBoss(e.k) ? this.chief(e, dt) : this.foe(e, dt)
    this.fly(dt); this.items()
    for (const f of [...this.fuse]) if ((f.t -= dt) <= 0) { this.fuse.splice(this.fuse.indexOf(f), 1); this.boom(f.x, f.y, 2.7, 6, f.by, false); for (const p of s.p) if (Math.hypot(p.x - f.x, p.y + 0.7 - f.y) < 2.2) this.hurt(p, 1, f.x) }
    if (this.loose.length && (this.looseT -= dt) <= 0) { this.looseT = 0.12; this.collapse() }
    if (this.dirty) { this.dirty = false; s.ver++; let o = ''; for (let i = 0; i < this.bits.length; i += 4096) o += String.fromCharCode(...this.bits.subarray(i, i + 4096)); s.cut = btoa(o) }
    this.camera(dt); this.squad(dt)
  }
  private camera(dt: number) {
    const s = this.state, up = s.p.filter((p) => !p.down && !p.bub), L = up.length ? up : s.p, x0 = Math.min(...L.map((p) => p.x)), x1 = Math.max(...L.map((p) => p.x)), y = L.reduce((a, p) => a + p.y, 0) / L.length, a = s.arena
    let tx = a ? (a[0] + a[1]) / 2 : (x1 - x0 > 26 ? x1 - 11 : (x0 + x1) / 2) + 2.5; if (s.chase > 0) tx = Math.max(tx, s.chase + 15)
    s.cx = damp(s.cx, clamp(tx, 16, this.w.W - 14), 3.2, dt); s.cy = damp(s.cy, clamp(y + 3.2, 7, H - 3), 3, dt)
  }
  private chase(dt: number) {
    const s = this.state, x = Math.max(...s.p.map((p) => (p.down ? 0 : p.x))), c = this.w.chase.find((q) => x > q.x0 + 6 && x < q.x1 + 6)
    if (!c) { if (s.chase > 0) this.ev.push('crush', { x: s.chase, a: 0 }); s.chase = -99; return }
    if (s.chase < 0) { s.chase = c.x0 - 12; this.ev.push('crush', { x: s.chase, y: 12, a: 1 }); s.note = 'Chạy mau!' }
    s.chase = Math.min(c.x1, s.chase + dt * (3.1 + this.skill * 1.2 + (x - s.chase > 24 ? 3 : 0)))
    for (let y = 1; y < H; y++) for (const q of [0, 1]) { const X = Math.floor(s.chase) + q; if (THP[at(this.w, X, y)]) { this.cut(X, y); if (this.r() < 0.2) this.ev.push('dig', { x: X + 0.5, y: y + 0.5, a: 1 }) } }
    for (const p of s.p) if (!p.bub && p.x < s.chase + 1.6) { if (p.down) this.balloon(p); else { this.hurt(p, 1, s.chase); p.x = s.chase + 1.8; const b = this.pb.get(p.id)!; b.vx = 13; b.vy = 12 } }
  }
  private wake() {
    const s = this.state, c = s.cx
    if (s.e.length < 34) { const go = this.asleep.filter((q) => Math.abs(q.x - c) < 27 && !isBoss(q.k)); if (go.length) { this.asleep = this.asleep.filter((q) => !go.includes(q)); for (const q of go) this.spawn(q.k as Foe, q.x, q.y) } }
    const A = this.w.arena; if (A && !this.bossIn && s.p.some((p) => !p.down && p.x > A.x0 + 5)) { this.bossIn = true; s.arena = [A.x0, A.x1]; const q = this.asleep.find((v) => isBoss(v.k))!; const e = this.spawn(q.k as Boss, A.x1 - 5, q.k === 'queen' ? A.y + 9 : q.k === 'crab' ? A.y + 1.8 : A.y); s.boss = 1; s.note = { drill: 'Máy Khoan Háu Đói', queen: 'Ong Chúa Sắt', crab: 'Cua Thép', king: 'Vua Rỉ' }[e.k as Boss]; this.ev.push('boss', { x: e.x, y: e.y }); for (const p of s.p) if (p.x < A.x0 + 1) this.balloon(p) }
    // Bỏ quân ở quá xa phía sau
    s.e = s.e.filter((e) => e.x > c - 48 || isBoss(e.k) || (this.eb.delete(e.id), false))
  }
  private spawn(k: Foe | Boss | 'ally', x: number, y: number): En {
    const h = EH[k][2] * (k === 'ally' ? 1 : isBoss(k) ? 0.62 * this.diff : 0.72 + this.diff * 0.28), e: En = { id: ++this.ids, k, x, y, f: -1, a: Math.PI, hp: h, max: h, st: 0, mv: 0, s: 0, ph: 0 }
    this.eb.set(e.id, { vx: 0, vy: 0, cd: 0.6 + this.r(), warn: 0, burst: 0, home: x, n: 0, sx: 0, life: 15, tgt: '', jx: 0 }); this.state.e.push(e); return e
  }
  /** Đẩy hộp (nửa rộng w, cao h) qua lưới. Trả về đụng tường bên nào. */
  private slide(o: { x: number; y: number }, v: { vx: number; vy: number }, w: number, h: number, dt: number, drop = false): { g: boolean; wall: number } {
    const W = this.w; let wall = 0, g = false
    const n = Math.max(1, Math.ceil((Math.max(Math.abs(v.vx), Math.abs(v.vy)) * dt) / 0.4))
    for (let k = 0; k < n; k++) {
      o.x += (v.vx * dt) / n; const sx = Math.sign(v.vx) || 0
      for (const d of sx ? [sx] : [1, -1]) { const X = Math.floor(o.x + d * w); for (let y = Math.floor(o.y + 0.05); y <= Math.floor(o.y + h - 0.05); y++) if (solid(at(W, X, y))) { if (y === Math.floor(o.y + 0.05) && g !== undefined && !solid(at(W, X, y + 1)) && !solid(at(W, X, y + 2)) && !solid(at(W, Math.floor(o.x), Math.floor(o.y + h) + 1)) && v.vy <= 0.1 && sx && this.stepUp(o, y)) break; o.x = d > 0 ? X - w - 0.001 : X + 1 + w + 0.001; v.vx = 0; wall = d; break } }
      const oy = o.y; o.y += (v.vy * dt) / n; const x0 = Math.floor(o.x - w + 0.03), x1 = Math.floor(o.x + w - 0.03)
      if (v.vy <= 0) { const y = Math.floor(o.y); for (let X = x0; X <= x1; X++) { const t = at(W, X, y); if (solid(t) || (t === T.plank && !drop && oy >= y + 1 - 0.02)) { o.y = y + 1; v.vy = 0; g = true; break } } }
      else { const y = Math.floor(o.y + h); for (let X = x0; X <= x1; X++) if (solid(at(W, X, y))) { o.y = y - h - 0.001; v.vy = 0; break } }
    }
    return { g, wall }
  }
  private stepUp(o: { y: number }, y: number) { if (o.y - y > 0.3 || y + 1 - o.y > 1.01) return false; o.y = y + 1; return true }
  private see(x0: number, y0: number, x1: number, y1: number) { const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d * 1.6); for (let i = 1; i < n; i++) if (solid(at(this.w, Math.floor(x0 + ((x1 - x0) * i) / n), Math.floor(y0 + ((y1 - y0) * i) / n)))) return false; return true }

  // ---------- Người chơi ----------
  private hero(p: Pl, dt: number) {
    const s = this.state, b = this.pb.get(p.id)!, C = CLS[p.c], bot = this.bot(p.id); p.inv = Math.max(0, p.inv - dt); p.swing = Math.max(0, p.swing - dt); p.kick = Math.max(0, p.kick - dt); b.kcd -= dt; p.dash = Math.max(0, p.dash - dt); b.cd -= dt; b.dig -= dt
    if (p.bub > 0) { const L = this.lead(p); p.bub = Math.max(0, p.bub - dt); p.x = damp(p.x, L.x - 0.6, 5, dt); p.y = damp(p.y, L.y + 2.4, 5, dt); if (!p.bub) { p.inv = 1.6; b.vx = b.vy = 0; let y = Math.floor(p.y); while (solid(at(this.w, Math.floor(p.x), y)) || solid(at(this.w, Math.floor(p.x), y + 1))) { y--; if (y < 2) { p.x = L.x; y = Math.floor(L.y + 0.01); break } } p.y = Math.min(p.y, y + 0.01) } return }
    if (p.down > 0) {
      b.vx = damp(b.vx, 0, 5, dt); b.vy -= G * dt; p.g = this.slide(p, b, PW, 0.8, dt).g; p.down -= dt
      const mate = s.p.find((q) => q !== p && !q.down && !q.bub && Math.hypot(q.x - p.x, q.y - p.y) < 1.6); p.rev = clamp(p.rev + (mate ? dt / 1.3 : -dt), 0, 1)
      if (p.rev >= 1) { p.down = p.rev = 0; p.hp = Math.min(2, p.max); p.inv = 2; this.ev.push('up', { x: p.x, y: p.y + 1 }) } else if (p.down <= 0) { p.down = 0.01; if (s.hearts > 0) { this.pay(); this.balloon(p) } }
      return
    }
    const i = bot ? this.brain(p, b, dt) : this.inp.get(p.id)!, jump = i.j > i.seen.j, spec = i.s > i.seen.s, kick = i.k > i.seen.k; i.seen = { j: i.j, s: i.s, k: i.k }
    if (Math.abs(i.mx) > 0.3) p.f = i.mx > 0 ? 1 : -1
    p.a = Math.hypot(i.mx, i.my) > 0.4 && Math.abs(i.my) > 0.35 ? Math.round(Math.atan2(-i.my, i.mx || p.f * 0.001) / (Math.PI / 4)) * (Math.PI / 4) : p.f > 0 ? 0 : Math.PI
    if (Math.hypot(i.ax, i.ay) > 0.3) { p.a = Math.atan2(-i.ay, i.ax); if (Math.abs(i.ax) > 0.15) p.f = i.ax > 0 ? 1 : -1 } else if (i.fire && !bot && Math.abs(i.my) <= 0.35) this.assist(p)
    if (p.beam > 0) { p.beam = Math.max(0, p.beam - dt); this.beam(p, b, dt) }
    const sp = 6.6 * (1 + 0.12 * this.has(p, 'swift')) * (p.beam > 0 ? 0.35 : 1)
    if (p.dash > 0) { b.vx = p.f * 26; b.vy = 0; for (let y = 0; y < 2; y++) for (const q of [0.5, 1.2]) this.wound(Math.floor(p.x + p.f * q), Math.floor(p.y + 0.1) + y, 9, p.id); for (const e of [...s.e]) if (e.k !== 'ally' && !b.hits.has(e.id) && Math.abs(e.x - p.x) < 1.2 + EH[e.k][0] && Math.abs(e.y + EH[e.k][1] / 2 - p.y - 0.7) < 1 + EH[e.k][1] / 2) { b.hits.add(e.id); this.hurtFoe(e, 12, p.id, p.x) } for (const g of s.it) if (g.k === 'gen' && !b.hits.has(-g.id) && Math.hypot(g.x - p.x, g.y - p.y) < 2) { b.hits.add(-g.id); this.hurtGen(g, 9) } } else b.vx = damp(b.vx, Math.abs(i.mx) > 0.2 ? i.mx * sp : 0, p.g ? 16 : 9, dt)
    b.coy = p.g ? 0.1 : b.coy - dt; if (p.g) b.jumps = this.has(p, 'jump')
    const drop = i.my > 0.6 && jump && p.g && at(this.w, Math.floor(p.x), Math.floor(p.y - 0.05)) === T.plank
    if (jump && !drop) { if (b.coy > 0) { b.vy = 14.4; b.coy = 0; this.ev.push('jump', { x: p.x, y: p.y }) } else if (p.wall) { b.vy = 13.2; b.vx = -p.wall * 5; this.ev.push('jump', { x: p.x, y: p.y }) } else if (b.jumps > 0) { b.jumps--; b.vy = 13; this.ev.push('jump', { x: p.x, y: p.y, a: 1 }) } }
    if (drop) p.y -= 0.1
    if (spec) this.special(p, b)
    if (i.fire && b.cd <= 0 && p.beam <= 0) this.shoot(p, b)
    if (kick && b.kcd <= 0 && p.beam <= 0) { b.kcd = 0.42; p.kick = 0.24; this.strike(p, 1.6, 3 * (1 + 0.25 * this.has(p, 'dmg')), 2.4, true) }
    if (p.pet && (b.pcd -= dt) <= 0) { const e = s.e.find((q) => q.k !== 'ally' && Math.hypot(q.x - p.x, q.y - p.y) < 9 && this.see(p.x, p.y + 2, q.x, q.y + 0.7)); if (e) { b.pcd = 0.55 / p.pet; this.fire('pea', p.x - p.f * 0.7, p.y + 2.1, Math.atan2(e.y + 0.6 - p.y - 2.1, e.x - p.x + p.f * 0.7), 22, 0.9, p.id, false) } else b.pcd = 0.2 }
    b.vy = Math.max(p.wall && b.vy < 0 ? -4 : -24, b.vy - G * dt); if (p.wall && !bot && i.my < -0.3 && b.vy < 6.2) b.vy = 6.2; const was = p.g, vy = b.vy, q = this.slide(p, b, PW, PH, dt, drop); p.g = q.g; p.wall = !q.g && q.wall && i.mx * q.wall > 0.3 ? q.wall : 0; p.mv = round(b.vx, 10); if (q.g && !was && vy < -8) this.ev.push('land', { x: p.x, y: p.y })
    const A = s.arena; p.x = clamp(p.x, Math.max(1.4, A ? A[0] : 0, s.cx - HX - 6), Math.min(this.w.W - 1.5, A ? A[1] : 1e9, s.cx + HX - 1)); p.y = Math.min(p.y, H + 1)
    if (at(this.w, Math.floor(p.x), Math.floor(p.y + 0.35)) === T.acid || p.y < 0.5) { this.hurt(p, 1, p.x); b.vy = 17; p.y = Math.max(p.y, 3.9) }
  }
  /** Bấm bắn mà không kéo thì nhắm giúp kẻ gần nhất ở phía đang nhìn. */
  private assist(p: Pl) {
    const C = CLS[p.c]; let best: number | null = null, m = C.melee ? 3 : 13
    for (const e of this.state.e) if (e.k !== 'ally') { const x = e.x - p.x, y = e.y + EH[e.k][1] / 2 - p.y - 0.72, d = Math.hypot(x, y); if (d < m && x * p.f > Math.abs(y) * 0.6 && this.see(p.x, p.y + 0.72, e.x, e.y + EH[e.k][1] / 2)) { m = d; best = Math.atan2(y, x) } }
    if (best !== null) p.a = best
  }
  private lead(p: Pl): Pl { const s = this.state, L = s.p.filter((q) => q !== p && !q.down && !q.bub); return L.sort((a, b) => Math.abs(a.x - s.cx) - Math.abs(b.x - s.cx))[0] ?? p }
  private balloon(p: Pl) { if (p.bub) return; p.down = 0; p.rev = 0; p.hp = Math.max(p.hp, p.max); p.bub = 1.5; this.ev.push('bub', { x: p.x, y: p.y + 1 }) }
  private pay() { this.state.hearts = Math.max(0, this.state.hearts - 1); this.lost++; this.ev.push('heart') }
  private shoot(p: Pl, b: PB) {
    const C = CLS[p.c], dm = C.dmg * (1 + 0.25 * this.has(p, 'dmg')); b.cd = C.cd / (1 + 0.2 * this.has(p, 'rate')); const ox = p.x + Math.cos(p.a) * 0.6, oy = p.y + 0.72 + Math.sin(p.a) * 0.6
    if (C.melee) { p.swing = 0.2; return this.strike(p, C.melee, dm, 1.6) }
    for (let k = 0; k < (C.n ?? 1); k++) { const a = p.a + (this.r() - 0.5) * 2 * (C.spread ?? 0) + (C.g && Math.abs(Math.sin(p.a)) < 0.1 ? Math.cos(p.a) * 0.45 : 0); this.fire(C.arm, ox, oy, a, C.v * (0.94 + this.r() * 0.12), dm, p.id, false, C.life ?? 1.3, (C.boom ?? 0) * (1 + 0.25 * this.has(p, 'blast'))) }
    if (!p.g) b.vy -= Math.sin(p.a) * (C.kick ?? 0) * 0.9; b.vx -= Math.cos(p.a) * (C.kick ?? 0) * 0.5; this.ev.push('shot', { x: ox, y: oy, a: C.arm, b: p.a })
  }
  /** Đòn cận chiến: đánh địch, đào đất, bật đạn ngược lại. */
  private strike(p: Pl, R: number, dm: number, dig: number, kick = false) {
    const ox = p.x + Math.cos(p.a) * 0.6, oy = p.y + 0.72 + Math.sin(p.a) * 0.6; this.ev.push('swing', { x: ox, y: oy })
    for (const e of [...this.state.e]) if (e.k !== 'ally' && Math.hypot(Math.max(0, Math.abs(e.x - ox) - EH[e.k][0]), Math.max(0, Math.abs(e.y + EH[e.k][1] / 2 - oy) - EH[e.k][1] / 2)) < R * 0.75) { this.hurtFoe(e, dm, p.id, p.x); const v = this.eb.get(e.id); if (kick && v && !isBoss(e.k) && e.k !== 'turret') { v.vx = p.f * 11; v.vy = 7; e.st = Math.max(e.st, 0.5) } }
    for (const g of this.state.it) if (g.k === 'gen' && Math.hypot(g.x - ox, g.y + 1 - oy) < R) this.hurtGen(g, dm)
    for (let k = 0; k < 3; k++) for (const h of [-0.5, 0.4]) this.wound(Math.floor(p.x + Math.cos(p.a) * (0.6 + k * 0.7) - Math.sin(p.a) * h), Math.floor(p.y + 0.72 + Math.sin(p.a) * (0.6 + k * 0.7) + Math.cos(p.a) * h), dig, p.id)
    for (const q of this.state.sh) { const x = this.sb.get(q.id)!; if (x.foe && Math.hypot(q.x - ox, q.y - oy) < R) { x.foe = false; x.vx *= -1.3; x.vy *= -0.6; x.dmg = 4; x.own = p.id; x.ref = true; this.ev.push('parry', { x: q.x, y: q.y }) } }
  }
  private special(p: Pl, b: PB) {
    if (p.sp < 1) return void this.ev.push('dry', { x: p.x, y: p.y + 1 })
    p.sp--; const k = CLS[p.c].arm, B = 1 + 0.25 * this.has(p, 'blast'), D = 1 + 0.25 * this.has(p, 'dmg'); this.ev.push('spec', { x: p.x, y: p.y + 1, a: p.id, b: CLS[p.c].sp })
    if (k === 'smg') this.fire('melon', p.x, p.y + 1, p.f > 0 ? 0.6 : Math.PI - 0.6, 13, 14 * D, p.id, false, 1.5, 4 * B)
    else if (k === 'shotgun') for (let i = 0; i < 10; i++) this.fire('corn', p.x, p.y + 1, Math.PI / 2 - p.f * (0.1 + i * 0.12), 9 + this.r() * 5, 5 * D, p.id, false, 0.7 + i * 0.09, 1.9 * B)
    else if (k === 'rocket') for (let i = 0; i < 8; i++) this.fire('melon', p.x + p.f * (2 + i * 1.5), Math.min(H + 6, p.y + 15 + i * 2.4), -Math.PI / 2, 13, 9 * D, p.id, false, 6, 2.7 * B)
    else if (k === 'sword') { p.dash = 0.4; p.inv = 0.7; b.hits.clear() } else if (k === 'rail') p.beam = 1.5
    else { const e = this.spawn('ally', p.x + p.f * 0.8, p.y); e.f = p.f; this.eb.get(e.id)!.tgt = p.id }
  }
  private beam(p: Pl, b: PB, dt: number) {
    const D = 1 + 0.25 * this.has(p, 'dmg'); if (b.dig > 0) return; b.dig = 0.07; const c = Math.cos(p.a), n = Math.sin(p.a)
    for (let d = 0.8; d < 15; d += 0.7) { const x = p.x + c * d, y = p.y + 0.72 + n * d; if (at(this.w, Math.floor(x), Math.floor(y)) === T.steel || at(this.w, Math.floor(x), Math.floor(y)) === T.hover) break; this.wound(Math.floor(x), Math.floor(y), 3, p.id); this.wound(Math.floor(x - n * 0.6), Math.floor(y + c * 0.6), 2, p.id); for (const e of [...this.state.e]) if (e.k !== 'ally' && Math.abs(e.x - x) < EH[e.k][0] + 0.35 && y > e.y - 0.2 && y < e.y + EH[e.k][1] + 0.2) this.hurtFoe(e, 0.55 * D, p.id, p.x); for (const g of this.state.it) if (g.k === 'gen' && Math.hypot(g.x - x, g.y + 1 - y) < 0.8) this.hurtGen(g, 0.5 * D) }
    void dt
  }
  private hurt(p: Pl, n: number, from: number) {
    if (p.inv > 0 || p.down || p.bub || p.dash > 0 || this.state.phase !== 'play') return
    const b = this.pb.get(p.id)!; p.hp -= n; p.inv = 1.1; b.vx = (p.x >= from ? 1 : -1) * 6; b.vy = Math.max(b.vy, 6); this.ev.push('hurt', { x: p.x, y: p.y + 0.8, a: p.id }); this.ctx.vibrate(p.id, 70)
    if (this.has(p, 'thorn')) this.boom(p.x, p.y + 0.7, 1.9, 4 * this.has(p, 'thorn'), p.id, false)
    if (p.hp <= 0) { p.hp = 0; p.down = 11; p.rev = 0; p.beam = 0; this.ev.push('down', { x: p.x, y: p.y + 0.6, a: p.id }) }
  }
  private squad(dt: number) {
    const s = this.state
    if (s.p.every((p) => p.down > 0)) { // Cả đội gục: mất một tim, về trại gần nhất
      if (s.hearts <= 0) { s.phase = 'fail'; s.t = 0; s.note = 'Hết tim, rút quân!'; this.ev.push('fail'); return }
      this.pay(); let k = this.camps.lastIndexOf(true); const c = this.w.camps[k], A = this.w.arena, x = s.arena && A ? A.x0 + 2 : c.x, y = s.arena && A ? A.y : c.y
      s.p.forEach((p, i) => { Object.assign(p, { down: 0, rev: 0, hp: p.max, inv: 3, x: x + (i % 4) * 0.9, y, bub: 0 }); this.pb.get(p.id)!.vx = this.pb.get(p.id)!.vy = 0 }); s.sh = []; this.sb.clear(); s.chase = -99; if (!s.arena) { s.cx = x + 4; for (const e of s.e) if (e.k !== 'ally' && Math.abs(e.x - x) > 14) { this.asleep.push({ k: e.k, x: e.x, y: e.y }) } s.e = s.e.filter((e) => Math.abs(e.x - x) <= 14 && e.k !== 'ally') } s.note = 'Cả đội gục, thử lại từ trại'; this.ev.push('wipe'); return
    }
    for (const p of s.p) { const b = this.pb.get(p.id)!, off = p.x < s.cx - HX - 0.5 || Math.abs(p.y - s.cy) > 16; b.far = off && !p.bub ? b.far + dt : 0; if (b.far > (p.down ? 4 : 1.6)) { if (p.down) { if (s.hearts > 0) this.pay(); else continue } if (this.lead(p) !== p) this.balloon(p); b.far = 0 } }
    this.w.camps.forEach((c, i) => { if (!this.camps[i] && s.p.some((p) => !p.down && Math.abs(p.x - c.x) < 1.6 && Math.abs(p.y - c.y) < 3)) { this.camps[i] = true; s.camp = i; s.phase = 'camp'; s.t = 18; s.ready = []; for (const p of s.p) { const b = this.pb.get(p.id)!; b.offer = shuffle(this.r, (Object.keys(PERKS) as Perk[]).filter((k) => !((k === 'jump' || k === 'thorn' || k === 'regen') && b.perks.includes(k)) && !(k === 'blast' && !CLS[p.c].boom && p.c !== 1 && p.c !== 0))).slice(0, 3); if (p.down) { p.down = 0; p.rev = 0 } p.hp = p.max; p.sp = Math.max(p.sp, 2 + this.has(p, 'spec')) } this.ev.push('camp', { x: c.x, y: c.y }) } })
    const q = this.w.pad; if ((!this.w.arena || this.over) && s.p.some((p) => !p.down && Math.abs(p.x - q.x) < 2 && Math.abs(p.y - q.y) < 3)) { s.phase = 'clear'; s.t = 0; s.note = 'Lên máy bay, về thôi!'; this.ev.push('clear', { x: q.x, y: q.y }) }
  }
  private items() {
    const s = this.state
    for (const i of s.it) { const u = at(this.w, Math.floor(i.x), Math.floor(i.y - 0.02)); if (!solid(u) && u !== T.plank && i.y > 1) { i.y = Math.max(i.y - 0.14, Math.floor(i.y - 0.02)); if (i.k === 'gen') this.moved = true } else if (this.moved && i.k === 'gen') { this.moved = false; this.goal() }
      if (i.k === 'gen') continue
      const p = s.p.find((q) => !q.down && !q.bub && Math.abs(q.x - i.x) < 1.1 && Math.abs(q.y - i.y) < 1.5); if (!p) continue
      if (i.k === 'cage') { s.saved++; s.hearts++; if (this.ctx.options.swap !== 'off') this.swap(p); const lost = s.p.find((q) => q.down > 0); if (lost) this.balloon(lost); p.sp = Math.min(p.sp + 1, 3 + this.has(p, 'spec')); i.hp = 0; for (const q of s.p) if (!q.down && q.hp < q.max && (q === p || this.has(q, 'regen'))) q.hp++; this.ev.push('save', { x: i.x, y: i.y + 1, a: p.id }) } else { i.hp = 0; for (const q of s.p) if (!q.down) { q.sp = Math.min(q.sp + 1, 3 + this.has(q, 'spec')); q.hp = Math.min(q.max, q.hp + 1) } this.ev.push('get', { x: i.x, y: i.y + 0.6 }) } }
    if (s.it.some((i) => i.hp <= 0)) s.it = s.it.filter((i) => i.hp > 0)
  }

  // ---------- Đạn ----------
  private fire(k: Sh['k'], x: number, y: number, a: number, v: number, dmg: number, own: string, foe: boolean, life = 1.6, boom = 0) { const id = ++this.ids; this.state.sh.push({ id, x, y, a, k }); this.sb.set(id, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, own, dmg, life, foe, boom }) }
  private fly(dt: number) {
    const s = this.state
    for (const q of s.sh) {
      const x = this.sb.get(q.id)!, pierce = q.k === 'rail', L = Math.hypot(x.vx, x.vy), n = Math.max(1, Math.ceil((L * dt) / 0.45)); if (q.k === 'nade' || q.k === 'lob' || q.k === 'melon' || q.k === 'corn') x.vy -= 24 * dt
      x.life -= dt; q.a = Math.atan2(x.vy, x.vx); if (Math.abs(q.x - s.cx) > 30) x.life = -9
      if (x.life <= 0 && x.boom && x.life > -8) { this.boom(q.x, q.y, x.boom, x.dmg, x.own, x.foe); x.life = -9 }
      for (let i = 0; i < n && x.life > 0; i++) {
        q.x += (x.vx * dt) / n; q.y += (x.vy * dt) / n; const X = Math.floor(q.x), Y = Math.floor(q.y), t = at(this.w, X, Y)
        if (q.k === 'wave') { if (solid(t) || !solid(at(this.w, X, Y - 1))) x.life = -9; for (const p of s.p) if (Math.abs(p.x - q.x) < 0.7 && p.y < q.y + 0.6 && p.y > q.y - 1) this.hurt(p, 1, q.x); continue }
        if (solid(t)) { if (x.boom) { this.boom(q.x, q.y, x.boom, x.dmg, x.own, x.foe); x.life = -9 } else { const broke = this.wound(X, Y, x.foe ? 0.35 : pierce ? 4 : x.dmg * 0.9, x.own); this.ev.push('spark', { x: q.x, y: q.y }); if (!pierce || !broke) x.life = -9 } break }
        if (x.foe) { const p = s.p.find((v) => !v.down && !v.bub && Math.abs(v.x - q.x) < PW + 0.12 && q.y > v.y && q.y < v.y + PH); if (p && p.inv <= 0 && p.dash <= 0) { if (x.boom) this.boom(q.x, q.y, x.boom, x.dmg, '', true); else this.hurt(p, 1, q.x - x.vx); x.life = -9 } }
        else {
          const g = s.it.find((v) => v.k === 'gen' && Math.abs(v.x - q.x) < 0.7 && q.y > v.y && q.y < v.y + 2.1), e = s.e.find((v) => v.k !== 'ally' && Math.abs(v.x - q.x) < EH[v.k][0] + 0.1 && q.y > v.y - 0.1 && q.y < v.y + EH[v.k][1] + 0.1 && !x.hit?.has(v.id))
          if (g && !x.hit?.has(-g.id)) { if (x.boom) this.boom(q.x, q.y, x.boom, x.dmg, x.own, false); else this.hurtGen(g, x.dmg); if (pierce) (x.hit ??= new Set()).add(-g.id); else x.life = -9 }
          else if (e) { if (e.k === 'shield' && !x.boom && !pierce && e.f * x.vx < 0 && e.st <= 0) { this.ev.push('block', { x: q.x, y: q.y }); x.life = -9 } else if (x.boom) { this.boom(q.x, q.y, x.boom, x.dmg, x.own, false); x.life = -9 } else { this.hurtFoe(e, x.dmg, x.own, q.x - x.vx); if (pierce) (x.hit ??= new Set()).add(e.id); else x.life = -9 } }
        }
      }
    }
    s.sh = s.sh.filter((q) => this.sb.get(q.id)!.life > 0 || (this.sb.delete(q.id), false))
  }
  private hurtFoe(e: En, dmg: number, by: string, from: number) {
    if (e.hp <= 0) return
    const b = this.eb.get(e.id)!, boss = isBoss(e.k); if (boss && e.s === 3) dmg *= 1.6
    e.hp -= dmg; if (!boss && e.k !== 'heavy' && e.k !== 'turret') { b.vx += (e.x > from ? 1 : -1) * Math.min(5, dmg * 1.3); if (dmg > 2.5) e.st = 0.35 } if (b.warn < 0.1 && !b.tgt) b.warn = 0.1
    this.ev.push('hit', { x: e.x, y: e.y + EH[e.k][1] * 0.6, a: e.id })
    if (e.hp > 0) return
    this.state.e = this.state.e.filter((q) => q !== e); if (by in this.state.kills) this.state.kills[by]++
    this.ev.push('kill', { x: e.x, y: e.y + EH[e.k][1] / 2, a: e.k }); if (e.k === 'bomber') this.boom(e.x, e.y + 0.6, 2.2, 5, by, false)
    if (boss) { this.over = true; this.state.boss = 0; this.state.arena = null; this.state.note = 'Hạ trùm rồi! Ra bãi đáp'; for (const q of [...this.state.e]) if (q.k !== 'ally') this.hurtFoe(q, 999, '', 0); this.state.sh = this.state.sh.filter((q) => !this.sb.get(q.id)!.foe); this.ev.push('bossdie', { x: e.x, y: e.y + 1.5 }); this.goal() }
  }

  // ---------- Quân rỉ sét ----------
  private near(e: En, d: number, los = true): Pl | undefined { let best: Pl | undefined, m = d; for (const p of this.state.p) if (!p.down && !p.bub) { const q = Math.hypot(p.x - e.x, (p.y - e.y) * 1.2); if (q < m && (!los || this.see(e.x, e.y + EH[e.k][1] * 0.75, p.x, p.y + 0.8))) { m = q; best = p } } return best }
  private foe(e: En, dt: number) {
    const b = this.eb.get(e.id)!, [w, h] = EH[e.k], lv = this.skill; e.st = Math.max(0, e.st - dt); b.cd -= dt
    if (e.k === 'ally') { b.life -= dt; const t = this.state.e.filter((q) => q.k !== 'ally' && Math.hypot(q.x - e.x, q.y - e.y) < 12 && this.see(e.x, e.y + 0.8, q.x, q.y + EH[q.k][1] / 2)).sort((m, n) => Math.abs(m.x - e.x) - Math.abs(n.x - e.x))[0]; if (t) { e.a = Math.atan2(t.y + EH[t.k][1] / 2 - e.y - 0.8, t.x - e.x); e.f = t.x > e.x ? 1 : -1; if (b.cd <= 0) { b.cd = 0.16; this.fire('pea', e.x + Math.cos(e.a) * 0.6, e.y + 0.8 + Math.sin(e.a) * 0.6, e.a, 24, 1.3, b.tgt, false) } } b.vy -= G * dt; this.slide(e, b, w, h, dt); if (b.life <= 0) { this.state.e = this.state.e.filter((q) => q !== e); this.boom(e.x, e.y + 0.5, 2.2, 4, b.tgt, false) } return }
    const range = e.k === 'sniper' ? 17 : e.k === 'bee' ? 12 : 11.5, p = this.near(e, range), fly = e.k === 'bee'
    if (p) { if (!b.n) { b.n = 1; b.warn = 0.75 - lv * 0.4; this.ev.push('alert', { x: e.x, y: e.y + h, a: e.id }) } e.f = p.x > e.x ? 1 : -1 } else if (b.n && (b.jx += dt) > 4) { b.n = 0; b.jx = 0 }
    b.warn = Math.max(0, b.warn - dt); let go = 0; const ready = !!p && b.warn <= 0 && e.st <= 0
    const aim = () => { if (p) e.a = Math.atan2(p.y + 0.8 - e.y - h * 0.62, p.x - e.x) }
    if (e.k === 'grunt' || e.k === 'shield' || e.k === 'heavy') {
      if (!b.n) { go = Math.sin(this.state.clock * 0.7 + b.home) > 0.2 ? (Math.abs(e.x - b.home) > 3 ? Math.sign(b.home - e.x) : e.f) : 0; if (go) e.f = go > 0 ? 1 : -1 } else if (p) { const d = Math.abs(p.x - e.x); go = b.burst > 0 ? 0 : d > (e.k === 'shield' ? 1.2 : 6) ? e.f * 0.8 : d < 2.6 && e.k === 'grunt' ? -e.f * 0.7 : 0; if (!b.burst) aim() }
      if (ready && b.cd <= 0 && !b.burst) { b.burst = e.k === 'heavy' ? 12 : e.k === 'shield' ? 1 : 3; b.cd = 0.32; e.s = 1 }
      if (b.burst > 0 && b.cd <= 0) { const a = e.a + (this.r() - 0.5) * (0.3 - lv * 0.2); this.fire('b', e.x + Math.cos(a) * 0.8, e.y + h * 0.62 + Math.sin(a) * 0.5, a, 9 + lv * 4, 1, '', true, 2.2); this.ev.push('eshot', { x: e.x + Math.cos(a) * 0.9, y: e.y + h * 0.62 + Math.sin(a) * 0.5 }); b.burst--; b.cd = b.burst ? (e.k === 'heavy' ? 0.12 : 0.2) : 1.9 - lv + this.r() * 0.5; if (!b.burst) e.s = 0 }
      go *= e.k === 'heavy' ? 1.5 : 2.6
    } else if (e.k === 'hound') { if (ready && p) { go = e.f * 7; if (b.cd <= 0 && Math.abs(p.x - e.x) < 4.5 && b.vy === 0) { b.vy = 10; b.vx = e.f * 11; b.cd = 1.4 } } if (p && Math.hypot(p.x - e.x, p.y + 0.6 - e.y - 0.5) < 0.95) this.hurt(p, 1, e.x) }
    else if (e.k === 'bomber') { if (ready && p) { go = e.f * 5.4; if (e.s || Math.hypot(p.x - e.x, p.y - e.y) < 1.7) { e.s = 1; go = 0; if ((b.burst += dt) > 0.5) { this.state.e = this.state.e.filter((q) => q !== e); this.boom(e.x, e.y + 0.6, 2.3, 5, '', true); this.ev.push('kill', { x: e.x, y: e.y + 0.6, a: e.k }); return } } } }
    else if (e.k === 'sniper') { if (p && e.st <= 0) { if (e.s === 0 && b.cd <= 0) { e.s = 1; b.burst = 1.25 - lv * 0.4 } if (e.s === 1) { b.burst -= dt; if (b.burst > 0.28) aim(); if (b.burst <= 0) { this.fire('s', e.x + Math.cos(e.a) * 1.3, e.y + h * 0.62 + Math.sin(e.a) * 1.3, e.a, 34, 1, '', true, 1.2); this.ev.push('eshot', { x: e.x, y: e.y + 1.2, a: 1 }); e.s = 0; b.cd = 1.8 } } } else { e.s = 0; b.cd = Math.max(b.cd, 0.4) } }
    else if (e.k === 'turret') { if (p) aim(); if (ready && b.cd <= 0) { this.fire('b', e.x + Math.cos(e.a) * 0.8, e.y + 0.62 + Math.sin(e.a) * 0.8, e.a, 11, 1, '', true, 2); this.ev.push('eshot', { x: e.x, y: e.y + 0.7 }); b.cd = 0.95 - lv * 0.4 } }
    if (fly) { const tx = p ? p.x + Math.sin(this.state.clock * 0.9 + e.id) * 3.5 : b.home + Math.sin(this.state.clock * 0.6 + e.id) * 3, ty = p ? p.y + 5.2 : e.y; b.vx = damp(b.vx, clamp(tx - e.x, -1, 1) * 4.4, 2, dt); b.vy = damp(b.vy, clamp(ty - e.y, -1, 1) * 3 + Math.sin(this.state.clock * 5 + e.id) * 0.8, 3, dt); if (ready && p && b.cd <= 0 && Math.abs(p.x - e.x) < 1.6) { this.fire('lob', e.x, e.y - 0.2, -Math.PI / 2, 2, 3, '', true, 3, 1.5); b.cd = 1.9 - lv * 0.7 } this.slide(e, b, w, h, dt) }
    else {
      if (e.st <= 0) b.vx = damp(b.vx, go, b.vy ? 1.5 : 8, dt)
      // Không tự lao xuống hố khi đang tuần tra
      if (go && !solid(at(this.w, Math.floor(e.x + Math.sign(go) * 0.8), Math.floor(e.y - 0.1))) && at(this.w, Math.floor(e.x + Math.sign(go) * 0.8), Math.floor(e.y - 0.1)) !== T.plank && (e.k !== 'hound' || !solid(at(this.w, Math.floor(e.x + Math.sign(go) * 0.8), Math.floor(e.y - 2.1)))) && b.vy === 0) b.vx = 0
      b.vy -= G * dt; const q = this.slide(e, b, w, h, dt); if (q.wall && q.g && b.n && e.k !== 'turret' && e.k !== 'sniper') { b.vy = 13; b.vx = q.wall * 2 }
      if (at(this.w, Math.floor(e.x), Math.floor(e.y + 0.3)) === T.acid) return this.hurtFoe(e, 999, '', e.x)
    }
    e.mv = round(b.vx, 10)
  }
  private chief(e: En, dt: number) {
    const s = this.state, b = this.eb.get(e.id)!, A = this.w.arena!, [w, h] = EH[e.k], hp = e.hp / e.max, rage = hp < 0.35 ? 2 : hp < 0.68 ? 1 : 0, p = this.near(e, 99, false); s.boss = Math.max(0.001, hp)
    if (e.ph !== rage) { e.ph = rage; this.ev.push('rage', { x: e.x, y: e.y + h }) }
    if (!p) return
    b.cd -= dt; const side = p.x > e.x ? 1 : -1, spd = 1 + rage * 0.18 + (this.skill - 0.6) * 0.4
    const go = (n: number, warn: number) => { b.n = n; e.s = 1; b.cd = warn / spd; e.f = side; b.tgt = p.id; b.jx = p.x; this.ev.push('warn', { x: e.x, y: e.y + h, a: n }) }, rest = (t: number, daze = false) => { e.s = daze ? 3 : 0; b.cd = t / (daze ? 1 : spd); b.n = 0 }
    const touch = (r = 0) => { for (const q of s.p) if (Math.abs(q.x - e.x) < w + 0.3 + r && q.y < e.y + h && q.y + PH > e.y) this.hurt(q, 1, e.x) }
    const lob = (n: number, sp = 5) => { for (let i = 0; i < n; i++) this.fire('lob', e.x, e.y + h, Math.PI / 2 - ((b.jx - e.x) / 26 + (i - (n - 1) / 2) * 0.13), 15 + sp * this.r() * 0.4, 4, '', true, 4, 1.7) }
    const help = (k: Foe, n: number) => { if (s.e.length < 9 + s.p.length) for (let i = 0; i < n; i++) this.spawn(k, A.x0 + 3 + this.r() * (A.x1 - A.x0 - 6), k === 'bee' ? A.y + 10 : A.y + 11) }
    const wave = () => { for (const d of [-1, 1]) this.fire('wave', e.x + d * (w + 0.4), A.y + 0.3, d > 0 ? 0 : Math.PI, 9 + rage * 2, 1, '', true, 3); this.ev.push('slam', { x: e.x, y: A.y }) }
    const fan = (n: number, y: number) => { const a0 = Math.atan2(p.y + 0.7 - y, p.x - e.x); for (let i = 0; i < n; i++) this.fire('b', e.x + side * w * 0.6, y, a0 + (i - (n - 1) / 2) * 0.17, 9 + rage, 1, '', true, 4); this.ev.push('eshot', { x: e.x + side * w, y }) }
    if (e.k === 'drill') {
      if (e.s === 0) { b.vx = damp(b.vx, side * 1.5, 3, dt); e.f = side; if (b.cd <= 0) { b.burst = (b.burst + 1) % 3; go(b.burst === 0 ? 2 : 1, b.burst === 0 ? 0.6 : 0.95) } } else if (e.s === 1) { b.vx = damp(b.vx, -e.f * 1.2, 5, dt); if (b.cd <= 0) { e.s = 2; b.cd = 2.6; if (b.n === 2) { lob(3 + rage); if (rage) help('hound', rage); rest(1.6) } } } else if (e.s === 2) { b.vx = e.f * (11 + rage * 2.5); touch(0.5); if (b.cd <= 0 || (e.f > 0 ? e.x > A.x1 - w - 0.6 : e.x < A.x0 + w + 0.6)) { wave(); rest(1.7, true) } } else { b.vx = 0; if (b.cd <= 0) rest(0.8) }
      e.x = clamp(e.x + b.vx * dt, A.x0 + w, A.x1 - w); if (e.s !== 3) touch()
    } else if (e.k === 'queen') {
      const ty = e.s === 2 && b.n === 2 ? A.y + 0.6 : A.y + 8 + Math.sin(s.clock * 1.7)
      if (e.s === 0) { b.vx = damp(b.vx, clamp(p.x + Math.sin(s.clock) * 6 - e.x, -1, 1) * 5, 1.5, dt); if (b.cd <= 0) { b.burst = (b.burst + 1) % 4; go([1, 2, 1, 3][b.burst], 0.85) } } else if (e.s === 1) { b.vx = damp(b.vx, 0, 4, dt); if (b.cd <= 0) { e.s = 2; b.cd = b.n === 1 ? 2 : 1.8; b.sx = 0; if (b.n === 3) { help('bee', 2 + rage); fan(5 + rage * 2, e.y); rest(1.7) } } } else if (e.s === 2) { if (b.n === 1) { b.vx = e.f * 9; if ((b.sx += dt) > 0.22) { b.sx = 0; this.fire('lob', e.x, e.y, -Math.PI / 2, 3, 3, '', true, 4, 1.6) } if (e.x > A.x1 - 2) e.f = -1; if (e.x < A.x0 + 2) e.f = 1 } else { b.vx = damp(b.vx, clamp(b.jx - e.x, -1, 1) * 9, 6, dt); if (e.y < A.y + 1.2) { wave(); rest(2.2, true) } } if (b.cd <= 0 && e.s === 2) rest(1.4) } else { b.vx = 0; if (b.cd <= 0) rest(0.9) }
      e.x = clamp(e.x + b.vx * dt, A.x0 + 1.5, A.x1 - 1.5); if (e.s !== 3) e.y = damp(e.y, ty, e.s === 2 && b.n === 2 ? 6 : 1.8, dt); if (e.s !== 3) { touch(); e.f = b.vx > 0.4 ? 1 : b.vx < -0.4 ? -1 : e.f }
    } else if (e.k === 'crab') {
      const base = A.y + 1.8
      if (e.s === 0) { b.vx = damp(b.vx, side * 3 * spd, 2, dt); e.f = side; if (b.cd <= 0) { b.burst = (b.burst + 1) % 4; go([1, 2, 3, 2][b.burst], 0.9) } } else if (e.s === 1) { b.vx = damp(b.vx, 0, 5, dt); if (b.cd <= 0) { e.s = 2; b.sx = 0; b.cd = b.n === 1 ? 5 : 1.8; if (b.n === 1) { b.vy = 19; b.vx = clamp((b.jx - e.x) * 0.95, -13, 13) } if (b.n === 3) { lob(4 + rage * 2); help('hound', 1 + rage); rest(1.5) } } } else if (e.s === 2) { if (b.n === 1) { b.vy -= 38 * dt; e.y += b.vy * dt; if (e.y <= base) { e.y = base; b.vy = 0; wave(); if (rage > 1) lob(3); rest(1.6, true) } } else { b.vx = 0; if ((b.sx += dt) > 0.45 - rage * 0.07) { b.sx = 0; fan(3 + rage, e.y + 0.6) } if (b.cd <= 0) rest(1.3) } } else { b.vx = 0; if (b.cd <= 0) rest(0.8) }
      e.x = clamp(e.x + b.vx * dt, A.x0 + w, A.x1 - w); if (e.s !== 3) touch()
    } else {
      if (e.s === 0) { b.vx = damp(b.vx, side * 2.4 * spd, 2, dt); e.f = side; if (b.cd <= 0) { b.burst = (b.burst + 1) % 5; go([1, 2, 3, 1, 4][b.burst], 0.95) } } else if (e.s === 1) { b.vx = damp(b.vx, 0, 5, dt); if (b.cd <= 0) { e.s = 2; b.sx = 0; b.cd = b.n === 3 ? 2.4 : 1.7; if (b.n === 1) { wave(); for (const q of s.p) if ((q.x - e.x) * e.f > 0 && Math.abs(q.x - e.x) < 4.2 && q.y < e.y + 2) this.hurt(q, 1, e.x); b.cd = 0.6 } if (b.n === 4) { help(rage > 1 ? 'heavy' : 'shield', 1); help('grunt', 1 + rage); lob(3 + rage); rest(1.6) } } } else if (e.s === 2) { if (b.n === 2) { if ((b.sx += dt) > 0.13) { b.sx = 0; const a = Math.atan2(p.y + 0.7 - e.y - 1.95, p.x - e.x) + Math.sin(s.clock * 9) * 0.35; this.fire('b', e.x + e.f * 1.3, e.y + 1.95, a, 10 + rage, 1, '', true, 4); this.ev.push('eshot', { x: e.x + e.f * 1.4, y: e.y + 1.95 }) } } else if (b.n === 3) { b.vx = e.f * (9.5 + rage * 2); if (e.f > 0 ? e.x > A.x1 - w - 0.5 : e.x < A.x0 + w + 0.5) { wave(); lob(2 + rage); rest(2, true) } } if (b.cd <= 0 && e.s === 2) rest(1.3) } else { b.vx = 0; if (b.cd <= 0) rest(0.8) }
      e.x = clamp(e.x + b.vx * dt, A.x0 + w, A.x1 - w); if (e.s !== 3) touch()
    }
    e.mv = round(b.vx, 10)
  }
  private finish() {
    if (this.ended) return
    this.ended = true; const s = this.state, won = s.phase === 'clear', P = this.ctx.players, k = (i: number) => s.kills[P[i].id], idx = P.map((_, i) => i).sort((a, b) => k(b) - k(a)), stars = won ? 1 + (s.saved >= s.cages * 0.7 ? 1 : 0) + (this.lost <= 2 ? 1 : 0) : 0
    s.phase = 'over'; if (won && s.mission) { this.ctx.setSave('m' + s.mission, 1); this.ctx.setSave('s' + s.mission, stars, 'max') }
    s.note = won ? msg('Xong nhiệm vụ, {0}/3 sao', stars) : 'Nhiệm vụ thất bại'; const nx = won && s.mission && s.mission < MISSIONS.length ? s.mission + 1 : 0
    this.ctx.end({ title: s.note, rows: idx.map((i) => ({ id: P[i].id, name: P[i].name, color: P[i].color, rank: 1 + idx.filter((j) => k(j) > k(i)).length, detail: msg('hạ {0}, cả đội cứu {1}/{2} bạn', k(i), s.saved, s.cages) })), ...(nx ? { next: { mission: String(nx) }, nextText: msg('Màn {0}: {1}', nx, msg(MISSIONS[nx - 1].name)) } : {}) })
  }

  /** Máy: bắn kẻ thấy được, đi tới mục tiêu, kẹt thì đào hoặc nhảy. */
  private brain(p: Pl, b: PB, dt: number): In {
    const s = this.state, q = b.plan, r = this.r, C = CLS[p.c]; if ((b.think -= dt) > 0) return q
    b.think = 0.1 + r() * 0.08; const pet = s.p.find((o) => o.down && Math.abs(o.x - p.x) < 9 && Math.abs(o.y - p.y) < 4), human = s.p.find((o) => !this.bot(o.id) && !o.down && !o.bub)
    const reach = C.melee ? 2.3 : p.c === 1 ? 6.5 : 12, foe = s.e.filter((e) => e.k !== 'ally' && Math.hypot(e.x - p.x, e.y - p.y) < reach + EH[e.k][0] && this.see(p.x, p.y + 0.8, e.x, e.y + EH[e.k][1] / 2)).sort((m, n) => Math.hypot(m.x - p.x, m.y - p.y) - Math.hypot(n.x - p.x, n.y - p.y))[0]
    const cage = s.it.filter((i) => i.k === 'cage' && Math.abs(i.x - p.x) < 9 && Math.abs(i.y - p.y) < 5)[0], G0 = pet ?? cage ?? s.goal, far = human && Math.abs(human.x - p.x) > 9 && !pet && s.chase < 0; const tx = far ? human!.x : G0.x, ty = far ? human!.y : G0.y
    if (Math.abs(p.x - b.bx) + Math.abs(p.y - b.by) > 1.6) { b.bx = p.x; b.by = p.y; b.stuck = 0 } else b.stuck += 0.14
    const near = (pet ?? cage) && !far && this.see(p.x, p.y + 0.8, G0.x, G0.y + 0.6), wp = near ? { x: tx, y: ty } : this.way(p, far ? { x: tx, y: ty } : s.goal), dx = wp.x - p.x, dy = wp.y - p.y; q.my = 0; q.fire = false; q.mx = Math.abs(dx) > 0.35 ? Math.sign(dx) : 0
    const ahead = (d: number, y: number) => at(this.w, Math.floor(p.x + Math.sign(q.mx || p.f) * d), Math.floor(p.y + y))
    if (foe) { const fx = foe.x - p.x, fy = foe.y + EH[foe.k][1] / 2 - p.y - 0.7, slope = Math.abs(fy) > Math.abs(fx) * 0.45; q.fire = true; if (Math.abs(fx) > 0.5) q.mx = Math.sign(fx) * (C.melee ? 1 : Math.abs(fx) < 3 ? 0.32 : r() < 0.5 ? 0.5 : 0.35); if (slope) q.my = fy > 0 ? -1 : 1; if (Math.abs(fy) > Math.abs(fx) * 2.2) q.mx = 0; if (isBoss(foe.k) && foe.s === 2 && r() < 0.35) q.j++; if (p.sp > 0 && r() < (isBoss(foe.k) || foe.k === 'heavy' ? 0.12 : 0.02)) q.s++ }
    else {
      const gx = s.goal.k === 'gen' && (Math.hypot(s.goal.x - p.x, s.goal.y - p.y) < (C.melee ? 2 : 7) || (!C.melee && Math.abs(s.goal.x - p.x) < 1.6 && s.goal.y > p.y && s.goal.y < p.y + 17 && this.see(p.x, p.y + 1.6, s.goal.x, s.goal.y - 0.6))); if (gx) { q.fire = true; q.mx = Math.sign(s.goal.x - p.x) * (Math.abs(s.goal.x - p.x) > 1.6 ? 1 : 0.35); if (Math.abs(s.goal.y - p.y - 0.7) > Math.abs(s.goal.x - p.x) * 0.6 + 0.5) q.my = s.goal.y > p.y + 0.7 ? -1 : 1 }
      const block = [0.6, 1.2].some((d) => solid(ahead(d, 0.3)) || solid(ahead(d, 1.2)))
      if (block && q.mx) { q.fire = true; if (b.stuck > 0.8 || ahead(0.7, 0.3) === T.steel) q.j++ }
      if (dy > 0.9) { if (solid(at(this.w, Math.floor(p.x), Math.floor(p.y + 1.7))) || solid(at(this.w, Math.floor(wp.x), Math.floor(p.y + 1.7)))) { q.my = -1; q.fire = true; if (Math.abs(dx) < 0.6) q.mx = 0 } if (p.g || p.wall || b.vy < 0) q.j++; const X = Math.floor(p.x), Y = Math.floor(p.y), sd = [1, -1].find((k) => solid(at(this.w, X + k, Y)) || solid(at(this.w, X + k, Y + 1))); if (sd && Math.abs(dx) < 1.2 && !solid(at(this.w, X, Y + 2))) { q.mx = sd; q.my = 0; q.fire = false } if (!p.g && !p.wall && !q.mx && b.stuck > 0.4) q.mx = Math.sin(s.clock * 2) > 0 ? 1 : -1 } else if (dy < -0.9 && p.g && Math.abs(dx) < 1.2) { q.my = 1; const u = at(this.w, Math.floor(p.x), Math.floor(p.y - 0.1)); if (u === T.plank) q.j++; else if (THP[u]) q.fire = true; q.mx = Math.abs(dx) > 0.45 ? q.mx : 0 }
    }
    if (p.g && q.mx && (![1, 2, 3, 4].some((y) => ahead(1, -y) && ahead(1, -y) !== T.acid) || ahead(1.2, -1) === T.acid)) q.j++
    if (s.chase > 0 && p.x - s.chase < 9) { q.mx = 1; q.my = 0; if (solid(ahead(1, 0.4)) || solid(ahead(1, 1.2))) { q.fire = true; q.j++ } }
    if (s.sh.some((o) => { const x = this.sb.get(o.id)!; return x.foe && Math.hypot(o.x - p.x, o.y - p.y - 0.7) < 2.8 && (p.x - o.x) * x.vx > 0 }) && r() < this.skill * 0.7) q.j++
    if (b.stuck > 2 && r() < 0.5) { q.j++; if (r() < 0.3) q.mx = -q.mx; q.fire = true }
    if (b.stuck > 5 && p.sp > 0 && r() < 0.1) q.s++
    // Kẹt thật sự thì đội trưởng kéo cả nhóm qua bằng bóng bay
    if (b.stuck > 11 && s.p.every((o) => this.bot(o.id))) { b.stuck = 0; p.x = clamp(p.x + Math.sign(dx || 1) * Math.min(4, Math.abs(dx)), 2, this.w.W - 3); let y = Math.floor(clamp(p.y + clamp(dy, -4, 4), 2, H - 4)); while (y < H - 3 && (solid(at(this.w, Math.floor(p.x), y)) || solid(at(this.w, Math.floor(p.x), y + 1)))) y++; p.y = y; this.nudge++ }
    return q
  }
  nudge = 0
  /** Bản đồ đường đi tới đích cho máy: đất đá đi được nhưng tốn công đào, thép thì không. */
  private ff = new Map<string, { t: number; x0: number; n: number; d: Float64Array }>()
  private way(p: Pl, g: { x: number; y: number }): { x: number; y: number } {
    const key = Math.floor(g.x / 2) + ':' + Math.floor(g.y / 2), c = this.state.clock; let f = this.ff.get(key)
    if (!f || c - f.t > 0.8 || p.x < f.x0 + 1 || p.x > f.x0 + f.n - 2) {
      const xs = this.state.p.map((q) => q.x), x0 = Math.max(0, Math.floor(Math.min(g.x, ...xs)) - 12), n = Math.min(this.w.W, Math.ceil(Math.max(g.x, ...xs)) + 12) - x0, d = new Float64Array(n * H).fill(1e9), cost = new Float64Array(n * H), W = this.w
      for (let y = 1; y < H - 1; y++) for (let i = 0; i < n; i++) { const X = x0 + i, a = at(W, X, y), b = at(W, X, y + 1), k = (t: number) => (t === T.steel || t === T.hover || t === T.gate ? 1e6 : solid(t) ? 1.4 + (THP[t] ?? 0) * 0.7 : t === T.acid ? 25 : 0); let v = 1 + k(a) + k(b); if (!solid(a)) { let h = 0; while (h < 4 && !solid(at(W, X, y - 1 - h)) && at(W, X, y - 1 - h) !== T.plank) h++; if (h >= 3 && !solid(at(W, X - 1, y)) && !solid(at(W, X + 1, y))) v += 14 } cost[y * n + i] = v }
      const gi = clamp(Math.floor(g.y), 1, H - 2) * n + Math.floor(g.x) - x0, B: number[][] = [[gi]]; d[gi] = 0
      for (let q = 0; q < B.length && q < 4000; q++) for (const i of B[q] ?? []) { if (Math.floor(d[i]) !== q) continue; const X = i % n, Y = (i / n) | 0; for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = X + ax, ny = Y + ay; if (nx < 0 || nx >= n || ny < 1 || ny >= H - 1) continue; const j = ny * n + nx, v = d[i] + cost[i]; if (cost[i] < 1e6 && v < d[j]) { d[j] = v; (B[Math.floor(v)] ??= []).push(j) } } }
      if (this.ff.size > 8) this.ff.clear(); this.ff.set(key, (f = { t: c, x0, n, d }))
    }
    let X = clamp(Math.floor(p.x) - f.x0, 0, f.n - 1), Y = clamp(Math.floor(p.y + 0.1), 1, H - 2)
    for (let k = 0; k < 3; k++) { let bx = X, by = Y, m = f.d[Y * f.n + X]; for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = f.d[(Y + ay) * f.n + X + ax]; if (v < m) { m = v; bx = X + ax; by = Y + ay } } if (k && bx !== X && by !== Y) break; X = bx; Y = by }
    return { x: X + f.x0 + 0.5, y: Y }
  }
}
