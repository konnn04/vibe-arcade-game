import { getMuted, subscribeAudio } from '@arcade/sdk/audio'
import bankJson from './bank.json'
import { KIT, SPEC, type Inst } from './music'
import type { BandGame, Place, Snd } from './sim'
/** Mẫu: [nốt hoặc tên, bắt đầu, dài, đầu vòng lặp, cuối vòng lặp], giây trong tệp. */
type Sample = [number | string, number, number, number?, number?]
const BANK = bankJson as unknown as Record<string, Sample[]>
const files = import.meta.glob('./assets/*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const STOPS = ['organ', 'organ2', 'organ3']
/** Tệp mẫu của nhạc cụ theo giọng đang chọn. */
export const bankOf = (i: Inst, tone = 0) => (i === 'organ' ? STOPS[tone] ?? 'organ' : i === 'nhi' ? 'erhu' : i === 'sao' ? 'dizi' : i === 'violin' && tone === 1 ? 'pizz' : i)
/** Chỗ đứng trên sân khấu, trái phải. */
const PAN = [-0.12, 0.2, -0.38, 0.42, -0.55, 0.58, -0.3, 0.3]
/** Độ vang theo bối cảnh: [dài (giây), lượng, trễ đầu]. */
const ROOM: Record<Place, [number, number, number]> = { dinh: [0.9, 0.14, 0.02], cafe: [0.55, 0.12, 0.008], lights: [2.1, 0.22, 0.028], river: [1.5, 0.17, 0.06], studio: [0.3, 0.08, 0.004] }
interface V { id: number; i: Inst; m: number; src: AudioBufferSourceNode; g: GainNode; rate: number; vel: number; hold: boolean; end: number; p: number; piece?: string }

/** Bộ máy phát mẫu. Nhận AudioContext bất kỳ nên đo được bằng OfflineAudioContext. */
export class Synth {
  master: GainNode; private lim: WaveShaperNode; private dry: GainNode; private wet: GainNode; private conv: ConvolverNode | null = null; private pans: (StereoPannerNode | null)[] = []
  private bufs = new Map<string, { b: AudioBuffer; sh: number }>(); private asked = new Map<string, Promise<void>>(); voices: V[] = []; private place = ''; muted = getMuted().music; vol = 1; private duck = 1
  constructor(public ac: BaseAudioContext, private rich: boolean, public level = 1) {
    this.master = ac.createGain(); this.master.gain.value = this.muted ? 0 : level; this.dry = ac.createGain(); this.wet = ac.createGain(); this.wet.gain.value = 0
    // Chặn đỉnh bằng đường cong mềm: không thêm chút trễ nào, khác với bộ nén có đệm nhìn trước 6 ms
    this.lim = ac.createWaveShaper(); const n = 4097, c = new Float32Array(n); for (let k = 0; k < n; k++) { const x = ((k / (n - 1)) * 2 - 1) * 3, a = Math.abs(x), y = a < 0.6 ? a : 0.6 + 0.37 * Math.tanh((a - 0.6) / 0.37); c[k] = Math.sign(x) * y } this.lim.curve = c
    const pre = ac.createGain(); pre.gain.value = 1 / 3; this.dry.connect(this.master); this.wet.connect(this.master); this.master.connect(pre).connect(this.lim).connect(ac.destination)
    if (rich) { this.conv = ac.createConvolver(); this.conv.connect(this.wet) }
  }
  private pan(p: number): AudioNode { if (!this.rich || !this.ac.createStereoPanner) return this.dry; const k = p < 0 ? 8 : p % 8; let n = this.pans[k]; if (!n) { n = this.pans[k] = this.ac.createStereoPanner(); n.pan.value = p < 0 ? 0 : PAN[k]; n.connect(this.dry); if (this.conv) n.connect(this.conv) } return n }
  room(p: Place) {
    if (p === this.place || !this.conv) return; this.place = p; const [len, amt, pre] = ROOM[p], R = this.ac.sampleRate, n = Math.ceil((len + pre) * R), b = this.ac.createBuffer(2, n, R)
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let lp = 0; for (let i = Math.floor(pre * R); i < n; i++) { const t = (i / R - pre) / len; lp += ((Math.random() * 2 - 1) - lp) * (0.75 - 0.55 * t); d[i] = lp * Math.exp(-6.2 * t) } }
    this.conv.buffer = b; this.wet.gain.setTargetAtTime(amt * 1.6, this.ac.currentTime, 0.2)
  }
  ready(i: Inst, tone = 0) { return this.bufs.has(bankOf(i, tone)) }
  load(name: string, raw?: AudioBuffer): Promise<void> {
    let p = this.asked.get(name); if (p) return p
    p = (async () => { const b = raw ?? (await this.ac.decodeAudioData(await (await fetch(files[`./assets/${name}.mp3`])).arrayBuffer()))
      // Mỗi trình duyệt giải mã mp3 lệch một chút: đo theo tiếng mốc đặt ở giây 0,1
      const d = b.getChannelData(0); let top = 0, at = 0; for (let i = 0; i < b.sampleRate * 0.18; i++) if (Math.abs(d[i]) > top) { top = Math.abs(d[i]); at = i } const sh = at / b.sampleRate - 0.1; this.bufs.set(name, { b, sh: Math.abs(sh) > 0.08 ? 0 : sh }) })().catch(() => { this.asked.delete(name) }) as Promise<void>
    this.asked.set(name, p); return p
  }
  async loadAll(first: Inst[] = []) { for (const i of first) await this.load(bankOf(i)); for (const n of Object.keys(BANK)) await this.load(n) }
  on(id: number, i: Inst, m: number, v: number, at: number, o: { d?: number; x?: number; tone?: number; leg?: boolean; soft?: boolean; p?: number } = {}) {
    const S = SPEC[i], name = bankOf(i, o.tone), q = this.bufs.get(name); if (!q) { void this.load(name); return false }
    const ac = this.ac, now = ac.currentTime, t = Math.max(at, now), L = BANK[name], kit = S.kind === 'kit', p = o.p ?? 0; let s: Sample | undefined, rate = 1
    if (kit) { const k = KIT[i as 'drums'][m]; if (!k) return false; s = L.find((x) => x[0] === k.s[v > 0.62 ? 1 : 0]); if (i === 'drums' && (m === 3 || m === 4)) for (const w of this.voices) if (w.i === i && w.piece === 'hh_o' && w.p === p) this.cut(w, t, 0.03); rate = 0.985 + Math.random() * 0.03 }
    else { let d = 99; for (const x of L) { const e = Math.abs((x[0] as number) - m); if (e < d) { d = e; s = x } } rate = 2 ** ((m - (s![0] as number)) / 12) }
    if (!s) return false
    if (S.ring && !kit) for (const w of this.voices) if (w.i === i && w.m === m && w.p === p) this.cut(w, t, 0.04)
    const [, a, len, l0, l1] = s, src = ac.createBufferSource(), g = ac.createGain(), looped = l0 !== undefined, off = a + q.sh, leg = !!o.leg && looped, vol = S.gain * (S.hold ? 0.25 + 0.75 * v : kit ? 0.3 + 0.7 * v : 0.12 + 0.88 * v ** 1.5), bend = 2 ** ((o.x ?? 0) / 12)
    src.buffer = q.b; src.playbackRate.value = rate * bend; if (looped) { src.loop = true; src.loopStart = off + l0!; src.loopEnd = off + l1! }
    // Luyến, hay nối lại sau khi rớt mạng: vào thẳng khúc ngân, bỏ tiếng lấy hơi
    const soft = leg || o.soft; g.gain.setValueAtTime(soft ? 0.0001 : vol, t); if (soft) g.gain.linearRampToValueAtTime(vol, t + (leg ? 0.045 : 0.12))
    let node: AudioNode = src; if (!S.hold && !kit && this.rich) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.min(19000, 1500 + v * v * 17000 + m * 12); f.Q.value = 0.3; src.connect(f); node = f }
    node.connect(g).connect(this.pan(p)); const start = off + (soft && looped ? Math.max(0, l0! - 0.2) : 0); if (looped) src.start(t, start); else src.start(t, start, len)
    const w: V = { id, i, m, src, g, rate, vel: v, hold: looped, end: looped ? Infinity : t + len / rate, p, piece: kit ? (s[0] as string) : undefined }; src.onended = () => { g.disconnect(); const k = this.voices.indexOf(w); if (k >= 0) this.voices.splice(k, 1) }; this.voices.push(w)
    if (o.d !== undefined && !kit && o.d < 8 && (looped || !S.ring)) this.cut(w, t + Math.max(0.05, o.d), S.rel, true)
    if (this.voices.length > (this.rich ? 72 : 28)) { const x = this.voices.find((y) => !y.hold && y !== w) ?? this.voices[0]; this.cut(x, now, 0.03) }
    this.mix(); return true
  }
  /** Càng nhiều tiếng cùng lúc thì hạ nhẹ tổng, tránh chói tai. */
  private mix() { const n = this.voices.length, k = 1 / Math.sqrt(1 + Math.max(0, n - 3) * 0.045); if (Math.abs(k - this.duck) > 0.03) { this.duck = k; this.apply(0.08) } }
  apply(sm = 0.05) { this.master.gain.setTargetAtTime(this.muted ? 0 : this.level * this.vol * this.duck, this.ac.currentTime, sm) }
  private cut(w: V, t: number, rel: number, later = false) { try { const g = w.g.gain; if (!later) g.cancelScheduledValues(t); g.setTargetAtTime(0, t, rel / 3); w.src.stop(t + rel * 2.2) } catch { /* đã dừng */ } if (!later) { const k = this.voices.indexOf(w); if (k >= 0) this.voices.splice(k, 1) } }
  off(id: number, at = 0) { const t = Math.max(at, this.ac.currentTime); for (const w of [...this.voices]) if (w.id === id) { const S = SPEC[w.i]; if (S.ring && !w.hold) { w.id = -9; continue } this.cut(w, t, w.hold || w.i !== 'piano' ? S.rel : S.rel + Math.max(0, 60 - w.m) * 0.004) } }
  mod(id: number, x: number, v: number) { const t = this.ac.currentTime; for (const w of this.voices) if (w.id === id) { w.src.playbackRate.setTargetAtTime(w.rate * 2 ** (x / 12), t, 0.015); if (w.hold) w.g.gain.setTargetAtTime(SPEC[w.i].gain * (0.05 + 0.95 * v), t, 0.03) } }
  all(rel = 0.12) { const t = this.ac.currentTime; for (const w of [...this.voices]) this.cut(w, t, rel) }
}

/** Bộ máy của màn hình chính và của điện thoại (mỗi trang một cái). */
class Engine {
  syn: Synth | null = null; private anchor = NaN; private seen = 0; private timer = 0; private users = 0; private shut = false
  /** Giờ của lần phát trực tiếp gần nhất, cho bài đo độ trễ. */
  last = { at: 0, m: 0, n: 0 }
  private unsubscribe?: () => void
  private updateMute = () => {
    const s = this.syn, m = getMuted().music
    if (s && s.muted !== m) { s.muted = m; s.apply(0.015) }
  }
  start(rich: boolean, level = 1) {
    this.users++; this.anchor = NaN; this.shut = false
    if (!this.syn) { const C = window.AudioContext ?? (window as any).webkitAudioContext; if (!C) return; this.syn = new Synth(new C({ latencyHint: 'interactive' }), rich, level) }
    this.unsubscribe ??= subscribeAudio(this.updateMute)
    this.syn.muted = getMuted().music
    this.syn.level = level; this.syn.apply(); this.wake(); if (rich) { void this.syn.loadAll(['piano', 'drums', 'bass', 'guitar']); clearInterval(this.timer); this.timer = window.setInterval(this.watch, 150) }
    if (new URLSearchParams(location.search).has('dev')) (window as any).__band = this
  }
  wake() { const a = this.syn?.ac as AudioContext | undefined; if (a && a.state !== 'running') void a.resume().catch(() => {}) }
  /** Tạm dừng hay thoát game: không còn nhịp nào tới thì nhả hết. */
  private watch = () => {
    const s = this.syn; if (!s) return; if (performance.now() - this.seen > 350 && s.voices.length) { s.all(0.25); this.anchor = NaN }
  }
  /** Neo giờ mô phỏng vào đồng hồ âm thanh. */
  sync(g: BandGame) { const s = this.syn; this.seen = performance.now(); if (!s || s.ac.state !== 'running') { this.wake(); return } const a = s.ac.currentTime - g.t; if (Number.isNaN(this.anchor) || Math.abs(a - this.anchor) > 0.09) this.anchor = a; else this.anchor += (a - this.anchor) * 0.01; s.room(g.place); if (s.vol !== g.vol) { s.vol = g.vol; s.apply() } }
  play(x: Snd) {
    const s = this.syn; if (!s || this.shut || s.ac.state !== 'running') return; const at = (t: number) => (t && !Number.isNaN(this.anchor) ? this.anchor + t : 0)
    if (x.k === 'on') { s.on(x.id, x.i, x.m, x.v, at(x.t), { d: x.d, x: x.x, tone: x.tone, leg: x.leg, soft: !!x.soft, p: x.p }); if (!x.t) this.last = { at: performance.timeOrigin + performance.now(), m: x.m, n: this.last.n + 1 } }
    else if (x.k === 'off') { if (x.id < 0) s.all(x.id === -2 ? 0.7 : 0.12); else s.off(x.id, at(x.t)) } else if (x.k === 'mod') s.mod(x.id, x.x, x.v)
    else if (x.k === 'click') s.on(0, 'drums', 2, x.v > 0.8 ? 0.8 : 0.45, at(x.t), { p: -1 })
    else void this.fx(x.n)
  }
  private async fx(n: string) { const { sfx } = await import('@arcade/sdk/audio'); if (n === 'pop') { sfx('cork', 0.7); sfx('swish', 0.5) } else { sfx(n === 'ovation' ? 'crowd' : n, 0.7); if (n === 'ovation') sfx('clap', 0.8) } }
  stop() { if (--this.users > 0) return; this.users = 0; this.shut = true; this.unsubscribe?.(); this.unsubscribe = undefined; clearInterval(this.timer); this.syn?.all(0.2) }
}
export const engine = new Engine()
