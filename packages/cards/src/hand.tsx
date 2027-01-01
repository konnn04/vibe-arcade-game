import { useEffect, useRef, useState } from 'react'
import { buzz, useInput } from '@arcade/sdk/controls'
import { drawCard52, nameOf } from './deck'
import './hand.css'

export type Draw = (g: CanvasRenderingContext2D, w: number, h: number, i: number) => void
/** Một lá bài trên điện thoại, dùng đúng hình vẽ của bàn 3D. */
export function CardFace({ code, draw = drawCard52 }: { code: number; draw?: Draw }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let on = true
    const go = () => { const g = on && ref.current?.getContext('2d'); if (g) draw(g, 154, 220, code) }
    go(); document.fonts?.load("800 60px 'Baloo 2'").then(go).catch(() => {})
    return () => { on = false }
  }, [code, draw])
  return <canvas ref={ref} width={154} height={220} className="cf" />
}
export interface HandProps { cards: number[]; draw?: Draw; name?(c: number): string; tap?(c: number, i: number): void; up?(c: number, i: number): boolean; off?(c: number, i: number): boolean; /** Số cột, để trống thì tự chia. */ cols?: number }
/** Bài cầm trên tay: xoè hình quạt, nhiều lá thì chia hai ba hàng chồng nhẹ lên nhau để ngón tay vẫn bấm trúng. */
export function Hand({ cards, draw, name = nameOf, tap, up, off, cols }: HandProps) {
  const [wide, setWide] = useState(() => innerWidth > innerHeight)
  useEffect(() => { const f = () => setWide(innerWidth > innerHeight); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  const n = cards.length, per = cols ?? (wide ? 13 : n > 21 ? 9 : 7), rows = Math.max(1, Math.ceil(n / per)), base = Math.floor(n / rows), more = n % rows
  let k = 0
  return (
    <div className={`hand ${wide ? 'h-wide' : cols && cols < 5 ? 'h-big' : ''}`}>
      {Array.from({ length: rows }, (_, r) => {
        const m = base + (r >= rows - more ? 1 : 0), from = k; k += m
        return <div className="h-row" key={r} style={{ ['--n' as any]: m }}>{cards.slice(from, k).map((x, j) => {
          const i = from + j, dead = !!off?.(x, i), d = j - (m - 1) / 2, lean = Math.min(3, 16 / m)
          return <button key={x + ':' + cards.slice(0, i).filter((y) => y === x).length} aria-label={name(x)} aria-pressed={up ? up(x, i) : undefined} className={`card ${up?.(x, i) ? 'up' : ''} ${dead ? 'dead' : ''}`} style={{ ['--r' as any]: d * lean + 'deg', ['--y' as any]: d * d * lean * 0.45 + 'px' }} disabled={!tap || dead} onClick={() => { buzz(12); tap?.(x, i) }}><CardFace code={x} draw={draw} /></button>
        })}</div>
      })}
    </div>
  )
}
/** Mỗi lần bấm là một lệnh có số thứ tự, gửi lại bao nhiêu lần cũng chỉ tính một. */
export function useCmd(send: (d: unknown) => void) {
  const inp = useInput<{ n: number; a: string }>({ n: 0, a: '' }, send), n = useRef(0)
  return (c: { a: string; [k: string]: unknown }) => { buzz(25); inp.set({ ...EMPTY, ...c, n: ++n.current } as any, true) }
}
const EMPTY = { c: undefined, col: undefined, r: undefined, to: undefined, v: undefined }
