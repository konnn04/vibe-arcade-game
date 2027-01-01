import wasm from './vendor/vision_wasm_internal.wasm?url'
import loader from './vendor/vision_wasm_internal.js?url'
import model from './vendor/hand_landmarker.task?url'
import type { HandLandmarker, HandResult } from './vendor/vision_bundle.mjs'

/** Tải một file và báo đã tới đâu, để lần đầu trên mạng chậm còn thấy nó đang chạy. */
async function pull(url: string, tick: (n: number) => void) {
  const r = await fetch(url); if (!r.ok) throw new Error('tải ' + r.status); if (!r.body) { const b = new Uint8Array(await r.arrayBuffer()); tick(b.length); return b }
  const rd = r.body.getReader(), all: Uint8Array[] = []; let n = 0
  for (;;) { const { done, value } = await rd.read(); if (done) break; all.push(value); n += value.length; tick(value.length) }
  const o = new Uint8Array(n); n = 0; for (const a of all) { o.set(a, n); n += a.length } return o
}
const SIZE = 21_613_031
let files: Promise<{ wasm: string; model: Uint8Array }> | null = null
const get = (on: (p: number) => void) => (files ??= (async () => { let n = 0; const t = (k: number) => on(Math.min(1, (n += k) / SIZE)), [w, m] = await Promise.all([pull(wasm, t), pull(model, t)]); return { wasm: URL.createObjectURL(new Blob([w as BlobPart], { type: 'application/wasm' })), model: m } })().catch((e) => { files = null; throw e }))

type Dev = 'GPU' | 'CPU'
/** Bộ nhận diện một bàn tay, chạy ngay trên máy. Tự đo rồi chọn GPU hay CPU, máy nào nhanh hơn thì dùng. */
export class Tracker {
  private h: HandLandmarker | null = null; private dev: Dev = 'GPU'; private n = 0; private sum = 0; private first = 0; private busy = false; private dead = false; private last = 0
  ms = 0
  private async make(dev: Dev) { const [{ HandLandmarker }, f] = await Promise.all([import('./vendor/vision_bundle.mjs'), get(() => {})]); return HandLandmarker.createFromOptions({ wasmLoaderPath: loader, wasmBinaryPath: f.wasm }, { baseOptions: { modelAssetBuffer: f.model.slice(), delegate: dev }, runningMode: 'VIDEO', numHands: 1, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.4, minTrackingConfidence: 0.4 }) }
  async open(on: (p: number) => void) {
    await get(on); let d: Dev | null = null; try { d = localStorage.getItem('cam-dev') as Dev | null } catch { /* máy chặn lưu */ }
    this.dev = d ?? 'GPU'; this.n = d ? 99 : 0
    try { this.h = await this.make(this.dev) } catch (e) { if (this.dev === 'CPU') throw e; this.dev = 'CPU'; this.n = 99; this.h = await this.make('CPU') }
    if (this.dead) this.close()
  }
  private async swap(dev: Dev) { this.busy = true; try { const h = await this.make(dev); this.h?.close(); this.h = h; this.dev = dev; if (this.dead) this.close() } catch { this.n = 99 } this.busy = false }
  private keep() { try { localStorage.setItem('cam-dev', this.dev) } catch { /* máy chặn lưu */ } }
  run(v: HTMLVideoElement): HandResult | null {
    if (!this.h || this.busy) return null; const t = performance.now(), at = (this.last = Math.max(t, this.last + 1)); let r: HandResult
    try { r = this.h.detectForVideo(v, at) } catch (e) { if (this.dev === 'GPU') { this.n = 99; void this.swap('CPU').then(() => this.keep()); return null } throw e }
    const q = performance.now() - t; this.ms = this.ms ? this.ms * 0.9 + q * 0.1 : q
    // Chỉ đo lúc đang thấy tay, vì tìm tay từ đầu tốn hơn bám tay
    if (this.n < 40 && r.landmarks.length) { this.n++; const k = this.n % 20; if (k > 8) this.sum += q; if (this.n === 20) { this.first = this.sum; this.sum = 0; if (this.first / 11 < 24) { this.n = 99; this.keep() } else void this.swap('CPU') } else if (this.n === 39) { this.n = 99; if (this.sum > this.first) void this.swap('GPU').then(() => this.keep()); else this.keep() } }
    return r
  }
  close() { this.dead = true; this.h?.close(); this.h = null }
}
