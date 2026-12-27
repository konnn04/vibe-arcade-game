import { clamp, EventLog, msg, pick, rng, type GameEvent, type GameHost, type HostCtx, type Rng, type Text } from '@arcade/sdk'
import { comp } from './comp'
import { INST, PROG, SCALE, SONGS, SPEC, STYLES, type Chord, type Inst, type Mode } from './music'
export const PLACES = ['dinh', 'cafe', 'lights', 'river', 'studio'] as const
export type Place = (typeof PLACES)[number]
export type OutTo = 'tv' | 'phone' | 'both'
/** Lệnh gửi bộ máy âm thanh. t = 0: phát ngay; khác 0: giờ mô phỏng, đã xếp trước một nhịp ngắn. */
export type Snd = { k: 'on'; id: number; i: Inst; m: number; v: number; t: number; p: number; d?: number; x?: number; tone?: number; leg?: boolean; soft?: number } | { k: 'off'; id: number; t: number } | { k: 'mod'; id: number; x: number; v: number } | { k: 'click'; t: number; v: number } | { k: 'fx'; n: string }
export interface Layer { i: Inst; tone: number; len: number; n: [b: number, d: number, m: number, v: number][]; mute: boolean }
export interface Player { i: Inst; out: OutTo; tone: number; auto: number; h: number[]; x: number; heat: number; loops: { i: Inst; mute: boolean; n: number }[]; rec: number; bow: number; solo: number }
export interface BandGame { t: number; place: Place; key: number; mode: Mode; bpm: number; sig: 3 | 4; style: string; click: boolean; prog: string; song: string; guide: boolean; b0: number; sb: number; vol: number; pl: Player[]; ev: GameEvent[]; heat: number; tape: 'off' | 'rec' | 'play'; tapeLen: number; tapeAt: number; phase: 'play' | 'end' | 'over'; star: number }
type Voice = { u: number; m: number; v: number; i: Inst; b: number; seen: number; sus?: boolean; layer?: [number, number, number, number]; loud: boolean }
type Plan = { t: number; p: number; i: Inst; m: number; v: number; d: number; s?: number }
const LOOK = 0.13, LAYERS = 4, TAPE_MAX = 240, { max, min, floor, round, ceil } = Math
const num = (v: unknown, a: number, b: number, d = a) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : d)
/** Đổi giọng khi đang chạy bài mẫu: dời cả giai điệu, tối đa sáu nửa cung. */
export const shift = (key: number, own: number) => ((key - own + 18) % 12) - 6
const BOTS: Inst[] = ['drums', 'bass', 'guitar', 'piano', 'violin', 'sao', 'tranh', 'sax']

/** Ban nhạc tự do: không điểm, không thắng thua. Mọi thứ phát ra tiếng đều đi qua `out`. */
export class BandSim implements GameHost<BandGame> {
  state: BandGame
  /** Bộ máy âm thanh nghe ở đây. Nốt người chơi tới thẳng từ input(), không đợi khung hình. */
  out: (s: Snd) => void = () => {}
  private ev = new EventLog(); private r: Rng; private bot = new Set<string>(); private uid = 0
  private live: Map<number, Voice>[]; private top: number[]; private rx: number[]; private cmds: number[]
  private layers: Layer[][]; private arm: ({ from: number; len: number; n: Layer['n'] } | null)[]; private mem: { m: number }[]
  private done = 0; private plans: Plan[] = []; private act: { p: number; m: number; e: number; i: Inst }[] = []; private bars: Map<number, { b: number; h: ReturnType<typeof comp>[number]; p: number; i: Inst }[]> = new Map()
  private tape: { t: number; s?: Snd; e?: { k: string; x: Omit<GameEvent, 'i' | 'k'> } }[] = []; private tapeT = 0; private org = 0; private tapeI = 0; private stat: { n: number; use: Set<Inst>; long: number; top: number; loops: number; solo: number }[]; private tail = 0; private demo: boolean; private quiet = 0
  constructor(private ctx: HostCtx) {
    const P = ctx.players, o = ctx.options; this.r = rng(ctx.seed); this.demo = P.every((p) => p.bot); P.forEach((p) => p.bot && this.bot.add(p.id))
    this.live = P.map(() => new Map()); this.top = P.map(() => 0); this.rx = P.map(() => 0); this.cmds = P.map(() => 0); this.layers = P.map(() => []); this.arm = P.map(() => null); this.mem = P.map(() => ({ m: 0 })); this.stat = P.map(() => ({ n: 0, use: new Set(), long: 0, top: 0, loops: 0, solo: 0 }))
    const prog = this.demo ? pick(this.r, ['axis', 'doo', 'jazz', 'sad', 'epic']) : 'axis', style = this.demo ? pick(this.r, ['pop', 'funk', 'bossa', 'dan']) : 'none', order = this.demo ? [...BOTS] : BOTS.filter((x) => x !== 'piano')
    this.state = { t: 0, place: (PLACES as readonly string[]).includes(o.place) ? (o.place as Place) : 'dinh', key: this.demo ? pick(this.r, [0, 2, 5, 7, 9]) : 0, mode: PROG[prog].minor ? 'minor' : 'major', bpm: this.demo ? 104 : 96, sig: 4, style, click: false, prog, song: '', guide: true, b0: 0.6, sb: 0, vol: 1, pl: [], ev: this.ev.list, heat: 0.2, tape: 'off', tapeLen: 0, tapeAt: 0, phase: 'play', star: -1 }
    this.state.pl = P.map((p) => ({ i: p.bot ? order.shift()! : 'piano', out: 'tv', tone: 0, auto: p.bot ? 2 : 0, h: [], x: 0, heat: 0, loops: [], rec: 0, bow: 0, solo: 0 }))
    if (['pop', 'funk', 'bossa', 'dan', 'ballad'].includes(o.groove)) this.state.style = o.groove
  }
  // ---- Nhịp phách
  beat(t = this.state.t) { return ((t - this.state.b0) * this.state.bpm) / 60 }
  private when(b: number) { return this.state.b0 + (b * 60) / this.state.bpm }
  /** Hợp âm đang vang ở phách tuyệt đối b. Bài mẫu tính từ phách sb. */
  chordAt(b: number): Chord { const s = this.state, q = this.songNow(); if (q) return q.c[floor(max(0, b - s.sb) % max(q.len, 1) / q.cb) % q.c.length]; const c = PROG[s.prog]?.c ?? [{ r: 0, q: s.mode === 'minor' || s.mode === 'nam' ? 'm' : 'M' }]; return c[floor(max(0, b) / s.sig) % c.length] }
  private songNow() { return SONGS.find((x) => x.id === this.state.song) }
  private tempo(bpm: number) { const s = this.state, b = this.beat(); s.bpm = bpm; s.b0 = s.t - (b * 60) / bpm }
  /** Bắt đầu lại từ ô 1 sau một khoảng ngắn. */
  private restart(lead = 0.35) { const s = this.state; s.b0 = s.t + lead; this.done = 0; this.bars.clear(); this.plans = []; this.arm.forEach((a, i) => { if (a) { this.arm[i] = null; s.pl[i].rec = 0 } }) }
  leader() { const P = this.ctx.players; return P.find((p) => !p.bot && !this.bot.has(p.id))?.id ?? P.find((p) => !p.bot)?.id }

  hud(id: string) {
    const s = this.state, i = this.ctx.players.findIndex((p) => p.id === id), p = s.pl[i], k = floor(s.t * 2.5); if (k !== this.tick) { this.tick = k; this.sync = round(s.t * 1000) / 1000 }
    return { t: this.sync, me: i, lead: this.leader() === id, i: p.i, out: p.out, tone: p.tone, auto: p.auto, loops: p.loops, rec: p.rec, place: s.place, key: s.key, mode: s.mode, bpm: s.bpm, sig: s.sig, style: s.style, click: s.click, prog: s.prog, song: s.song, guide: s.guide, b0: round(s.b0 * 1e4) / 1e4, sb: s.sb, vol: s.vol, tape: s.tape, tl: round(s.tapeLen), phase: s.phase, use: s.pl.map((q) => q.i) }
  }
  private tick = -1; private sync = 0
  snapshot(): BandGame { const s = this.state, q = (v: number) => round(v * 100) / 100; return { ...s, t: round(s.t * 1000) / 1000, heat: q(s.heat), pl: s.pl.map((p) => ({ ...p, h: [...p.h], x: q(p.x), heat: q(p.heat), bow: q(p.bow), solo: q(p.solo) })), ev: [...s.ev] } }
  setOnline(id: string, on: boolean) { const i = this.ctx.players.findIndex((p) => p.id === id); if (i < 0) return; if (on) this.bot.delete(id); else this.bot.add(id); this.hush(i); this.top[i] = this.cmds[i] = 0 }
  // ---- Từ điện thoại
  input(id: string, d: any) {
    const i = this.ctx.players.findIndex((p) => p.id === id), s = this.state; if (i < 0 || !d || typeof d !== 'object' || this.bot.has(id)) return
    const p = s.pl[i]; this.rx[i] = s.t
    for (const c of Array.isArray(d.c) ? d.c.slice(-6) : []) { const n = num(c?.[0], 0, 1e15); if (n > this.cmds[i]) { this.cmds[i] = n; if (num(c[3], 0, 1e9, 9e9) < 1500) this.cmd(i, String(c[1]), c[2]) } }
    if (s.phase !== 'play' || s.tape === 'play') return
    const L = this.live[i], held = new Set<number>(), spec = SPEC[p.i], from = this.top[i]; let hi = from
    // Đang giữ: [số hiệu, cao độ, mạnh, uốn, ms đã qua, luyến]
    for (const v of Array.isArray(d.v) ? d.v.slice(0, 14) : []) {
      const n = num(v?.[0], 0, 1e15), m = round(num(v?.[1], 0, 110)), g = num(v?.[2], 0, 1, 0.7), x = num(v?.[3], -3, 3, 0), age = num(v?.[4], 0, 1e9, 9e9); if (!n || d.i !== p.i) continue
      held.add(n); const q = L.get(n); if (q) q.sus = !!v[6]
      if (q) { if (Math.abs(q.v - g) > 0.02 || Math.abs(p.x - x) > 0.01) { q.v = g; if (q.loud) this.send({ k: 'mod', id: q.u, x, v: g }) } p.x = x; continue }
      // Nốt cũ dội lại sau khi rớt mạng: tiếng ngân thì nối lại êm, tiếng gảy thì bỏ
      if (n <= from && !spec.hold) continue; if (age > 400 && !spec.hold) { hi = max(hi, n); continue }
      hi = max(hi, n); this.on(i, n, m, g, x, !!v[5], n <= from || age > 400)
    }
    // Gảy, gõ một cái: [số hiệu, cao độ, mạnh, ms đã qua, trễ thêm ms, chiều quạt]
    for (const v of Array.isArray(d.h) ? d.h.slice(-16) : []) { const n = num(v?.[0], 0, 1e15); if (n <= from || d.i !== p.i) continue; hi = max(hi, n); if (num(v[3], 0, 1e9, 9e9) > 400) continue; this.strike(i, round(num(v[1], 0, 110)), num(v[2], 0, 1, 0.7), num(v[4], 0, 400, 0) / 1000, v[5] === 1 || v[5] === -1 ? v[5] : 0) }
    this.top[i] = hi; for (const n of [...L.keys()]) if (!held.has(n)) this.off(i, n)
  }
  private send(x: Snd, e?: { k: string; x: Omit<GameEvent, 'i' | 'k'> }) { this.out(x); const s = this.state; if (s.tape === 'rec' && x.k !== 'click') this.tape.push({ t: s.t - this.tapeT, s: x, e }) }
  private count(i: number, m: number) { const s = this.stat[i], p = this.state.pl[i]; s.n++; s.use.add(p.i); if (SPEC[p.i].kind !== 'kit') s.top = max(s.top, m); p.heat = min(1.2, p.heat + 0.16); this.quiet = 0 }
  private loud(i: number) { return this.state.pl[i].out !== 'phone' }
  private on(i: number, n: number, m: number, v: number, x: number, leg: boolean, back: boolean) {
    const s = this.state, p = s.pl[i], S = SPEC[p.i]; m = S.kind === 'kit' ? m : clamp(m, S.lo - 3, S.hi + 3); const u = ++this.uid, V: Voice = { u, m, v, i: p.i, b: this.beat(), seen: s.t, loud: this.loud(i) }
    if (S.mono) for (const k of [...this.live[i].keys()]) this.off(i, k); this.live[i].set(n, V); p.x = x; this.note(i, V, m, v)
    const e = { a: i, x: m, y: v, z: INST.indexOf(p.i), b: -1 }; if (!back) { this.ev.push('n', e); this.count(i, m) }
    if (V.loud) this.send({ k: 'on', id: u, i: p.i, m, v, t: 0, p: i, x, tone: p.tone, leg, soft: back ? 1 : 0 }, back ? undefined : { k: 'n', x: e })
  }
  private off(i: number, n: number) { const V = this.live[i].get(n); if (!V) return; this.live[i].delete(n); const s = this.state, d = max(0.1, this.beat() - V.b); if (V.layer) V.layer[1] = SPEC[V.i].ring ? max(d, 1) : d; this.stat[i].long = max(this.stat[i].long, (d * 60) / s.bpm); if (V.loud) this.send({ k: 'off', id: V.u, t: 0 }) }
  private strike(i: number, m: number, v: number, wait: number, dir: number) {
    const s = this.state, p = s.pl[i], S = SPEC[p.i]; if (S.kind !== 'kit') m = clamp(m, S.lo - 3, S.hi + 3); this.note(i, null, m, v); this.count(i, m)
    const e = { a: i, x: m, y: v, z: INST.indexOf(p.i), b: 1, ...(dir ? { k2: dir } : {}) } as any; this.ev.push('n', e); if (this.loud(i)) this.send({ k: 'on', id: ++this.uid, i: p.i, m, v, t: wait ? s.t + wait : 0, p: i, d: 9 }, { k: 'n', x: e })
  }
  hush(i: number) { for (const k of [...this.live[i].keys()]) this.off(i, k) }
  /** Ghi vào lớp lặp đang thu. Trừ chút trễ đường truyền rồi nắn về nửa đường tới ô gần nhất. */
  private note(i: number, V: Voice | null, m: number, v: number) {
    const a = this.arm[i]; if (!a) return; const raw = this.beat(this.state.t - 0.03) - a.from; if (raw < -0.3 || raw >= a.len - 0.05) return; const g = round(raw * 4) / 4, b = clamp(raw + (g - raw) * 0.75, 0, a.len - 0.02), n: [number, number, number, number] = [b, 1, m, v]; a.n.push(n); if (V) V.layer = n
  }
  private cmd(i: number, k: string, v: any) {
    const s = this.state, p = s.pl[i], boss = this.leader() === this.ctx.players[i].id, S = String(v)
    if (s.phase !== 'play') return
    if (k === 'inst' && (INST as readonly string[]).includes(S)) { this.hush(i); p.i = S as Inst; p.auto = p.auto ? 2 : 0; this.mem[i].m = 0; this.bars.clear(); this.arm[i] = null; p.rec = 0; this.ev.push('swap', { a: i }) }
    else if (k === 'out' && ['tv', 'phone', 'both'].includes(S)) { this.hush(i); p.out = S as OutTo }
    else if (k === 'tone') p.tone = num(v, 0, 2) | 0
    else if (k === 'auto') { p.auto = num(v, 0, 3) | 0; this.dropBars(i) }
    else if (k === 'solo') { p.solo = 12; s.star = i; this.stat[i].solo++; this.ev.push('solo', { a: i }); this.fx('cheer') }
    else if (k === 'bow') { p.bow = 2.6; this.ev.push('bow', { a: i }); this.fx('clap') }
    else if (k === 'paper') { this.ev.push('paper', { a: i }); this.fx('pop') }
    else if (k === 'loop') this.loop(i, num(v, 1, 8) | 0)
    else if (k === 'lmute' && this.layers[i][v]) { this.layers[i][v].mute = !this.layers[i][v].mute; this.showLoops(i) }
    else if (k === 'ldel' && this.layers[i][v]) { this.layers[i].splice(v, 1); this.showLoops(i) }
    else if (k === 'lstop') { this.arm[i] = null; p.rec = 0 }
    else if (!boss) return
    else if (k === 'key') { s.key = num(v, 0, 11) | 0; this.bars.clear() }
    else if (k === 'mode' && S in SCALE) { if (s.song) this.play(''); s.mode = S as Mode; const c = PROG[s.prog]; if (c && !s.song && !!c.minor !== (S === 'minor' || S === 'nam') && S !== 'free') s.prog = S === 'minor' || S === 'nam' ? 'sad' : 'axis'; this.bars.clear() }
    else if (k === 'bpm') { this.tempo(num(v, 50, 180, 96)); this.bars.clear() }
    else if (k === 'style' && S in STYLES) { s.style = S; this.bars.clear() }
    else if (k === 'click') s.click = !!v
    else if (k === 'guide') s.guide = !!v
    else if (k === 'prog' && (S === 'none' || S in PROG)) { s.prog = S; s.song = ''; s.sig = 4; if (PROG[S]) { const mi = s.mode === 'minor' || s.mode === 'nam'; if (!!PROG[S].minor !== mi) s.mode = PROG[S].minor ? 'minor' : 'major' } this.restart() }
    else if (k === 'song') this.play(S)
    else if (k === 'place' && (PLACES as readonly string[]).includes(S)) { s.place = S as Place; this.ev.push('place', {}) }
    else if (k === 'vol') s.vol = num(v, 0, 1.2, 1)
    else if (k === 'tape') this.tapeCmd(S)
    else if (k === 'end') this.finish()
  }
  private dropBars(i: number) { for (const l of this.bars.values()) for (let k = l.length - 1; k >= 0; k--) if (l[k].p === i) l.splice(k, 1); this.bars.clear() }
  private fx(n: string) { this.send({ k: 'fx', n }) }
  /** Chọn bài mẫu: cả ban theo giọng, nhịp và hợp âm của bài, đếm vào một ô. Lặp khác số phách thì tắt đi cho khỏi chỏi. */
  private play(id: string) {
    const s = this.state, q = SONGS.find((x) => x.id === id); if (!q) { s.song = ''; s.sig = 4; this.restart(); return }
    s.song = id; s.key = q.key; s.mode = q.mode; s.sig = q.sig; s.bpm = q.bpm; if (s.style !== 'none' || this.demo) s.style = q.style === 'none' ? 'ballad' : q.style; s.sb = q.sig; this.layers.forEach((l, i) => { l.forEach((x) => (x.mute = true)); this.showLoops(i) }); this.restart(0.5)
    for (let b = 0; b < q.sig; b++) this.clicks.push(b)
  }
  private clicks: number[] = []
  private loop(i: number, bars: number) { const s = this.state; if (this.arm[i] || this.layers[i].length >= LAYERS) return; const L = bars * s.sig, now = this.beat(), from = ceil((now + 0.75) / s.sig) * s.sig; this.arm[i] = { from, len: L, n: [] }; s.pl[i].rec = 1; for (let b = max(from - s.sig, ceil(now + 0.2)); b < from; b++) this.clicks.push(b) }
  private showLoops(i: number) { this.state.pl[i].loops = this.layers[i].map((l) => ({ i: l.i, mute: l.mute, n: l.len / this.state.sig })) }
  private tapeCmd(k: string) {
    const s = this.state
    if (k === 'rec' && s.tape === 'off') { this.tape = []; this.org = this.tapeT = s.t; s.tape = 'rec'; s.tapeLen = 0 }
    else if (k === 'stop') { if (s.tape === 'play') this.stopPlay(); else { s.tape = 'off'; s.tapeLen = s.t - this.tapeT; if (this.tape.length < 2) { this.tape = []; s.tapeLen = 0 } } }
    else if (k === 'play' && s.tape === 'off' && this.tape.length) { this.ctx.players.forEach((_, i) => this.hush(i)); this.plans = []; s.tape = 'play'; this.tapeT = s.t + 0.4; this.tapeI = 0; s.tapeAt = 0; this.out({ k: 'off', id: -1, t: 0 }); this.ev.push('tape', {}) }
  }
  private stopPlay() { this.state.tape = 'off'; this.state.tapeAt = 0; this.out({ k: 'off', id: -1, t: 0 }); this.restart() }

  // ---- Mỗi nhịp mô phỏng
  step(dt: number) {
    const s = this.state; if (s.phase === 'over') return; s.t += dt
    s.pl.forEach((p, i) => {
      p.heat = max(0, p.heat - dt * (0.12 + p.heat * 0.35)); p.bow = max(0, p.bow - dt); p.solo = max(0, p.solo - dt)
      // Mất tín hiệu quá 0,7 giây mà còn nốt đang giữ: nhả hết, khỏi treo tiếng
      if (this.live[i].size && s.t - this.rx[i] > 0.7) this.hush(i)
    })
    if (s.star >= 0 && s.pl[s.star].solo <= 0) s.star = -1
    const h = s.pl.reduce((a, p) => max(a, p.heat), 0) * 0.5 + s.pl.reduce((a, p) => a + p.heat, 0) / s.pl.length * 0.6; s.heat += (min(1, h) - s.heat) * min(1, dt * 1.2)
    if (s.phase === 'end') { this.tail -= dt; if (this.tail <= 0) this.over(); return }
    if (s.tape === 'rec') { s.tapeLen = s.t - this.tapeT; if (s.tapeLen > TAPE_MAX) this.tapeCmd('stop') }
    if (s.tape === 'play') this.replay(); else this.roll()
    this.act = this.act.filter((a) => a.e > s.t); s.pl.forEach((p, i) => { p.h = [...this.live[i].values()].filter((v) => !v.sus).map((v) => v.m); for (const a of this.act) if (a.p === i && a.i === p.i && !p.h.includes(a.m)) p.h.push(a.m) })
    if (this.demo) this.show(dt)
  }
  /** Phát lại băng: xếp tiếng trước một chút, còn hình thì đúng giờ. */
  private replay() {
    const s = this.state, t = s.t - this.tapeT; s.tapeAt = max(0, t)
    for (; this.tapeI < this.tape.length && this.tape[this.tapeI].t <= t; this.tapeI++) { const q = this.tape[this.tapeI]; if (q.s) { const x = { ...q.s } as Snd; if ('id' in x && x.id > 0) x.id += 1e9; if ('t' in x) x.t = x.t ? s.t + (x.t - q.t - this.org) : 0; this.out(x) } if (q.e) { this.ev.push(q.e.k, q.e.x); const a = q.e.x.a as number; s.pl[a].heat = min(1.2, s.pl[a].heat + 0.16); if (q.e.x.b !== undefined) this.act.push({ p: a, m: q.e.x.x!, e: s.t + (q.e.x.b < 0 ? 0.4 : q.e.x.b), i: INST[q.e.x.z!] }) } }
    if (t > s.tapeLen + 0.8) this.stopPlay()
  }
  /** Trống nền, máy đếm, lớp lặp, máy đệm, giai điệu mẫu: mọi nốt rơi vào khoảng sắp tới thì xếp giờ phát. */
  private roll() {
    const s = this.state, to = this.beat(s.t + LOOK), from = this.done
    if (to > from) {
      this.done = to; const first = ceil(from - 1e-9), hum = this.ctx.players
      for (let b = first; b < to; b++) if (b >= 0) { const c = this.clicks.indexOf(b); if (c >= 0) this.clicks.splice(c, 1); if (s.click || c >= 0) this.out({ k: 'click', t: this.when(b), v: b % s.sig === 0 ? 1 : 0.6 }) }
      // Lớp lặp
      this.layers.forEach((ls, p) => { for (const l of ls) if (!l.mute && l.len > 0) for (let k = floor(max(from, 0) / l.len); k * l.len < to; k++) for (const n of l.n) { const b = k * l.len + n[0]; if (b >= from && b < to) this.plan(b, p, l.i, n[2], n[3] * 0.92, min(n[1], l.len), 0, l.tone) } })
      // Máy đệm và trống nền, soạn từng ô nhịp
      const human = hum.some((p) => !p.bot && !this.bot.has(p.id))
      for (let bar = max(0, floor(from / s.sig)); bar * s.sig < to; bar++) {
        let l = this.bars.get(bar); if (!l) { l = []; const q = this.songNow(), base = { style: s.style, sig: s.sig, key: s.key, mode: s.mode, bar, r: this.r, chord: (b: number) => this.chordAt(bar * s.sig + b) }, intro = !!q && bar < s.sb / s.sig
          if (!intro) { s.pl.forEach((p, i) => { if (!p.auto) return; const lv = this.bot.has(hum[i].id) || hum[i].bot ? (this.demo ? 2 : s.heat > 0.55 ? 1 : 0) : p.auto - 1; for (const h of comp(p.i, { ...base, lvl: lv, mem: this.mem[i] })) l!.push({ b: bar * s.sig + h.b, h, p: i, i: p.i }) }); if (s.style !== 'none' && !s.pl.some((p) => p.auto && SPEC[p.i].kind === 'kit')) for (const h of comp(s.style === 'dan' ? 'hoi' : 'drums', { ...base, lvl: 1, mem: { m: 0 } })) l.push({ b: bar * s.sig + h.b, h: { ...h, v: h.v * 0.75 }, p: -1, i: s.style === 'dan' ? 'hoi' : 'drums' }) }
          l.sort((a, b) => a.b - b.b); this.bars.set(bar, l); this.bars.delete(bar - 3) }
        for (const x of l) if (x.b >= from && x.b < to) this.plan(x.b, x.p, x.i, x.h.m, x.h.v * (x.p >= 0 && hum[x.p].bot && human ? 0.72 : 1), x.h.d, x.h.s ?? 0, 0)
      }
      // Giai điệu mẫu, khẽ, đỡ người chơi theo
      const q = this.songNow(); if (q && s.guide) { const L = ceil(q.len / s.sig) * s.sig; for (let k = max(0, floor((from - s.sb) / L)); s.sb + k * L < to; k++) for (const [b0, d, m] of q.mel) { const b = s.sb + k * L + b0; if (b >= from && b < to) this.plan(b, -1, 'piano', m + shift(s.key, q.key), 0.42, d * 0.95, 0, 0) } }
    }
    // Hình và thống kê của nốt đã xếp: đúng giờ mới hiện
    for (let k = this.plans.length - 1; k >= 0; k--) { const n = this.plans[k]; if (n.t > s.t) continue; this.plans.splice(k, 1); const same = s.pl[n.p].i === n.i; if (this.live[n.p].size && same) continue; const e = { a: n.p, x: n.m, y: n.v, z: INST.indexOf(n.i), b: n.d, ...(n.s ? { k2: n.s } : {}) } as any; this.ev.push('n', e); if (s.tape === 'rec') this.tape.push({ t: s.t - this.tapeT, e: { k: 'n', x: e } }); if (same) this.act.push({ p: n.p, m: n.m, e: n.t + n.d * 0.92, i: n.i }); s.pl[n.p].heat = min(0.75, s.pl[n.p].heat + 0.05) }
    // Lớp lặp đang thu: tới giờ thì bật đèn đỏ, đủ ô thì chạy luôn
    this.arm.forEach((a, i) => { if (!a) return; const b = this.beat(); if (b >= a.from && s.pl[i].rec === 1) s.pl[i].rec = 2; if (b >= a.from + a.len - 0.03) { for (const v of this.live[i].values()) if (v.layer) v.layer[1] = max(0.1, b - v.b); if (a.n.length) { const off = a.from % a.len; this.layers[i].push({ i: s.pl[i].i, tone: s.pl[i].tone, len: a.len, mute: false, n: a.n.map((n) => [(n[0] + off) % a.len, n[1], n[2], n[3]]) }); this.stat[i].loops++; this.ev.push('loop', { a: i }) } else this.ctx.vibrate(this.ctx.players[i].id, 60); this.arm[i] = null; s.pl[i].rec = 0; this.showLoops(i) } })
  }
  private plan(b: number, p: number, i: Inst, m: number, v: number, d: number, dir: number, tone: number) {
    const s = this.state, t = max(this.when(b), s.t + 0.001), sec = (d * 60) / s.bpm
    this.send({ k: 'on', id: ++this.uid, i, m, v, t, p, d: sec, tone }); if (p >= 0) this.plans.push({ t, p, i, m, v, d: sec, s: dir })
  }
  /** Cảnh nền menu: lâu lâu đổi vòng hợp âm, đổi người solo cho đỡ nhàm. */
  private show(dt: number) { this.quiet += dt; const s = this.state; if (this.quiet < 16) return; this.quiet = 0; const i = floor(this.r() * s.pl.length); s.pl[i].solo = 6; s.star = i; this.ev.push('solo', { a: i }); if (this.r() < 0.5) { const l = Object.entries(PROG).filter(([, c]) => !!c.minor === (s.mode === 'minor')).map(([k]) => k); s.prog = pick(this.r, l) } }
  private finish() { const s = this.state; this.ctx.players.forEach((_, i) => this.hush(i)); if (s.tape === 'play') this.stopPlay(); s.tape = 'off'; s.phase = 'end'; this.plans = []; this.act = []; s.pl.forEach((p) => { p.bow = 4.4; p.h = [] }); this.tail = 4.6; this.out({ k: 'off', id: -2, t: 0 }); this.out({ k: 'fx', n: 'ovation' }); this.ev.push('end', {}) }
  private over() {
    const s = this.state, P = this.ctx.players, n = this.stat; s.phase = 'over'
    // Mỗi người một danh hiệu vui, không xếp hạng
    const best = (f: (x: (typeof n)[number]) => number) => { const v = n.map(f), m = max(...v); return m > 0 ? v.indexOf(m) : -1 }, tag: Text[] = P.map((_, i) => msg('{0} hết mình, {1} nốt', msg(SPEC[s.pl[i].i].name), n[i].n)), used = new Set<number>(), give = (i: number, t: (x: (typeof n)[number]) => Text) => { if (i >= 0 && !used.has(i)) { used.add(i); tag[i] = t(n[i]) } }
    give(best((x) => (x.use.size > 2 ? x.use.size : 0)), (x) => msg('Một mình cả ban: {0} nhạc cụ', x.use.size)); give(best((x) => x.loops), (x) => msg('Phù thuỷ vòng lặp: {0} lớp', x.loops)); give(best((x) => (x.long > 4 ? x.long : 0)), (x) => msg('Hơi dài nhất xóm: ngân {0} giây', round(x.long))); give(best((x) => x.solo), (x) => msg('Ngôi sao đứng giữa sân khấu: {0} lần solo', x.solo)); give(best((x) => (x.n > 60 ? x.n : 0)), (x) => msg('Tay không biết mỏi: {0} nốt', x.n))
    P.forEach((p, i) => { if (p.bot) tag[i] = msg('Nhạc công đệm tận tuỵ'); else if (!n[i].n) tag[i] = msg('Khán giả trung thành nhất') })
    this.ctx.end({ title: msg('Khán giả đứng dậy vỗ tay!'), rows: P.map((p, i) => ({ id: p.id, name: p.name, color: p.color, rank: 1, detail: tag[i] })) })
  }
}
