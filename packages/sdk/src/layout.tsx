import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent as RPE, type ReactNode } from 'react'
import { getGfx, onGfx } from './gfx'
import { tr } from './i18n'
import { clamp } from './math'

/**
 * Chỗ đặt một nút. Tâm nút cách mép bên gần nó x, cách mép dưới y, đường kính s.
 * Đơn vị là 1% chiều cao tay cầm, nên mọi cỡ máy đều vừa ngón cái như nhau.
 */
export interface Slot { side: 'l' | 'r'; x: number; y: number; s: number }
export type Slots = Record<string, Slot>
interface Saved { a: number; s: Slots }

const key = (g: string) => 'pad-lay-' + g
const mem = new Map<string, Saved>()
const subs = new Set<() => void>()
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v)
/** Chỉ nhận dữ liệu lành, để bản lưu hỏng không làm mất nút. */
export function cleanLayout(raw: string | null): Saved {
  try {
    const q = JSON.parse(raw ?? ''), s: Slots = {}
    for (const [k, v] of Object.entries<any>(q?.s ?? {})) if (v && (v.side === 'l' || v.side === 'r') && num(v.x) && num(v.y) && num(v.s)) s[k] = { side: v.side, x: clamp(v.x, 0, 120), y: clamp(v.y, 0, 100), s: clamp(v.s, 10, 80) }
    return { a: num(q?.a) ? clamp(q.a, 0.3, 1) : 1, s }
  } catch { return { a: 1, s: {} } }
}
const read = (g: string) => { let v = mem.get(g); if (!v) { let raw = null; try { raw = localStorage.getItem(key(g)) } catch { /* chế độ ẩn danh */ } mem.set(g, (v = cleanLayout(raw))) } return v }
const write = (g: string, v: Saved) => { mem.set(g, v); try { localStorage.setItem(key(g), JSON.stringify(v)) } catch { /* chế độ ẩn danh */ } subs.forEach((f) => f()) }
const watch = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

/** Khác null: đang chỉnh nút, gọi để xong. */
export const LayoutEdit = createContext<(() => void) | null>(null)
interface Area { slots: Slots; a: number; W: number; H: number; u: number; /** Quy mô giao diện. */ ui: number; edit: boolean; sel: string; pick(id: string): void; put(id: string, s: Slot): void; hold(on: boolean): void }
const Ctx = createContext<Area | null>(null)

/** Bốn nút hình thoi như tay cầm máy chơi game: dưới, phải, trái, trên. */
export const FACE = { down: { side: 'r', x: 36, y: 18, s: 29 }, right: { side: 'r', x: 15, y: 40, s: 27 }, left: { side: 'r', x: 58, y: 40, s: 29 }, up: { side: 'r', x: 36, y: 62, s: 26 } } satisfies Slots
/** Kiểu game bắn súng: nút bắn to dưới ngón cái, nút phụ xếp vòng cung quanh nó. */
export const GUN = { fire: { side: 'r', x: 30, y: 30, s: 39 }, a: { side: 'r', x: 13, y: 64, s: 24 }, b: { side: 'r', x: 41, y: 67, s: 22 }, c: { side: 'r', x: 64, y: 45, s: 21 }, d: { side: 'r', x: 62, y: 16, s: 20 } } satisfies Slots
export const MOVE: Slot = { side: 'l', x: 34, y: 34, s: 48 }

export const unitOf = (W: number, H: number) => Math.min(H, W * 0.54) / 100
/** Toạ độ tâm nút trong vùng, luôn nằm trọn bên trong. */
export function place(q: Slot, W: number, H: number) {
  const u = unitOf(W, H), d = q.s * u, m = d / 2 + 2, x = q.side === 'l' ? q.x * u : W - q.x * u
  return { x: clamp(x, m, Math.max(m, W - m)), y: clamp(H - q.y * u, m, Math.max(m, H - m)), d }
}
export function slotAt(x: number, y: number, s: number, W: number, H: number): Slot {
  const u = unitOf(W, H), side = x < W / 2 ? 'l' : 'r', r = (v: number) => Math.round(v * 10) / 10
  return { side, x: r((side === 'l' ? x : W - x) / u), y: r((H - y) / u), s: r(s) }
}

/** Khung tay cầm có nút kéo đổi chỗ được. `slots` là bố cục gốc của game. */
export function PadArea({ id, slots, className = '', style, children }: { id: string; slots: Slots; className?: string; style?: CSSProperties; children: ReactNode }) {
  const done = useContext(LayoutEdit), box = useRef<HTMLDivElement>(null), [wh, setWh] = useState([0, 0]), [sel, pick] = useState(''), [held, hold] = useState(false)
  const sv = useSyncExternalStore(watch, () => read(id))
  useLayoutEffect(() => { const e = box.current!, f = () => setWh([e.clientWidth, e.clientHeight]); f(); const o = new ResizeObserver(f); o.observe(e); return () => o.disconnect() }, [])
  const all = useMemo(() => Object.fromEntries(Object.entries(slots).map(([k, v]) => [k, sv.s[k] ?? v])), [slots, sv])
  const put = (k: string, s: Slot) => write(id, { ...read(id), s: { ...read(id).s, [k]: s } })
  const [W, H] = wh, cur = all[sel], ui = useSyncExternalStore(onGfx, () => getGfx().ui)
  const grow = (n: number) => { const l = cur ? [sel] : Object.keys(all); write(id, { ...sv, s: { ...sv.s, ...Object.fromEntries(l.map((k) => [k, { ...all[k], s: clamp(all[k].s + n, 12, 70) }])) } }) }
  return (
    <div className={`pad ${className} ${done ? 'pad-edit' : ''}`} style={{ ...style, ['--ui' as any]: ui }}>
      <div className="pad-area" ref={box}>
        {W > 0 && <Ctx value={{ slots: all, a: sv.a, W, H, u: unitOf(W, H), ui, edit: !!done, sel, pick, put, hold }}>{children}</Ctx>}
      </div>
      {done && <div className={`pad-tool ${held ? 'away' : ''}`}>
        <p>{tr(cur ? 'Kéo để dời, bấm + − để đổi cỡ' : 'Chạm một nút rồi kéo tới chỗ dễ bấm')}</p>
        <div><span>{tr('Cỡ')}</span><button aria-label={tr('Nhỏ lại')} onClick={() => grow(-3)}>−</button><button aria-label={tr('To ra')} onClick={() => grow(3)}>+</button>
          <span>{tr('Độ rõ')}</span><button aria-label={tr('Mờ đi')} onClick={() => write(id, { ...sv, a: clamp(sv.a - 0.1, 0.3, 1) })}>−</button><button aria-label={tr('Rõ lên')} onClick={() => write(id, { ...sv, a: clamp(sv.a + 0.1, 0.3, 1) })}>+</button></div>
        <div><button onClick={() => write(id, { ...sv, s: Object.fromEntries(Object.entries(all).map(([k, v]) => [k, { ...v, side: v.side === 'l' ? 'r' : 'l' }])) })}>{tr('Đổi tay')}</button><button onClick={() => { pick(''); write(id, { a: 1, s: {} }) }}>{tr('Mặc định')}</button><button className="ok" onClick={done}>{tr('Xong')}</button></div>
      </div>}
    </div>
  )
}

export interface Placed { style: CSSProperties; q: Slot; d: number; W: number; H: number; x: number; y: number; edit: { sel: boolean; on: Record<string, (e: RPE<HTMLElement>) => void> } | null }
export function useSlot(id?: string): Placed | null {
  const c = useContext(Ctx), drag = useRef<{ id: number; dx: number; dy: number } | null>(null)
  useEffect(() => { if (id && c && !c.slots[id]) console.error('Thiếu chỗ đặt nút ' + id) }, [id])
  if (!id || !c || !c.slots[id]) return null
  const q = c.slots[id], { x, y, d } = place(c.ui === 1 ? q : { ...q, s: q.s * c.ui }, c.W, c.H), up = () => { drag.current = null; c.hold(false) }
  return {
    q, d, x, y, W: c.W, H: c.H,
    style: { position: 'absolute', left: x, top: y, width: d, height: d, translate: '-50% -50%', opacity: c.a < 1 ? c.a : undefined, ['--d' as any]: d + 'px' },
    edit: c.edit ? {
      sel: c.sel === id,
      on: {
        onPointerDown: (e) => { const b = e.currentTarget.offsetParent!.getBoundingClientRect(); drag.current = { id: e.pointerId, dx: x - (e.clientX - b.left), dy: y - (e.clientY - b.top) }; try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* con trỏ đã mất */ } c.pick(id) },
        onPointerMove: (e) => { const o = drag.current; if (!o || o.id !== e.pointerId) return; const b = e.currentTarget.offsetParent!.getBoundingClientRect(), m = d / 2 + 2; c.hold(true); c.put(id, slotAt(clamp(e.clientX - b.left + o.dx, m, c.W - m), clamp(e.clientY - b.top + o.dy, m, c.H - m), q.s, c.W, c.H)) },
        onPointerUp: up, onPointerCancel: up,
      },
    } : null,
  }
}

const D: Record<string, ReactNode> = {
  fist: <path d="M7 20h9l3-6V9a2 2 0 0 0-3.4-1.4V6.500a2 2 0 0 0-3.6-1.100A2 2 0 0 0 8.5 6.2 2 2 0 0 0 5 7.600V14l2 3zM8.5 6.500V11M12 6v5M15.6 8v3M5 13h6a2 2 0 0 0 0-3" />,
  shield: <path d="M12 3l8 3v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6zM12 7v10" />,
  jump: <path d="M12 20V6M5.5 12L12 5l6.5 7M6 21h12" />,
  toss: <path d="M4 20l7-7M9 4l11 11M13 3h8v8M4 14v6h6" />,
  aim: <><circle cx="12" cy="12" r="6.5" /><path d="M12 2v5M12 17v5M2 12h5M17 12h5" /><circle cx="12" cy="12" r="1" /></>,
  dash: <path d="M4 7l6 5-6 5M12 7l6 5-6 5" />,
  kick: <path d="M5 4l5 6-3 6 5 5M10 10l5 1 5-4M20 7l1-3" />,
  star: <path d="M12 3l2.7 5.8 6.3.7-4.7 4.2 1.3 6.300L12 16.8 6.4 20l1.3-6.300L3 9.500l6.3-.7z" />,
  nade: <><circle cx="11" cy="15" r="6" /><path d="M9 9V5h5v4M14 6l5 2v4" /></>,
  knife: <path d="M4 20l5-5M8 12l4 4M10 14L20 4c1 5-3 10-8 12" />,
  mine: <><path d="M4 17a8 8 0 0 1 16 0zM12 9V5M6 11L4 8M18 11l2-3" /></>,
  hand: <path d="M6 13V7a1.5 1.5 0 0 1 3 0v4V5a1.5 1.5 0 0 1 3 0v6V6a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v6c0 4-2.5 6-6 6-4 0-5.5-2.5-8-6.5 1-1.5 2-1 2-1.500z" />,
  bolt: <path d="M13 2L5 14h6l-1 8 9-13h-6z" />,
  bell: <path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4" />,
}
/** Hình trên nút, vẽ nét theo màu chữ của nút. */
export const Ico = ({ n }: { n: string }) => <svg className="pad-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{D[n]}</svg>
