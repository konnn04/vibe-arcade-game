import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { getGfx, gfxChoices, onGfx, Pace, setGfx, tr, type Gfx } from '@arcade/sdk'
import { IconButton } from '@arcade/sdk/controls'

const pc = (v: number) => Math.round(v * 100) + '%', step = (v: number) => tr(['Tắt', 'Vừa', 'Mạnh'][v])
const PRE: [Gfx['preset'], string, string][] = [['auto', 'Trung bình', 'Đẹp vừa đủ, máy yếu thì tự hạ'], ['low', 'Nhẹ máy', 'Mượt và đỡ nóng máy nhất'], ['high', 'Đẹp', 'Nét hơn, có ánh sáng toả'], ['cine', 'Điện ảnh', 'Như xem phim, cần card rời'], ['ultra', 'Siêu cao', 'Nét nhất, cho máy chơi game mạnh']]
const ROWS: { k: keyof Gfx; t: string; d: string; f?(v: any): string }[] = [
  { k: 'ui', t: 'Quy mô giao diện', d: 'Cỡ chữ, thanh máu, bản đồ nhỏ, nút bấm', f: pc },
  { k: 'detail', t: 'Chi tiết cảnh', d: 'Vân vật liệu, cạnh bắt sáng và bầu trời nhiều lớp' },
  { k: 'far', t: 'Khoảng cách render', d: 'Xa thì thấy nhà, cây, người ở xa hơn, nặng máy hơn', f: pc },
  { k: 'scale', t: 'Tỉ lệ render', d: 'Cao thì nét, thấp thì nhẹ', f: pc },
  { k: 'adapt', t: 'Tự hạ khi giật', d: 'Máy vẽ không kịp thì giảm độ nét' },
  { k: 'aa', t: 'Khử răng cưa', d: 'MSAA đẹp hơn, FXAA nhẹ hơn', f: (v) => (v === 'off' ? tr('Tắt') : v.toUpperCase()) },
  { k: 'fps', t: 'Giới hạn FPS', d: '30 đỡ tốn pin điện thoại', f: (v) => (v ? String(v) : tr('Không')) },
  { k: 'meter', t: 'Hiện FPS', d: 'Số khung hình mỗi giây ở góc màn' },
  { k: 'shadow', t: 'Bóng đổ', d: 'Tốn máy nhất, tắt đầu tiên nếu giật', f: (v) => tr(['Tắt', 'Thấp', 'Vừa', 'Nét', 'Siêu nét'][v]) },
  { k: 'bloom', t: 'Ánh sáng toả', d: 'Đèn, lửa, nắng loé nhẹ ra quanh', f: step },
  { k: 'ao', t: 'Bóng khe', d: 'Góc tường và chân đồ vật tối lại' },
  { k: 'mirror', t: 'Phản chiếu', d: 'Kim loại, sàn bóng soi cảnh quanh nó' },
  { k: 'rays', t: 'Tia nắng', d: 'Nắng rọi thành tia qua mây và tán cây' },
  { k: 'dof', t: 'Xoá phông', d: 'Chỉ làm mờ nền ở cảnh phim, lúc chơi vẫn nét' },
  { k: 'blur', t: 'Nhoè chuyển động', d: 'Xoay nhanh thì cảnh nhoè đi', f: step },
  { k: 'grain', t: 'Hạt phim', d: 'Lấm tấm và tối góc như phim', f: step },
  { k: 'bright', t: 'Độ sáng', d: 'Tăng khi chơi trong phòng sáng', f: pc },
]
/** Cài đặt đồ hoạ. Có `tv` thì trưởng phòng chỉnh được luôn màn hình chính từ điện thoại. */
export function GfxButton({ tv }: { tv?: { g: Gfx; set(d: Partial<Gfx>): void } }) {
  const ref = useRef<HTMLDialogElement>(null), mine = useSyncExternalStore(onGfx, getGfx), [far, setFar] = useState(false), label = tr('Đồ hoạ')
  const on = far && tv, g = on ? tv.g : mine, set = on ? tv.set : setGfx
  return <>
    <IconButton icon="gfx" label={label} onClick={() => ref.current?.showModal()} />
    {createPortal(
      <dialog className="audio-panel gfx-panel" ref={ref} aria-label={label} onKeyDown={(e) => e.stopPropagation()} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
        <div>
          <header><h2>{label}</h2>{tv && <div className="gx-seg gx-who"><button aria-pressed={!on} onClick={() => setFar(false)}>{tr('Điện thoại này')}</button><button aria-pressed={!!on} onClick={() => setFar(true)}>{tr('Màn hình TV')}</button></div>}<button aria-label={tr('Đóng')} onClick={() => ref.current?.close()}>×</button></header>
          <div className="gx-body">
            <div className="gx-pre">{PRE.map(([v, t, d]) => <button key={v} aria-pressed={g.preset === v} onClick={() => set({ preset: v })}><b>{tr(t)}</b><small>{tr(d)}</small></button>)}</div>
            {ROWS.map(({ k, t, d, f }) => <div className="gx-row" key={k}><p><b>{tr(t)}</b><small>{tr(d)}</small></p>
              {f ? <div className="gx-seg">{gfxChoices(k).map((v: any) => <button key={String(v)} aria-pressed={g[k] === v} onClick={() => set({ [k]: v })}>{f(v)}</button>)}</div>
                : <button role="switch" aria-checked={!!g[k]} aria-label={tr(t)} onClick={() => set({ [k]: !g[k] })}><span>{tr(g[k] ? 'Bật' : 'Tắt')}</span></button>}</div>)}
          </div>
        </div>
      </dialog>, document.body)}
  </>
}
export function FpsMeter() {
  const on = useSyncExternalStore(onGfx, () => getGfx().meter), [n, set] = useState(0)
  useEffect(() => { if (!on) return; let f = Pace.frames, t = performance.now(); const i = setInterval(() => { const w = performance.now(); set(Math.round(((Pace.frames - f) * 1000) / (w - t))); f = Pace.frames; t = w }, 500); return () => clearInterval(i) }, [on])
  return on ? <div className={'fps-meter' + (n < 28 ? ' bad' : n < 48 ? ' mid' : '')} aria-hidden>{n} FPS</div> : null
}
