import { useEffect, useRef, useState } from 'react'
import { clamp, msg, tr, type ControllerProps } from '@arcade/sdk'
import { buzz, useInput } from '@arcade/sdk/controls'
import { sfx } from '@arcade/sdk/audio'
import { HandCam, Smooth, Swing, type HandFrame } from '@arcade/sdk/hand'
import './controller.css'

interface Hud { phase: string; mode: string; pts: number; cn: number; stun: boolean; x2: boolean; team: number; lives: number; wave: number; left: number; rank: number; n: number }
const q3 = (v: number) => Math.round(v * 1000) / 1000, KEEP = 24, UP = 9
/** Gửi vài điểm cuối của đường vuốt kèm số đếm, để mất một gói tin vẫn không đứt nhát chém. */
function useBlade(send: (d: unknown) => void, cam: boolean) {
  const inp = useInput<{ s: number; p: number[]; c: number[] | null; w: 0 | 1 }>({ s: 0, p: [], c: null, w: cam ? 1 : 0 }, send)
  return useRef({ put: (x: number, y: number) => inp.set({ s: inp.cur.s + 1, p: [...inp.cur.p, q3(x), q3(y)].slice(-KEEP) }), up: () => inp.set({ s: inp.cur.s + 1, p: [...inp.cur.p, UP, UP].slice(-KEEP) }, true), rove: (c: number[] | null) => inp.set({ c }), wait: (w: 0 | 1) => inp.set({ w, c: null }, true) }).current
}
export default function FruitPad({ send, hud: h, me, options, secure }: ControllerProps<Hud>) {
  const [cam, setCam] = useState(options.ctl === 'cam'), blade = useBlade(send, cam), air = useRef({ sw: new Swing(), x: new Smooth(4, 3), y: new Smooth(4, 3), t: 0 }), cv = useRef<HTMLCanvasElement>(null), pts = useRef<{ x: number; y: number; t: number; cut?: boolean }[]>([]), id = useRef(-1), c = h?.team === 0 ? '#ff5a48' : h?.team === 1 ? '#4a9cff' : me.color, look = useRef({ c, stun: false }), swung = useRef(0); look.current = { c, stun: !!h?.stun }
  useEffect(() => {
    let raf = 0; const el = cv.current!, g = el.getContext('2d')!
    const fit = () => { const k = Math.min(2, devicePixelRatio), r = el.getBoundingClientRect(); el.width = r.width * k; el.height = r.height * k }; fit(); const ro = new ResizeObserver(fit); ro.observe(el)
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw); const P = pts.current; while (P.length && now - P[0].t > 220) P.shift(); g.clearRect(0, 0, el.width, el.height); g.lineCap = 'round'
      for (const [w, col] of [[20, look.current.stun ? '#6a6474' : look.current.c], [8, '#ffffff']] as const) for (let i = 1; i < P.length; i++) if (!P[i].cut) { g.strokeStyle = col; g.lineWidth = w * (el.height / 360) * (1 - (now - P[i].t) / 220); g.beginPath(); g.moveTo(P[i - 1].x * el.width, P[i - 1].y * el.height); g.lineTo(P[i].x * el.width, P[i].y * el.height); g.stroke() }
    }; raf = requestAnimationFrame(draw); return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [cam])
  const was = useRef(false); useEffect(() => { if (h?.stun && !was.current) { sfx('boom', 0.7); buzz([120, 60, 200]) } was.current = !!h?.stun }, [h?.stun])
  const put = (e: PointerEvent | React.PointerEvent, cut = false) => {
    const r = cv.current!.getBoundingClientRect(), x = clamp((e.clientX - r.left) / r.width, 0, 1), y = clamp((e.clientY - r.top) / r.height, 0, 1), P = pts.current, l = P[P.length - 1]; P.push({ x, y, t: performance.now(), cut }); blade.put(x * 2 - 1, 1 - y * 2)
    if (!cut && l && Math.hypot(x - l.x, y - l.y) > 0.05 && performance.now() - swung.current > 260) { swung.current = performance.now(); sfx('swish', 0.35) }
  }
  // Chơi bằng cam: đầu ngón trỏ là mũi dao, vung nhanh mới chém
  const hand = (f: HandFrame | null, t: number) => {
    const A = air.current; if (!f) { if (A.sw.lost(t)) blade.up(); blade.rove(null); return }
    const [rx, ry] = f.at(8), dt = Math.max(0.004, t - A.t); A.t = t; const x = A.x.step(rx, dt), y = A.y.step(ry, dt), r = A.sw.step(x, y, t), now = performance.now()
    for (const [a, b] of r.pts) blade.put(a, b); if (r.up) blade.up(); blade.rove([q3(x), q3(y)])
    if (r.pts.length > 1 && now - swung.current > 260) { swung.current = now; sfx('swish', 0.35) }
  }
  const info = <><header><b>{h?.pts ?? 0}</b>{h?.mode === 'coop' ? <span>{tr(msg('Đợt {0}', h.wave))}</span> : h && h.n > 1 && <span>{tr('Hạng {0}/{1}', h.rank, h.n)}</span>}{h?.x2 && <em>×2</em>}</header>{h && h.cn > 2 && <strong key={h.cn} className="n">{h.cn}</strong>}</>
  if (cam) return (
    <div className="pad fr" style={{ ['--c' as any]: c }}>
      <div className={h?.stun ? 'fr-mat stun' : 'fr-mat'}><canvas ref={cv} hidden />
        <HandCam color={c} secure={secure} onHand={hand} onStep={(ok) => ok && blade.wait(0)} back={() => { blade.wait(0); setCam(false) }}>{info}{(!h || h.phase === 'ready') && <p className="fr-how">{tr('Dựng máy lên, lùi lại chừng một sải tay. Khung nét đứt là màn hình TV, vung ngón trỏ để chém.')}</p>}</HandCam>
      </div>
    </div>
  )
  return (
    <div className="pad fr" style={{ ['--c' as any]: c }}>
      <div className={h?.stun ? 'fr-mat stun' : 'fr-mat'} role="application" aria-label={tr('Vuốt để chém')} onPointerDown={(e) => { if (id.current >= 0) return; id.current = e.pointerId; try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* con trỏ đã mất */ } put(e, true) }}
        onPointerMove={(e) => { if (e.pointerId !== id.current) return; const all = e.nativeEvent.getCoalescedEvents?.() ?? []; if (all.length > 3) { put(all[all.length >> 1]); put(e) } else put(e) }} onPointerUp={(e) => { if (e.pointerId === id.current) { id.current = -1; blade.up() } }} onPointerCancel={(e) => { if (e.pointerId === id.current) { id.current = -1; blade.up() } }}>
        <canvas ref={cv} />
        {info}
        {h?.stun ? <strong>{tr('Dao mẻ')}</strong> : (!h || h.phase === 'ready') && <p>{tr('Khung này là màn hình TV. Nhìn TV rồi vuốt ngang trái cây.')}</p>}
      </div>
    </div>
  )
}
