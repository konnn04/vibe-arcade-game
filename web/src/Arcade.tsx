/** Vỏ máy thùng quanh các màn hình ngoài trận: bảng đèn, màn hình cong, bục trao giải, màn che chuyển cảnh. */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { tr } from '@arcade/sdk'
import { COLORS } from './colors'
import { PetPic } from './Look'
import type { RoomState } from './net'
import { games } from './registry'
import { Clip } from './Settings'

/** Bảng tên viền bóng đèn chạy. */
export const Marquee = ({ children, className = '' }: { children: ReactNode; className?: string }) => <div className={'marq ' + className}><div>{children}</div></div>
/** Màn hình cong kiểu máy cũ chiếu cảnh chơi thật. */
export const Crt = ({ id }: { id: string }) => <div className="crt" key={id}><Clip id={id} /></div>
export const Rays = () => <div className="rays" aria-hidden><i /></div>
/** Màn che nhiều màu quét ngang mỗi lần đổi cảnh. */
export const Wipe = ({ k }: { k: string }) => { const first = useRef(k); return first.current === k ? null : <div className="wipe" key={k} aria-hidden>{[0, 1, 2, 3, 4].map((i) => <i key={i} />)}</div> }

/** Máy tự khoe từng game khi chưa ai chọn; trưởng phòng xem game nào trên điện thoại thì hiện game đó. */
export function Attract({ peek, open }: { peek?: string; open(id: string): void }) {
  const [i, set] = useState(() => Math.floor(Math.random() * games.length)), [hold, setHold] = useState('')
  useEffect(() => { if (peek) setHold(peek) }, [peek])
  useEffect(() => { const t = setTimeout(() => { setHold(''); set((n) => (n + 7) % games.length) }, hold ? 20000 : 9000); return () => clearTimeout(t) }, [i, hold])
  useEffect(() => { const f = (e: Event) => { const id = (e.target as HTMLElement).closest?.('.lobby .cover')?.getAttribute('data-id'); if (id) setHold(id) }; addEventListener('pointerover', f); addEventListener('focusin', f); return () => { removeEventListener('pointerover', f); removeEventListener('focusin', f) } }, [])
  const g = games.find((x) => x.id === hold) ?? games[i % games.length]
  return (
    <button className="attract" style={{ ['--accent' as any]: g.accent }} onClick={() => open(g.id)}>
      <Crt id={g.id} />
      <div className="at-t" key={'t' + g.id}><small>{tr(hold ? 'Đang xem' : 'Máy đang chơi thử')}</small><b>{tr(g.title)}</b><span>{tr(g.tagline)}</span><em>{tr('Bấm để xem')}</em></div>
      <u key={'u' + g.id + hold} className={hold ? 'slow' : ''} />
    </button>
  )
}

const Face = ({ st, id, name }: { st: RoomState; id: string; name: string }) => { const l = st.looks?.[id]; return l ? <PetPic look={l} /> : <i className="mono">{name.slice(0, 1)}</i> }
/** Kết quả trên TV: ba hạng đầu đứng bục, còn lại xếp danh sách. Cùng thắng thì cả đội đứng một hàng. */
export function Podium({ st }: { st: RoomState }) {
  const rows = st.result?.rows ?? [], flat = rows.length > 1 && rows.every((r) => r.rank === rows[0].rank)
  if (!rows.length) return null
  const top = flat ? rows : rows.slice(0, 3), order = flat ? top : [top[1], top[0], top[2]].filter(Boolean), rest = flat ? [] : rows.slice(3)
  return (
    <div className={flat ? 'podium flat' : 'podium'}>
      <ol>{order.map((r) => <li key={r.id} className={'pd' + (flat ? 1 : top.indexOf(r) + 1)} style={{ ['--c' as any]: st.looks?.[r.id] ? COLORS[st.looks[r.id].c] : r.color }}>
        <div className="pd-pet"><Face st={st} id={r.id} name={r.name} /></div><div className="pd-box">{!flat && <i>{r.rank}</i>}<b>{r.name}</b><span>{tr(r.detail)}</span></div></li>)}</ol>
      {rest.length > 0 && <ul>{rest.map((r) => <li key={r.id}><i>{r.rank}</i><em style={{ background: r.color }} /><b>{r.name}</b><span>{tr(r.detail)}</span></li>)}</ul>}
    </div>
  )
}
export const Confetti = () => <div className="confetti" aria-hidden>{Array.from({ length: 36 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: COLORS[i % 8], animationDelay: `${-((i * 53) % 40) / 10}s`, animationDuration: `${3 + ((i * 17) % 20) / 10}s` }} />)}</div>
/** Thanh đèn báo nạp: đã xong mấy người trong mấy người. */
export const LoadBar = ({ n, of }: { n: number; of: number }) => <div className="ledbar" role="progressbar" aria-valuenow={n} aria-valuemax={of}>{Array.from({ length: 16 }, (_, i) => <i key={i} className={i < (n / Math.max(1, of)) * 16 ? 'on' : ''} />)}</div>
