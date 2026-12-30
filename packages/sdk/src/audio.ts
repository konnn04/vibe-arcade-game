/** Âm thanh là bản thu CC0 đóng sẵn trong máy chủ (nguồn: sound/CREDITS.md), không cần internet. */
import clips from './sound/sfx.json'
import songs from './sound/music.json'

let ac: AudioContext | null = null
type Channel = 'music' | 'effects'
let outputs: Record<Channel, GainNode>
function readMute(channel: Channel) {
  try { return localStorage.getItem('arcade.mute.' + channel) === '1' } catch { return false }
}
let muted = { music: readMute('music'), effects: readMute('effects') }
const listeners = new Set<() => void>()
export const getMuted = (): Readonly<typeof muted> => muted
export function subscribeAudio(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
/** Tắt ở đầu ra để nhạc, động cơ và các âm đang phát vẫn chạy đúng nhịp. */
export function setMuted(channel: Channel, off: boolean) {
  if (muted[channel] === off) return
  muted = { ...muted, [channel]: off }
  if (ac) outputs[channel].gain.setTargetAtTime(off ? 0 : 1, ac.currentTime, 0.015)
  try { localStorage.setItem('arcade.mute.' + channel, off ? '1' : '0') } catch { /* chỉ lưu trong phiên */ }
  listeners.forEach((listener) => listener())
}

let noise: AudioBuffer

export function unlockAudio() {
  if (!ac) {
    const C = window.AudioContext ?? (window as any).webkitAudioContext
    if (!C) return
    const ctx: AudioContext = new C()
    ac = ctx
    const comp = ctx.createDynamicsCompressor()
    const master = ctx.createGain()
    master.gain.value = 0.55
    master.connect(comp).connect(ctx.destination)
    const output = (channel: Channel) => {
      const node = ctx.createGain()
      node.gain.value = muted[channel] ? 0 : 1
      node.connect(master)
      return node
    }
    outputs = { music: output('music'), effects: output('effects') }
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  void loadBank()
  if (ac.state !== 'running') void ac.resume().then(startTrack)
  else if (!playing) void startTrack()
}

function env(vol: number, at: number, dur: number, attack = 0.004) {
  const g = ac!.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), at + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  g.connect(outputs.effects)
  return g
}
function tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0) {
  const at = ac!.currentTime + delay
  const o = ac!.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(f0, at)
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + dur)
  o.connect(env(vol, at, dur))
  o.start(at)
  o.stop(at + dur + 0.02)
}
function hiss(type: BiquadFilterType, f0: number, f1: number, dur: number, vol: number, delay = 0, q = 0.8) {
  const at = ac!.currentTime + delay
  const s = ac!.createBufferSource()
  s.buffer = noise
  s.loop = true
  const f = ac!.createBiquadFilter()
  f.type = type
  f.Q.value = q
  f.frequency.setValueAtTime(f0, at)
  f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), at + dur)
  s.connect(f).connect(env(vol, at, dur))
  s.start(at, Math.random() * 0.5)
  s.stop(at + dur + 0.02)
}

/** Mọi hiệu ứng nằm chung một tệp; mỗi tên có vài bản thu, chọn ngẫu nhiên cho khỏi lặp. */
type Clip = [start: number, len: number]
const bank = clips as unknown as Record<string, [gain: number, ...Clip[]]>
let sprite: AudioBuffer | null = null
let shift = 0
let asked = false
const decode = async (url: string) => ac!.decodeAudioData(await (await fetch(url)).arrayBuffer())
/** Tải một lần rồi phát từng mẫu ngắn qua kênh hiệu ứng. */
export async function loadEffects(url: string) {
  if (!ac) return
  const buffer = await decode(url)
  return (offset: number, duration: number, volume: number) => {
    if (!ac || !sfxOn || muted.effects) return
    const source = ac.createBufferSource(), gain = ac.createGain()
    source.buffer = buffer
    gain.gain.value = volume
    source.connect(gain).connect(outputs.effects)
    source.onended = () => gain.disconnect()
    source.start(ac.currentTime, offset, duration)
  }
}
async function loadBank() {
  if (asked) return
  asked = true
  try {
    const b = await decode(new URL('./sound/sfx.mp3', import.meta.url).href)
    // Mỗi trình duyệt giải mã mp3 lệch một chút: đo theo tiếng gõ mốc đặt ở giây 0,1
    const d = b.getChannelData(0)
    let top = 0, at = 0
    for (let i = 0; i < b.sampleRate * 0.25; i++) if (Math.abs(d[i]) > top) { top = Math.abs(d[i]); at = i }
    shift = at / b.sampleRate - 0.1
    if (Math.abs(shift) > 0.12) shift = 0
    sprite = b
  } catch { asked = false }
}

let sfxOn = true
/** Cảnh nền sau menu chạy câm, chỉ còn nhạc. */
export const setSfx = (on: boolean) => { sfxOn = on }
const lastPlay: Record<string, number> = {}
const lastPick: Record<string, number> = {}
/** Nhạc hiệu và tiếng báo phải đúng cao độ, còn lại lệch nhẹ mỗi lần cho tự nhiên. */
const tuned = new Set(['win', 'lose', 'go', 'heal', 'down', 'tick', 'beep', 'ok', 'wave', 'heart', 'bell'])
let live = 0
export function sfx(name: string, vol = 1) {
  if (!ac || ac.state !== 'running' || !sprite || vol < 0.02 || (!sfxOn && name !== 'click')) return
  const now = ac.currentTime
  if (now - (lastPlay[name] ?? -1) < 0.03) return
  const e = bank[name]
  if (!e || (live > 28 && vol < 0.5)) return
  lastPlay[name] = now
  let k = 1 + Math.floor(Math.random() * (e.length - 1))
  if (k === lastPick[name] && e.length > 2) k = (k % (e.length - 1)) + 1
  lastPick[name] = k
  const [at, len] = e[k] as Clip, s = ac.createBufferSource(), g = ac.createGain()
  s.buffer = sprite
  s.playbackRate.value = tuned.has(name) ? 1 : 0.94 + Math.random() * 0.12
  g.gain.value = e[0] * Math.min(vol, 1.3) * 1.25
  s.connect(g).connect(outputs.effects)
  s.onended = () => { live--; g.disconnect() }
  live++
  s.start(now, Math.max(0, at + shift), len)
}

const talks: Record<string, Promise<{ b: AudioBuffer; late: number }>> = {}, mouths: Record<string, { s: AudioBufferSourceNode; g: GainNode }> = {}
/** Đọc một câu trong tệp lời thoại; tải lần đầu mà chậm quá một giây rưỡi thì bỏ câu đó. Nhạc nhỏ lại trong lúc nói. */
export function talk(url: string, [at, len]: Clip, vol: number, by: string) {
  if (!ac || ac.state !== 'running' || !sfxOn || muted.effects) return
  const asked = ac.currentTime
  talks[url] ??= decode(url).then((b) => {
    const d = b.getChannelData(0); let top = 0, k = 0
    for (let i = 0; i < b.sampleRate * 0.25; i++) if (Math.abs(d[i]) > top) { top = Math.abs(d[i]); k = i }
    const late = k / b.sampleRate - 0.1
    return { b, late: Math.abs(late) > 0.12 ? 0 : late }
  })
  talks[url].then(({ b, late }) => {
    const now = ac!.currentTime, old = mouths[by]
    if (now - asked > 1.5 || !sfxOn) return
    if (old) { old.g.gain.setTargetAtTime(0, now, 0.02); old.s.stop(now + 0.12) }
    const s = ac!.createBufferSource(), g = ac!.createGain(), me = { s, g }
    s.buffer = b; g.gain.value = vol * 1.5; s.connect(g).connect(outputs.effects); mouths[by] = me
    s.onended = () => { g.disconnect(); if (mouths[by] === me) delete mouths[by] }
    if (playing) { const m = playing.g.gain; m.setTargetAtTime(level() * 0.45, now, 0.08); m.setTargetAtTime(level(), now + len, 0.3) }
    s.start(now, Math.max(0, at + late), len)
  }).catch(() => { delete talks[url] })
}

/** Tiếng máy xe chạy liên tục: bản thu máy thật, vòng tua càng cao phát càng nhanh. */
export class EngineSound {
  private s?: AudioBufferSourceNode
  private g?: GainNode
  private f?: BiquadFilterNode
  set(rev: number, vol: number) {
    if (!ac || ac.state !== 'running' || !sprite) return
    if (!this.s) {
      const [at, len] = bank.engine[1], r = sprite.sampleRate, n = Math.floor(len * r) - 200, b = ac.createBuffer(1, n, r)
      b.getChannelData(0).set(sprite.getChannelData(0).subarray(Math.round((at + shift) * r), Math.round((at + shift) * r) + n))
      this.s = ac.createBufferSource()
      this.s.buffer = b
      this.s.loop = true
      this.g = ac.createGain()
      this.g.gain.value = 0
      this.f = ac.createBiquadFilter()
      this.f.type = 'lowpass'
      this.s.connect(this.f).connect(this.g).connect(outputs.effects)
      this.s.start(0, Math.random() * 0.4)
    }
    const t = ac.currentTime
    this.s.playbackRate.setTargetAtTime(0.7 + rev * 1.5, t, 0.05)
    this.f!.frequency.setTargetAtTime(500 + rev * 3200, t, 0.05)
    this.g!.gain.setTargetAtTime(vol * 1.6, t, 0.06)
  }
  stop() { try { this.s?.stop() } catch { /* đã dừng */ } this.s = undefined; this.g?.disconnect() }
}

export interface PackMap { one: Record<string, [number, ...Clip[]]>; loop: Record<string, [gain: number, at: number, len: number]> }
/** Bộ âm riêng của một game trong một tệp: tiếng ngắn chọn ngẫu nhiên, và vòng lặp chỉnh được to nhỏ, nhanh chậm khi đang chạy. */
export class SoundPack {
  private buf?: AudioBuffer
  private late = 0
  private asked = false
  private runs = new Map<string, { s: AudioBufferSourceNode; g: GainNode; v: number }>()
  constructor(private url: string, private map: PackMap) {}
  private ready() {
    if (!ac || ac.state !== 'running') return false
    if (!this.asked) {
      this.asked = true
      decode(this.url).then((b) => {
        const d = b.getChannelData(0); let top = 0, at = 0
        for (let i = 0; i < b.sampleRate * 0.25; i++) if (Math.abs(d[i]) > top) { top = Math.abs(d[i]); at = i }
        this.late = at / b.sampleRate - 0.1; if (Math.abs(this.late) > 0.12) this.late = 0
        this.buf = b
      }).catch(() => { this.asked = false })
    }
    return !!this.buf && sfxOn
  }
  play(name: string, vol = 1, rate = 1) {
    if (!this.ready() || vol < 0.02 || live > 28 && vol < 0.4) return
    const [gain, ...l] = this.map.one[name], [at, len] = l[Math.floor(Math.random() * l.length)], s = ac!.createBufferSource(), g = ac!.createGain()
    s.buffer = this.buf!; s.playbackRate.value = rate * (0.92 + Math.random() * 0.16); g.gain.value = gain * Math.min(vol, 1.4) * 1.25
    s.connect(g).connect(outputs.effects); s.onended = () => { live--; g.disconnect() }; live++; s.start(ac!.currentTime, Math.max(0, at + this.late), len)
  }
  /** Âm lượng 0 thì vòng lặp tự tắt sau một nhịp. */
  loop(name: string, vol: number, rate = 1) {
    const on = this.ready(), r = this.runs.get(name)
    if (!on || vol < 0.01) { if (r) { this.runs.delete(name); r.g.gain.setTargetAtTime(0, ac!.currentTime, 0.12); r.s.stop(ac!.currentTime + 0.7); r.s.onended = () => r.g.disconnect() } return }
    const [gain, at, len] = this.map.loop[name]
    let q = r
    if (!q) {
      const s = ac!.createBufferSource(), g = ac!.createGain(); s.buffer = this.buf!; s.loop = true; s.loopStart = at + this.late; s.loopEnd = at + this.late + len
      g.gain.value = 0; s.connect(g).connect(outputs.effects); s.start(0, s.loopStart + Math.random() * len); this.runs.set(name, (q = { s, g, v: -1 }))
    }
    if (Math.abs(q.v - vol) > 0.004) { q.v = vol; q.g.gain.setTargetAtTime(vol * gain * 1.25, ac!.currentTime, 0.09) }
    q.s.playbackRate.setTargetAtTime(rate, ac!.currentTime, 0.09)
  }
  stop() { for (const [, r] of this.runs) { try { r.s.stop() } catch { /* đã dừng */ } r.g.disconnect() } this.runs.clear() }
}

/** Tên bài → [mốc quay về, mốc hết vòng], giây. Một không khí có thể có vài bài: action, action1… */
const loops = songs as unknown as Record<string, [from: number, to: number]>
const files = import.meta.glob('./sound/m_*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
/** Bài dùng riêng cho một lúc, mượn trong kho: khúc hùng tráng khi thắng trận. */
export const CUES: Record<string, string[]> = { victory: ['battle'] }
const mood = (name: string) => CUES[name] ?? Object.keys(loops).filter((k) => k.replace(/\d+$/, '') === name)
let song = ''
const heard: Record<string, string> = {}
const queues: Record<string, string[]> = {}
let current = ''
let playing: { s: AudioBufferSourceNode; g: GainNode } | null = null
let low = false
const level = () => (low ? 0.14 : 0.5)
/** Tạm dừng thì nhạc nhỏ lại chứ không tắt, chơi tiếp là to lên đúng chỗ đang nghe. */
export function duckMusic(on: boolean) { low = on; if (ac && playing) playing.g.gain.setTargetAtTime(level(), ac.currentTime, 0.25) }
function hush(sec: number) {
  if (!ac || !playing) return
  const { s, g } = playing
  g.gain.setTargetAtTime(0, ac.currentTime, sec / 3)
  s.stop(ac.currentTime + sec)
  s.onended = () => g.disconnect()
  playing = null
}
async function startTrack() {
  const name = current, pick = mood(name), url = files[`./sound/m_${song}.mp3`]
  if (!ac || ac.state !== 'running' || playing || !pick.length || !url) return
  try {
    const track = song, b = await decode(url)
    if (current !== name || song !== track || playing) return
    const s = ac.createBufferSource(), g = ac.createGain(), [from, to] = loops[track]
    s.buffer = b
    s.loop = true
    s.loopStart = from
    s.loopEnd = Math.min(to, b.duration)
    g.gain.value = 0
    g.gain.setTargetAtTime(level(), ac.currentTime, 0.3)
    s.connect(g).connect(outputs.music)
    s.start()
    playing = { s, g }
    // Đổi bài ở cuối vòng đầu thay vì phát lặp một đoạn nhiều lần.
    if (pick.length > 1) setTimeout(() => {
      if (playing?.s === s) swap(1.4)
    }, Math.max(1, s.loopEnd - 0.7) * 1000)
  } catch { /* mất mạng thì chơi không nhạc */ }
}
export function playMusic(name: string | null) {
  if ((name ?? '') === current) return
  current = name ?? ''
  swap(0.8)
}
/** Chọn một bài khác bài vừa nghe trong cùng không khí. */
function swap(fade: number) {
  let queue = queues[current]
  if (!queue?.length) {
    queue = queues[current] = mood(current)
    for (let i = queue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[queue[i], queue[j]] = [queue[j], queue[i]]
    }
    const last = queue.length - 1
    if (last > 0 && queue[last] === heard[current]) [queue[last], queue[0]] = [queue[0], queue[last]]
  }
  song = queue.pop() ?? ''
  heard[current] = song
  hush(fade)
  void startTrack()
}
/** Một bài thu sẵn chạy bám theo giờ của trận: gọi at() mỗi khung hình. off là giây trong tệp ứng với giờ 0. */
export class Tape {
  private b: AudioBuffer | null = null; private s: AudioBufferSourceNode | null = null; private g: GainNode | null = null; private t0 = 0; private busy = false; private bad = false; private last = -99; private seen = 0; private rate = 1; private err = 0
  constructor(private url: string, private off = 0, private vol = 0.85) {}
  at(t: number, live: boolean) {
    if (!ac || ac.state !== 'running') return
    if (!this.b) { if (!this.busy && !this.bad) { this.busy = true; decode(this.url).then((b) => (this.b = b), () => (this.bad = true)).finally(() => (this.busy = false)) } return }
    if (!live) return this.stop(0.28)
    const now = ac.currentTime, want = now - t
    if (this.s) {
      // Đo mỗi khung hình thì nhiễu, nên lọc cho êm. Lệch ít thì phát nhanh chậm vài phần trăm để đuổi kịp, tai không nhận ra; chỉ lệch hẳn mới đặt lại.
      this.t0 -= (this.rate - 1) * (now - this.seen); this.seen = now
      this.err += (this.t0 - want - this.err) * 0.06
      if (Math.abs(this.err) < 0.25 || now - this.last < 0.7) {
        const e = this.err, rate = Math.abs(e) > (this.rate === 1 ? 0.03 : 0.008) ? 1 + Math.max(-0.025, Math.min(0.025, e * 0.5)) : 1
        if (Math.abs(rate - this.rate) > 0.002 || (rate === 1 && this.rate !== 1)) { this.rate = rate; this.s.playbackRate.setValueAtTime(rate, now) }
        return
      }
    }
    const back = !this.s && t > 0.5; this.stop(); const at = t + this.off, when = Math.max(ac.currentTime, ac.currentTime - at); if (at >= this.b.duration) return
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = this.b; g.gain.value = 0; g.gain.setTargetAtTime(this.vol, when, back ? 0.22 : 0.01); s.connect(g).connect(outputs.music); s.start(when, Math.max(0, at)); this.s = s; this.g = g; this.t0 = want; this.last = this.seen = ac.currentTime; this.rate = 1; this.err = 0
  }
  /** fade: nhỏ dần nhanh hay chậm (giây), tạm dừng thì để chậm. */
  stop(fade = 0.02) { if (!this.s || !ac) return; const g = this.g!, v = g.gain.value; g.gain.cancelScheduledValues(0); g.gain.setValueAtTime(v, ac.currentTime); g.gain.setTargetAtTime(0, ac.currentTime, fade); this.s.stop(ac.currentTime + fade * 5 + 0.05); this.s.onended = () => g.disconnect(); this.s = null }
}
/** Giải mã một tệp nhạc bất kỳ mà trình duyệt đọc được. */
export async function decodeFile(b: ArrayBuffer) { const c = new OfflineAudioContext(1, 1, 44100); return c.decodeAudioData(b) }
/** Cho game tự chơi nhạc theo giờ của mình: at tính theo audioNow(). */
export const audioNow = () => (ac?.state === 'running' ? ac.currentTime : -1)
export const voice = (type: OscillatorType, f0: number, f1: number, dur: number, vol: number, at: number) => { if (ac?.state === 'running') tone(type, f0, f1, dur, vol, Math.max(0, at - ac.currentTime)) }
export const noiseHit = (type: BiquadFilterType, f0: number, f1: number, dur: number, vol: number, at: number, q = 0.8) => { if (ac?.state === 'running') hiss(type, f0, f1, dur, vol, Math.max(0, at - ac.currentTime), q) }
