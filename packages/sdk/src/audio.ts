/** Âm thanh tổng hợp bằng WebAudio: không cần file, chạy được khi không có internet. */
let ac: AudioContext | null = null
let master: GainNode
let noise: AudioBuffer

export function unlockAudio() {
  if (!ac) {
    const C = window.AudioContext ?? (window as any).webkitAudioContext
    if (!C) return
    const ctx: AudioContext = new C()
    ac = ctx
    const comp = ctx.createDynamicsCompressor()
    master = ctx.createGain()
    master.gain.value = 0.55
    master.connect(comp).connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  if (ac.state !== 'running') void ac.resume()
}
export const audioReady = () => ac?.state === 'running'
export function setMuted(m: boolean) { if (ac) master.gain.setTargetAtTime(m ? 0 : 0.55, ac.currentTime, 0.02) }

function env(vol: number, at: number, dur: number, attack = 0.004) {
  const g = ac!.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), at + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  g.connect(master)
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

const recipes: Record<string, (v: number) => void> = {
  click: (v) => tone('square', 620, 420, 0.05, 0.12 * v),
  tick: (v) => tone('triangle', 520, 500, 0.12, 0.4 * v),
  go: (v) => { tone('triangle', 1040, 1040, 0.5, 0.45 * v); tone('sawtooth', 520, 520, 0.4, 0.1 * v) },
  pickup: (v) => [660, 880, 1320].forEach((f, i) => tone('square', f, f, 0.09, 0.12 * v, i * 0.06)),
  item: (v) => { tone('square', 440, 990, 0.14, 0.16 * v) },
  boost: (v) => { hiss('bandpass', 500, 4200, 0.7, 0.5 * v); tone('sawtooth', 120, 420, 0.5, 0.2 * v) },
  shield: (v) => { tone('sine', 400, 900, 0.35, 0.35 * v); tone('sine', 604, 1350, 0.35, 0.2 * v) },
  hit: (v) => { hiss('lowpass', 1800, 200, 0.22, 0.6 * v); tone('sine', 160, 60, 0.2, 0.5 * v) },
  spin: (v) => { hiss('bandpass', 2600, 700, 0.6, 0.35 * v, 0, 5); tone('triangle', 700, 180, 0.6, 0.25 * v) },
  launch: (v) => { hiss('bandpass', 900, 3000, 0.5, 0.5 * v); tone('sawtooth', 200, 700, 0.3, 0.12 * v) },
  boom: (v) => { hiss('lowpass', 2400, 60, 1.1, 1 * v); tone('sine', 110, 28, 0.8, 0.9 * v) },
  zap: (v) => { hiss('highpass', 5000, 900, 0.5, 0.5 * v); tone('sawtooth', 1800, 60, 0.4, 0.2 * v) },
  pistol: (v) => { hiss('lowpass', 5200, 400, 0.12, 0.6 * v); tone('square', 260, 60, 0.07, 0.25 * v) },
  smg: (v) => { hiss('lowpass', 6500, 700, 0.08, 0.45 * v); tone('square', 320, 90, 0.05, 0.18 * v) },
  shotgun: (v) => { hiss('lowpass', 4600, 120, 0.5, 1 * v); tone('sine', 150, 35, 0.35, 0.8 * v) },
  flame: (v) => hiss('bandpass', 700, 320, 0.16, 0.5 * v, 0, 0.7),
  ball: (v) => { tone('sine', 2900, 2500, 0.035, 0.5 * v); tone('triangle', 1450, 1200, 0.05, 0.3 * v); hiss('highpass', 5200, 4200, 0.018, 0.3 * v) },
  rail: (v) => { tone('sine', 190, 110, 0.12, 0.5 * v); hiss('lowpass', 700, 260, 0.08, 0.3 * v) },
  cue: (v) => { tone('triangle', 900, 620, 0.05, 0.5 * v); hiss('bandpass', 2300, 1500, 0.04, 0.5 * v, 0, 2) },
  pot: (v) => { tone('sine', 240, 90, 0.2, 0.6 * v); [0.12, 0.22, 0.29].forEach((d, i) => tone('sine', 420 - i * 60, 260, 0.07, (0.4 - i * 0.1) * v, d)) },
  jump: (v) => tone('sine', 340, 720, 0.13, 0.3 * v),
  boing: (v) => { tone('sine', 220, 900, 0.22, 0.4 * v); tone('triangle', 440, 1300, 0.18, 0.15 * v, 0.03) },
  empty: (v) => { tone('square', 1500, 900, 0.03, 0.25 * v); hiss('highpass', 3000, 2000, 0.04, 0.2 * v) },
  rack: (v) => { hiss('bandpass', 1900, 1300, 0.07, 0.6 * v, 0, 3); hiss('bandpass', 1200, 2300, 0.08, 0.7 * v, 0.16, 3) },
  shell: (v) => { tone('triangle', 1900, 1500, 0.07, 0.2 * v); hiss('bandpass', 2400, 1700, 0.05, 0.3 * v, 0.02, 4) },
  groan: (v) => { tone('sawtooth', 92 + Math.random() * 40, 60, 0.7, 0.14 * v); hiss('bandpass', 420, 260, 0.7, 0.25 * v, 0, 4) },
  splat: (v) => { hiss('lowpass', 1300, 180, 0.18, 0.6 * v); tone('sine', 220, 70, 0.12, 0.3 * v) },
  hurt: (v) => { tone('sawtooth', 240, 110, 0.18, 0.25 * v); hiss('lowpass', 900, 200, 0.15, 0.4 * v) },
  heal: (v) => [523, 659, 784].forEach((f, i) => tone('sine', f, f, 0.18, 0.25 * v, i * 0.07)),
  down: (v) => tone('sawtooth', 330, 60, 0.9, 0.3 * v),
  heart: (v) => { tone('sine', 62, 40, 0.16, 0.9 * v); tone('sine', 55, 36, 0.18, 0.7 * v, 0.24) },
  saw: (v) => hiss('bandpass', 2600, 3400, 0.6, 0.4 * v, 0, 7),
  wave: (v) => [196, 185, 147].forEach((f, i) => tone('sawtooth', f, f * 0.98, 0.5, 0.18 * v, i * 0.28)),
  win: (v) => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone('square', f, f, 0.18, 0.14 * v, i * 0.12)),
  lose: (v) => [392, 370, 330, 247].forEach((f, i) => tone('triangle', f, f, 0.3, 0.3 * v, i * 0.2)),
}

let sfxOn = true
/** Cảnh nền sau menu chạy câm, chỉ còn nhạc. */
export const setSfx = (on: boolean) => { sfxOn = on }
const lastPlay: Record<string, number> = {}
export function sfx(name: string, vol = 1) {
  if (!ac || ac.state !== 'running' || vol < 0.02 || (!sfxOn && name !== 'click')) return
  const now = ac.currentTime
  if (now - (lastPlay[name] ?? -1) < 0.03) return
  lastPlay[name] = now
  recipes[name]?.(Math.min(vol, 1.2))
}

/** Tiếng máy xe chạy liên tục. */
export class EngineSound {
  private o?: OscillatorNode
  private o2?: OscillatorNode
  private g?: GainNode
  private f?: BiquadFilterNode
  set(rev: number, vol: number) {
    if (!ac || ac.state !== 'running') return
    if (!this.o) {
      this.o = ac.createOscillator()
      this.o2 = ac.createOscillator()
      this.g = ac.createGain()
      this.f = ac.createBiquadFilter()
      this.o.type = 'sawtooth'
      this.o2.type = 'square'
      this.f.type = 'lowpass'
      this.g.gain.value = 0
      this.o.connect(this.f)
      this.o2.connect(this.f)
      this.f.connect(this.g).connect(master)
      this.o.start()
      this.o2.start()
    }
    const t = ac.currentTime
    this.o.frequency.setTargetAtTime(48 + rev * 130, t, 0.05)
    this.o2!.frequency.setTargetAtTime(24 + rev * 66, t, 0.05)
    this.f!.frequency.setTargetAtTime(260 + rev * 900, t, 0.05)
    this.g!.gain.setTargetAtTime(vol, t, 0.06)
  }
  stop() { try { this.o?.stop(); this.o2?.stop() } catch { /* đã dừng */ } this.o = undefined; this.g?.disconnect() }
}

interface Song { bpm: number; bass: number[]; lead: number[]; drums: string; wave: OscillatorType; vol: number }
const songs: Record<string, Song> = {
  lobby: { bpm: 104, bass: [36, 0, 0, 36, 0, 0, 43, 0, 41, 0, 0, 41, 0, 0, 43, 0], lead: [60, 0, 64, 0, 67, 0, 64, 0, 65, 0, 69, 0, 67, 0, 62, 0], drums: 'k...h...k..kh...', wave: 'triangle', vol: 0.5 },
  race: { bpm: 152, bass: [40, 0, 40, 40, 0, 40, 47, 0, 45, 0, 45, 45, 0, 43, 0, 42], lead: [64, 0, 67, 71, 0, 71, 69, 0, 67, 0, 69, 64, 0, 62, 64, 0, 76, 0, 74, 71, 0, 69, 71, 0, 67, 69, 0, 64, 0, 0, 62, 0], drums: 'k.h.s.h.k.k.s.hh', wave: 'square', vol: 0.45 },
  lounge: { bpm: 92, bass: [38, 0, 0, 41, 0, 0, 45, 0, 43, 0, 0, 47, 0, 0, 50, 0, 36, 0, 0, 40, 0, 0, 43, 0, 45, 0, 0, 43, 0, 41, 0, 40], lead: [0, 0, 69, 0, 72, 0, 0, 76, 0, 0, 74, 0, 0, 71, 0, 0, 0, 0, 67, 0, 71, 0, 0, 74, 0, 72, 0, 0, 69, 0, 0, 0], drums: '..h.h..h..h.h.hh', wave: 'sine', vol: 0.55 },
  garden: { bpm: 112, bass: [36, 0, 43, 0, 40, 0, 43, 0, 41, 0, 48, 0, 43, 0, 47, 0], lead: [72, 0, 76, 79, 0, 76, 0, 74, 0, 77, 0, 81, 79, 0, 0, 0, 76, 0, 72, 0, 74, 0, 71, 0, 72, 0, 67, 0, 0, 0, 0, 0], drums: 'k...h.k.s...h...', wave: 'triangle', vol: 0.45 },
  works: { bpm: 124, bass: [33, 33, 0, 33, 0, 36, 0, 38, 33, 33, 0, 33, 0, 40, 38, 36], lead: [57, 0, 0, 60, 0, 0, 64, 0, 62, 0, 60, 0, 0, 0, 0, 0, 57, 0, 0, 60, 0, 0, 65, 0, 64, 0, 62, 0, 60, 0, 0, 0], drums: 'k.h.s.hhk.h.s.h.', wave: 'square', vol: 0.38 },
  night: { bpm: 88, bass: [38, 0, 0, 0, 45, 0, 0, 0, 34, 0, 0, 0, 41, 0, 0, 0], lead: [69, 0, 0, 74, 0, 77, 0, 0, 76, 0, 0, 72, 0, 0, 0, 0, 70, 0, 0, 74, 0, 81, 0, 0, 79, 0, 77, 0, 76, 0, 0, 0], drums: '....h.......h...', wave: 'sine', vol: 0.6 },
  horror: { bpm: 84, bass: [33, 0, 0, 0, 0, 0, 0, 33, 32, 0, 0, 0, 0, 0, 0, 0], lead: [0, 0, 0, 0, 57, 0, 0, 0, 0, 0, 56, 0, 0, 0, 0, 0, 0, 0, 0, 0, 60, 0, 59, 0, 0, 0, 0, 0, 0, 0, 0, 0], drums: 'k.......k.k.....', wave: 'sine', vol: 0.8 },
  tense: { bpm: 72, bass: [31, 0, 0, 31, 0, 0, 0, 0, 30, 0, 0, 30, 0, 0, 0, 0], lead: [0, 0, 55, 0, 0, 0, 58, 0, 0, 0, 0, 0, 54, 0, 0, 0], drums: 'k..h..h.k..h..h.', wave: 'triangle', vol: 0.6 },
}
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12)
let timer = 0
let current = ''
export function playMusic(name: string | null) {
  if ((name ?? '') === current) return
  clearInterval(timer)
  current = name ?? ''
  const s = name ? songs[name] : undefined
  if (!s) return
  let step = 0
  timer = window.setInterval(() => {
    const n = step++
    if (!ac || ac.state !== 'running') return
    const len = 60 / s.bpm / 4
    const b = s.bass[n % s.bass.length]
    const l = s.lead[n % s.lead.length]
    if (b) tone('triangle', hz(b), hz(b), len * 2.4, 0.3 * s.vol)
    if (l) tone(s.wave, hz(l), hz(l), len * 1.8, 0.07 * s.vol)
    const d = s.drums[n % s.drums.length]
    if (d === 'k') tone('sine', 120, 40, 0.13, 0.4 * s.vol)
    if (d === 's') hiss('highpass', 1800, 1200, 0.1, 0.16 * s.vol)
    if (d === 'h') hiss('highpass', 7000, 6000, 0.04, 0.09 * s.vol)
  }, 60000 / s.bpm / 4)
}
/** Cho game tự chơi nhạc theo giờ của mình: at tính theo audioNow(). */
export const audioNow = () => (ac?.state === 'running' ? ac.currentTime : -1)
export const voice = (type: OscillatorType, f0: number, f1: number, dur: number, vol: number, at: number) => { if (ac?.state === 'running') tone(type, f0, f1, dur, vol, Math.max(0, at - ac.currentTime)) }
export const noiseHit = (type: BiquadFilterType, f0: number, f1: number, dur: number, vol: number, at: number, q = 0.8) => { if (ac?.state === 'running') hiss(type, f0, f1, dur, vol, Math.max(0, at - ac.currentTime), q) }
