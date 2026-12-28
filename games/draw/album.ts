/** Kỷ niệm: ghép cuốn sổ thành một ảnh dài, hoạt hình thành GIF, và giữ lại trong máy. */
import { inkSize, thumb, type Op } from './ink'

export interface Page { by: string; text?: string; ops?: Op[] }
export interface Book { id: string; at: number; title: string; film?: boolean; pages: Page[] }

const W = 640, D = 560
function wrap(g: CanvasRenderingContext2D, s: string, max: number) {
  const out: string[] = []
  let line = ''
  for (const w of s.split(' ')) {
    const t = line ? line + ' ' + w : w
    if (line && g.measureText(t).width > max) { out.push(line); line = w } else line = t
  }
  out.push(line)
  return out.slice(0, 5)
}
const font = (px: number, w = 800) => `${w} ${px}px 'Baloo 2', system-ui, sans-serif`

/** Cả cuốn thành một tấm: mỗi trang gồm tên người làm, chữ và tranh. */
export function stripImage(b: Book): HTMLCanvasElement {
  const c = document.createElement('canvas'), g = c.getContext('2d')!
  g.font = font(34)
  const rows = b.pages.map((p) => { const lines = p.text ? wrap(g, p.text, D - 30) : []; return { p, lines, h: 40 + (lines.length ? lines.length * 42 + 24 : 0) + (p.ops ? D + 16 : 0) } })
  const cols = rows.length > 4 ? 2 : 1, half = rows.reduce((s, r) => s + r.h, 0) / cols
  const at: [number, number][] = []
  let x = 0, y = 110, tall = y
  for (const r of rows) {
    if (cols > 1 && !x && y - 110 + r.h / 2 > half) { x = W; y = 110 }
    at.push([x, y]); y += r.h + 12; tall = Math.max(tall, y)
  }
  c.width = W * cols; c.height = tall + 20
  g.fillStyle = '#fbf3dd'; g.fillRect(0, 0, c.width, c.height)
  g.strokeStyle = '#c9dcea'; g.lineWidth = 2
  for (let l = 100; l < c.height; l += 36) { g.beginPath(); g.moveTo(0, l); g.lineTo(c.width, l); g.stroke() }
  g.textAlign = 'center'; g.fillStyle = '#c2532f'; g.font = font(44); g.fillText(b.title, c.width / 2, 68)
  rows.forEach((r, i) => {
    const [px, py] = at[i], mid = px + W / 2
    g.textAlign = 'left'; g.fillStyle = '#7a6a55'; g.font = font(24); g.fillText(r.p.by, px + 40, py + 28)
    let top = py + 40
    if (r.lines.length) {
      g.fillStyle = '#ffe680'; g.fillRect(px + 40, top, D, r.lines.length * 42 + 20)
      g.fillStyle = '#1b1530'; g.textAlign = 'center'; g.font = font(34)
      r.lines.forEach((l, k) => g.fillText(l, mid, top + 40 + k * 42))
      top += r.lines.length * 42 + 24
    }
    if (r.p.ops) { g.drawImage(thumb(r.p.ops, D), px + 40, top); g.strokeStyle = '#1b1530'; g.lineWidth = 4; g.strokeRect(px + 40, top, D, D) }
  })
  return c
}

/* ---------- GIF ---------- */
/** Bảng màu cố định 6×7×6, đủ cho nét vẽ phẳng. */
function lzw(px: Uint8Array, out: number[]) {
  let dict = new Map<number, number>(), next = 258, size = 9, buf = 0, bits = 0, block: number[] = []
  const byte = (v: number) => { block.push(v); if (block.length === 255) { out.push(255, ...block); block = [] } }
  const put = (code: number) => { buf |= code << bits; bits += size; while (bits >= 8) { byte(buf & 255); buf >>>= 8; bits -= 8 } }
  out.push(8)
  put(256)
  let cur = px[0]
  for (let i = 1; i < px.length; i++) {
    const key = (cur << 8) | px[i], hit = dict.get(key)
    if (hit !== undefined) { cur = hit; continue }
    put(cur)
    if (next === 4096) { put(256); dict = new Map(); next = 258; size = 9 }
    else { if (next >= 1 << size) size++; dict.set(key, next++) }
    cur = px[i]
  }
  put(cur); put(257)
  if (bits) byte(buf & 255)
  if (block.length) out.push(block.length, ...block)
  out.push(0)
}
export function gifBytes(frames: Uint8ClampedArray[], w: number, h: number, delay = 35): Uint8Array {
  const out: number[] = [71, 73, 70, 56, 57, 97, w & 255, w >> 8, h & 255, h >> 8, 0xf7, 0, 0]
  for (let i = 0; i < 256; i++) out.push(Math.round((Math.floor(i / 42) * 255) / 5), Math.round(((Math.floor(i / 6) % 7) * 255) / 6), Math.round(((i % 6) * 255) / 5))
  out.push(0x21, 0xff, 11, ...[...'NETSCAPE2.0'].map((c) => c.charCodeAt(0)), 3, 1, 0, 0, 0)
  for (const f of frames) {
    out.push(0x21, 0xf9, 4, 4, delay & 255, delay >> 8, 0, 0, 0x2c, 0, 0, 0, 0, w & 255, w >> 8, h & 255, h >> 8, 0)
    const px = new Uint8Array(w * h)
    for (let i = 0; i < px.length; i++) px[i] = Math.round((f[i * 4] * 5) / 255) * 42 + Math.round((f[i * 4 + 1] * 6) / 255) * 6 + Math.round((f[i * 4 + 2] * 5) / 255)
    lzw(px, out)
  }
  out.push(0x3b)
  return Uint8Array.from(out)
}
export function filmGif(b: Book, n = 400): Blob {
  const frames = b.pages.filter((p) => p.ops).map((p) => thumb(p.ops!, n).getContext('2d')!.getImageData(0, 0, n, n).data)
  return new Blob([gifBytes(frames, n, n, 40) as BlobPart], { type: 'image/gif' })
}

export function download(blob: Blob, name: string) {
  const a = document.createElement('a'), url = URL.createObjectURL(blob)
  a.href = url; a.download = name
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
/** Phim thì ra GIF, còn lại một ảnh PNG dài. */
export function saveBook(b: Book) {
  const name = 've-bay-' + new Date(b.at).toISOString().slice(0, 16).replace(/\D/g, '') + '-' + b.id.replace(/\W/g, '')
  if (b.film) return download(filmGif(b), name + '.gif')
  stripImage(b).toBlob((x) => x && download(x, name + '.png'), 'image/png')
}

/* ---------- Kho ---------- */
const KEY = 'draw-books', CAP = 1_400_000
export function loadBooks(): Book[] {
  try { const a = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(a) ? a.filter((b) => Array.isArray(b?.pages)) : [] } catch { return [] }
}
const weight = (b: Book) => b.pages.reduce((s, p) => s + inkSize(p.ops ?? []) + (p.text?.length ?? 0) + 40, 0)
/** Mới nhất đứng đầu; đầy thì bỏ cuốn cũ. */
export function keepBook(b: Book) {
  const all = [b, ...loadBooks().filter((x) => x.id !== b.id)]
  let room = CAP
  const fit = all.filter((x) => (room -= weight(x)) >= 0)
  try { localStorage.setItem(KEY, JSON.stringify(fit)) } catch { /* đầy bộ nhớ thì thôi */ }
}
export function dropBook(id: string) { try { localStorage.setItem(KEY, JSON.stringify(loadBooks().filter((b) => b.id !== id))) } catch { /* ẩn danh */ } }
