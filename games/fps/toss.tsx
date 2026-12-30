import { useRef, useState, type ReactNode } from 'react'
import { tr } from '@arcade/sdk'
import { buzz, PadButton } from '@arcade/sdk/controls'
import { useSlot } from '@arcade/sdk/layout'
import './toss.css'

export interface Nade { /** Tên loại, đã dịch. */ name: string; n: number; icon: ReactNode; hue: string }
/**
 * Một nút cho mọi loại bom: chạm là ném loại đang cầm, giữ thì mở hàng chọn rồi vuốt ngang để đổi.
 * Hết loại này tự chuyển sang loại còn.
 */
export function Toss({ slot, items, onThrow }: { slot: string; items: Nade[]; onThrow(k: number): void }) {
  const at = useSlot(slot), [k, setK] = useState(0), [open, setOpen] = useState(false)
  const q = useRef({ timer: 0, from: 0, x: 0, open: false, k: 0 }), STEP = 34
  const have = items.map((_, i) => i).filter((i) => items[i].n > 0), cur = items[k]?.n > 0 ? k : have[0] ?? 0
  const show = (x = 0) => { const o = q.current; clearTimeout(o.timer); if (o.open || have.length < 2) return; o.open = true; o.from = have.indexOf(o.k); o.x = x; setOpen(true); buzz(8) }
  const press = (d: boolean) => {
    const o = q.current
    if (d) { o.k = cur; o.open = false; clearTimeout(o.timer); o.timer = window.setTimeout(() => show(), 230); return }
    clearTimeout(o.timer)
    if (o.open) { o.open = false; setOpen(false) } else if (items[cur]?.n > 0) onThrow(cur)
  }
  const drag = (dx: number) => {
    const o = q.current
    if (!o.open) { if (Math.abs(dx) > 16) show(dx - Math.sign(dx) * 16); else return }
    const n = have[Math.min(have.length - 1, Math.max(0, o.from + Math.round((dx - o.x) / STEP)))]
    if (n !== undefined && n !== o.k) { o.k = n; setK(n); buzz(6) }
  }
  const it = items[cur]
  return <PadButton slot={slot} className={'toss' + (open ? ' is-open' : '') + (at && at.x > at.W * .8 ? ' at-edge' : '')} label={tr('Ném {0}', it.name)} disabled={!have.length} onChange={press} onDrag={drag}>
    <span className="toss-ico" style={{ color: it.hue }}>{it.icon}</span><em>{it.n}</em>
    {have.length > 1 && <i className="toss-dots">{have.map((i) => <b key={i} className={i === cur ? 'on' : ''} />)}</i>}
    {open && <div className="toss-row">{have.map((i) => <span key={i} className={i === cur ? 'on' : ''} style={{ color: items[i].hue }}>{items[i].icon}<small>{items[i].name} ×{items[i].n}</small></span>)}</div>}
  </PadButton>
}
