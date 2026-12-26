import { useRef, useState } from 'react'
import { tr, type ControllerProps, type Text } from '@arcade/sdk'
import { buzz, PadButton, useInput } from '@arcade/sdk/controls'
import './controller.css'
interface Hud { phase: string; mode: string; alive: boolean; len: number; d: number; fx: string[]; pts: number; kills: number; wins: number; lives: number; eat: number; need: number; back: number; note: Text }
const FX: Record<string, string> = { chili: 'Ớt cay: chạy nhanh', magnet: 'Nam châm: hút trái', ghost: 'Bóng ma: đi xuyên', cut: 'Kéo: cắt đuôi rắn khác', star: 'Sao: điểm gấp đôi' }
/** Vuốt đâu cũng được: ngón tay đi quá 22px theo hướng nào thì rẽ hướng đó, không cần nhấc tay. */
export default function SnakePad({ send, hud: h, me }: ControllerProps<Hud>) {
  const inp = useInput({ n: 0, l: [] as number[], b: false }, send), o = useRef<{ id: number; x: number; y: number; d: number } | null>(null), [dir, setDir] = useState(-1)
  const turn = (d: number) => { buzz(8); setDir(d); inp.set({ n: inp.cur.n + 1, l: [...inp.cur.l, d].slice(-4) }, true) }
  return (
    <div className="pad sk" style={{ ['--c' as any]: me.color }}>
      <div className="sk-top"><b>{h ? (h.mode === 'battle' ? tr('Thắng {0} · dài {1}', h.wins, h.len) : tr('{0} điểm · dài {1}', h.pts, h.len)) : ''}</b><p>{h?.fx.length ? tr(FX[h.fx[0]]) : h?.phase === 'intro' ? tr(h.note) : h?.mode === 'quest' ? tr('Còn {0} mạng', Math.max(0, h.lives)) : ''}</p></div>
      <div className="sk-pad" role="application" aria-label={tr('Vuốt để rẽ')}
        onPointerDown={(e) => { if (o.current) return; o.current = { id: e.pointerId, x: e.clientX, y: e.clientY, d: -1 }; try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* con trỏ đã mất */ } }}
        onPointerMove={(e) => { const q = o.current; if (!q || q.id !== e.pointerId) return; const dx = e.clientX - q.x, dy = e.clientY - q.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return; const d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3; q.x = e.clientX; q.y = e.clientY; if (d !== q.d) { q.d = d; turn(d) } }}
        onPointerUp={(e) => { if (o.current?.id === e.pointerId) o.current = null }} onPointerCancel={() => (o.current = null)}>
        <svg viewBox="0 0 100 100" aria-hidden>{[0, 1, 2, 3].map((d) => <path key={d} className={dir === d ? 'on' : ''} transform={`rotate(${d * 90} 50 50)`} d="M66 38l20 12-20 12z" />)}<circle cx="50" cy="50" r="9" /></svg><span>{tr('Vuốt để rẽ')}</span>
      </div>
      <PadButton className="sk-b" label={tr('Tăng tốc')} disabled={h ? h.len <= 5 : false} onChange={(b) => inp.set({ b }, true)}>{tr('Tăng tốc')}<small>{tr('ngắn dần đi')}</small></PadButton>
      {h && !h.alive && h.phase === 'play' && <div className="sk-out"><b>{tr('Bạn thua rồi!')}</b><span>{h.mode === 'battle' ? tr('Đợi ván sau nhé') : tr('Trở lại sau {0}', h.back)}</span></div>}
    </div>
  )
}
