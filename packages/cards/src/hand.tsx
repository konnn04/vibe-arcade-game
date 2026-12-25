import { useEffect, useRef } from 'react'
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
export function Hand({ cards, draw, name = nameOf, tap, up, off, cols }: HandProps) {
  const n = cards.length, c = cols ?? (n <= 8 ? 4 : n <= 15 ? 5 : n <= 24 ? 6 : 8)
  return (
    <div className="hand" style={{ ['--cols' as any]: c }}>
      {cards.map((x, i) => {
        const dead = !!off?.(x, i)
        return <button key={x + ':' + cards.slice(0, i).filter((y) => y === x).length} aria-label={name(x)} aria-pressed={up ? up(x, i) : undefined} className={`card ${up?.(x, i) ? 'up' : ''} ${dead ? 'dead' : ''}`} disabled={!tap || dead} onClick={() => { buzz(12); tap?.(x, i) }}><CardFace code={x} draw={draw} /></button>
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
