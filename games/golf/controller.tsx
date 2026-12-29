import { useEffect, useMemo, useRef, useState, type PointerEvent as PE } from 'react'
import { msg, tr, type ControllerProps, type Text } from '@arcade/sdk'
import { sfx } from '@arcade/sdk/audio'
import { Notice, type Tone } from '@arcade/sdk/notice'
import { buzz, useInput } from '@arcade/sdk/controls'
import './controller.css'
import { defOf, holeKey, type Ref } from './daily'
import { Hole } from './geo'
import { DECOS, itemOf, unlocked, type Slot } from './items'
import { marks, near } from './labels'
import { aimAt, drawMap, paintHole, type MapView } from './map'
import { padLook } from './look'
import { FX, type Mode } from './sim'

interface Hud {
  i: number; mode: Mode; ref: Ref; no: number; n: number; par: number; name: string; phase: string; t: number; left: number; max: number
  can: boolean; turn: string; s: number; st: number; done: boolean; in: boolean; it: string; fx: number; team: number; tot: number; pts: number; shot: number
  balls: [number, number, number, number][]; box: [number, number][]; lan: [number, number][]; note: Text; news: [number, Text, Text, Tone]; deco: [string, string, string]; have: [number, number, number]
}
interface In { a: number; p: number; n: number; sp: number; u: number; cam: number; deco: string[] | null }
const SENS = [{ name: 'Chậm', k: 0.45 }, { name: 'Vừa', k: 1 }, { name: 'Nhanh', k: 2 }]
const SLOTS: [Slot, string][] = [['skin', 'Bóng'], ['trail', 'Vệt bay'], ['hat', 'Nón']]
const load = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') as T } catch { return d } }
const keep = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* chế độ riêng tư */ } }

export default function GolfPad({ send, hud: h, me, players, options, caps }: ControllerProps<Hud>) {
  const inp = useInput<In>({ a: 0, p: 0, n: 0, sp: 0, u: 0, cam: 0, deco: null }, send)
  const glass = options.view !== 'tv'
  const [pow, setPow] = useState(0)
  const [over, setOver] = useState(false)
  const [sens, setSens] = useState<number>(() => load('golf-sens', 1))
  const [swing, setSwing] = useState(false)
  const [swingNote, setSwingNote] = useState('')
  const [wardrobe, setWardrobe] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const st = useRef({ a: 0, p: 0, n: -1, u: 0, over: false, zoom: 1, got: 0, can: false, key: '' })
  useEffect(() => {
    if (!glass) return
    padLook.set(me.id, st.current)
    return () => { padLook.delete(me.id) }
  }, [glass, me.id])
  const hud = useRef<Hud | null>(h); hud.current = h
  if (h) st.current.got = st.current.got || performance.now()

  const key = h ? holeKey(h.ref) : ''
  const hole = useMemo(() => (h ? new Hole(defOf(h.ref)) : null), [key])
  const holeRef = useRef(hole); holeRef.current = hole
  const image = useMemo(() => (hole && !glass ? paintHole(hole) : null), [hole, glass])
  const imageRef = useRef(image); imageRef.current = image
  // Đồng hồ vật cản chạy tiếp giữa hai lần nhận tin
  const clock = useRef({ t: 0, at: 0 })
  useEffect(() => { if (h) clock.current = { t: h.t, at: performance.now() } }, [h?.t, key])
  const now = () => clock.current.t + (hud.current?.phase === 'end' ? 0 : (performance.now() - clock.current.at) / 1000)

  // Băng tin của riêng mình: vào lỗ, rớt nước, hết lượt, bị phá
  const box = useRef<HTMLDivElement>(null), note = useRef<Notice | null>(null), heard = useRef(-1)
  useEffect(() => {
    if (!box.current) return
    note.current = new Notice(box.current, true)
    return () => { note.current?.dispose(); note.current = null }
  }, [!!h])
  useEffect(() => {
    if (!h) return
    const [n, title, sub, tone] = h.news
    if (heard.current >= 0 && n > heard.current) { note.current?.big(title, sub || undefined, { tone, ms: 1900 }); sfx(tone === 'bad' ? 'lose' : 'ok', 0.6); buzz(tone === 'bad' ? [80, 50, 80] : [30, 40, 60]) }
    heard.current = n
  }, [h?.news[0]])

  // Vào trận: nối tiếp số đếm, mặc đồ đã chọn
  useEffect(() => {
    if (!h || st.current.n >= 0) return
    st.current.n = h.shot
    inp.set({ n: h.shot, deco: load<string[] | null>('golf-deco', null) }, true)
  }, [!!h])
  // Bóng vừa dừng thì quay sẵn về phía đường tới lỗ
  useEffect(() => {
    if (!h || !hole) return
    const fresh = st.current.key !== key + ':' + h.s
    if (h.can && fresh) { st.current.key = key + ':' + h.s; st.current.a = aimAt(hole, h.balls[h.i][0], h.balls[h.i][1]); inp.set({ a: st.current.a, p: 0 }, true) }
    if (h.can && !st.current.can) { buzz([30, 40, 30]) }
    st.current.can = h.can
    if (!h.can) { setPow(0); st.current.p = 0 }
  }, [h?.can, h?.s, key])

  useEffect(() => {
    if (glass) return
    let raf = 0
    const frame = () => {
      raf = requestAnimationFrame(frame)
      const c = canvas.current, q = hud.current, o = holeRef.current, img = imageRef.current
      if (!c || !q || !o || !img) return
      const r = c.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(r.width * dpr), hh = Math.round(r.height * dpr)
      if (!w || !hh) return
      if (c.width !== w || c.height !== hh) { c.width = w; c.height = hh }
      const v: MapView = { a: st.current.a, p: st.current.p, over: st.current.over, zoom: st.current.zoom, t: now(), aid: options.aid ?? 'long', colors: players.map((p) => p.color), me: q.i, can: q.can, balls: q.balls, box: q.box, lan: q.lan, fx: q.fx }
      drawMap(c.getContext('2d')!, o, img, v)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [glass])

  const turn = (d: number) => { st.current.a += d; inp.set({ a: st.current.a }) }
  const power = (p: number) => {
    if (Math.floor(p * 10) !== Math.floor(st.current.p * 10)) buzz(p > 0.85 ? 22 : 4 + Math.round(p * 8))
    st.current.p = p; setPow(p); inp.set({ p })
  }
  const fire = (p: number) => {
    st.current.p = 0; setPow(0)
    if (p > 0.03 && hud.current?.can) { buzz(20 + Math.round(p * 60)); st.current.n++; inp.set({ a: st.current.a, p: 0, sp: p, n: st.current.n }, true) }
    else inp.set({ p: 0 }, true)
  }

  // Vuốt trên bản đồ: ngắm. Vuốt chậm xoay rất ít để chỉnh kỹ.
  const look = useRef<{ x: number; y: number } | null>(null)
  const lookProps = {
    onPointerDown: (e: PE) => { try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* ngón đã nhấc */ } look.current = { x: e.clientX, y: e.clientY } },
    onPointerMove: (e: PE) => {
      const l = look.current
      if (!l) return
      const dx = e.clientX - l.x, dy = e.clientY - l.y
      look.current = { x: e.clientX, y: e.clientY }
      if (Math.abs(dx) > Math.abs(dy) * 0.5) turn(dx * SENS[sens].k * (0.0016 + Math.min(0.009, Math.abs(dx) * 0.0006)))
      else st.current.zoom = Math.max(0.5, Math.min(2.2, st.current.zoom * (1 + dy * 0.005)))
    },
    onPointerUp: () => { look.current = null }, onPointerCancel: () => { look.current = null },
  }
  // Kéo ná: kéo xuống lấy lực, lệch ngang chỉnh hướng thật mịn, kéo về chỗ cũ là huỷ
  const pull = useRef<{ id: number; x: number; y: number; lx: number; h: number } | null>(null)
  const pullProps = {
    onPointerDown: (e: PE) => {
      if (pull.current || !hud.current?.can) return
      try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* ngón đã nhấc */ }
      const r = e.currentTarget.getBoundingClientRect()
      pull.current = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, h: Math.max(42, Math.min(190, innerHeight * 0.24, r.bottom - e.clientY - 8)) }
      if (swing) startSwing()
    },
    onPointerMove: (e: PE) => {
      const q = pull.current
      if (!q || q.id !== e.pointerId || swing) return
      turn(-(e.clientX - q.lx) * 0.0009 * SENS[sens].k)
      q.lx = e.clientX
      const dy = e.clientY - q.y
      power(dy < 10 ? 0 : Math.min(1, (dy - 10) / q.h))
    },
    onPointerUp: (e: PE) => { const q = pull.current; if (!q || q.id !== e.pointerId) return; pull.current = null; if (swing) stopSwing(); fire(st.current.p) },
    onPointerCancel: () => { pull.current = null; if (swing) stopSwing(); power(0) },
  }
  // Vung máy như vung gậy: tốc độ xoay lớn nhất trong lúc giữ tay là lực đánh
  const motion = useRef<((e: DeviceMotionEvent) => void) | null>(null)
  const startSwing = () => {
    let peak = 0
    motion.current = (e) => {
      const r = e.rotationRate
      if (!r) return
      peak = Math.max(peak, Math.hypot(r.alpha ?? 0, r.beta ?? 0, r.gamma ?? 0))
      if (peak > 70) power(Math.min(1, (peak - 70) / 560))
    }
    window.addEventListener('devicemotion', motion.current)
  }
  const stopSwing = () => { if (motion.current) window.removeEventListener('devicemotion', motion.current); motion.current = null }
  useEffect(() => stopSwing, [])
  const toggleSwing = async () => {
    if (swing) { setSwing(false); setSwingNote(''); return }
    const D = (window as any).DeviceMotionEvent
    let ok = window.isSecureContext && !!D
    if (ok && D.requestPermission) { try { ok = (await D.requestPermission()) === 'granted' } catch { ok = false } }
    if (ok) ok = await new Promise<boolean>((res) => {
      const done = (v: boolean) => { removeEventListener('devicemotion', f); clearTimeout(t); res(v) }
      const f = (e: DeviceMotionEvent) => { if (e.rotationRate && e.rotationRate.alpha !== null) done(true) }
      const t = setTimeout(() => done(false), 900)
      addEventListener('devicemotion', f)
    })
    setSwing(ok)
    setSwingNote(ok ? '' : 'Máy này chưa cho đo chuyển động, cứ kéo để đánh nhé')
  }

  if (!h || !hole) return <div className="pad gp"><h2>{tr('Đang vào sân…')}</h2></div>
  const item = itemOf(h.it)
  const status = h.phase === 'intro' ? tr('Lỗ {0}: chuẩn bị', h.no) : h.phase !== 'play' ? tr(h.phase === 'replay' ? 'Xem chiếu lại trên TV' : 'Xem bảng điểm trên TV') : h.done ? (h.in ? tr('Vào lỗ sau {0} gậy!', h.s) : tr('Hết gậy ở lỗ này')) : h.fx & FX.frozen ? tr('Đang bị đóng băng!') : h.can ? tr(h.mode === 'stars' ? 'Lấy đèn lồng rồi vào lỗ!' : glass ? 'Vuốt ngang để ngắm' : 'Đánh bóng vào lỗ!') : h.turn && h.turn !== me.name ? tr('Lượt của {0}', h.turn) : h.mode === 'team' && h.st === 0 ? tr('Chờ cả đội đánh xong') : tr('Bóng đang lăn')
  // Còn bao xa và cạnh mình có gì
  const [bx, by] = h.balls[h.i], far = Math.round(hole.way(bx, by))
  const by_ = h.phase === 'play' && !h.done ? near(marks(hole, h.t), [[bx, by]], 3.5)[0] : undefined
  const pick = (slot: Slot, id: string) => {
    const k = SLOTS.findIndex((s) => s[0] === slot), deco = [...h.deco]
    deco[k] = id; keep('golf-deco', deco); inp.set({ deco }, true); buzz(8)
  }
  return (
    <div className={`pad gp${glass ? ' gp-glass' : ''}${h.can ? ' gp-mine' : ''}`}>
      <div className="gp-news" ref={box} />
      <header><b>{me.name}{h.mode === 'team' ? ` · ${tr('Đội {0}', h.team + 1)}` : ''}</b><span>{tr('Lỗ {0}/{1}', h.no, h.n)} · {tr('Chuẩn {0}', h.par)} · {h.left}s</span></header>
      <div className="gp-stat"><h2>{status}</h2><p><small>{tr('Gậy')} </small><b>{h.s}</b><small>{h.s > h.max ? '' : `/${h.max}`}</small></p></div>
      <p className="gp-info">{h.done || far > 150 ? '' : tr('Còn {0} m tới lỗ', far)}{by_ ? ` · ${tr('Gần bạn: {0}, {1}', tr(by_.name), tr(by_.tip))}` : ''}</p>
      <div className="gp-map" {...lookProps}>
        {!glass && <canvas ref={canvas} />}
        {h.note !== '' && <em>{tr(h.note)}</em>}
      </div>
      <div className="gp-tools">
        <button aria-label={tr('Xoay trái một chút')} onClick={() => turn(-0.008 * SENS[sens].k)}>◀</button>
        <button onClick={() => { st.current.over = !over; setOver(!over); inp.set({ cam: over ? 0 : 1 }, true) }} aria-pressed={over}>{tr(glass && over ? 'Sau bóng' : 'Toàn sân')}</button>
        <button onClick={() => { const v = (sens + 1) % 3; setSens(v); keep('golf-sens', v) }}><small>{tr('Độ nhạy')}</small>{tr(SENS[sens].name)}</button>
        {caps.gyro && <button onClick={toggleSwing} aria-pressed={swing}>{tr('Vung máy')}</button>}
        <button onClick={() => setWardrobe(true)}>{tr('Trang trí')}</button>
        <button aria-label={tr('Xoay phải một chút')} onClick={() => turn(0.008 * SENS[sens].k)}>▶</button>
      </div>
      {swingNote && <p className="gp-warn">{tr(swingNote)}</p>}
      <div className="gp-shot">
        <div className={`gp-pull${h.can ? '' : ' gp-off'}`} {...pullProps} role="slider" aria-label={tr('Lực đánh')} aria-valuenow={Math.round(pow * 100)} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: `${pow * 100}%` }} />
          <b>{pow > 0.03 ? Math.round(pow * 100) + '%' : h.can ? tr(swing ? 'Giữ ở đây rồi vung máy' : glass ? 'Kéo xuống để đánh' : 'Chạm và kéo xuống, thả ra là đánh') : '…'}</b>
        </div>
        {(h.mode === 'party') && <button className="gp-item" disabled={!item || h.done || h.phase !== 'play'} style={item ? { background: item.color } : undefined} onClick={() => { buzz(30); st.current.u++; inp.set({ u: st.current.u }, true) }}>{item ? <><b>{tr(item.name)}</b><small>{tr(item.note)}</small></> : <small>{tr('Lăn qua hộp quà để nhặt đồ')}</small>}</button>}
      </div>
      {wardrobe && <div className="gp-ward">
        <h2>{tr('Trang trí của tôi')}</h2>
        <p>{tr('Đã vào {0} lỗ · {1} cú một gậy · {2} sao', h.have[0], h.have[1], h.have[2])}</p>
        {SLOTS.map(([slot, label], k) => {
          const open = unlocked(slot, h.have)
          return <section key={slot}><h3>{tr(label)}</h3><div>{DECOS[slot].map((d) => <button key={d.id} disabled={!open.includes(d.id)} aria-pressed={h.deco[k] === d.id} onClick={() => pick(slot, d.id)}>{tr(d.name)}{!open.includes(d.id) && <small>{d.need[0] ? tr('{0} lỗ', d.need[0]) : ''} {d.need[1] ? tr('{0} cú một gậy', d.need[1]) : ''} {d.need[2] ? tr('{0} sao', d.need[2]) : ''}</small>}</button>)}</div></section>
        })}
        <button className="gp-ok" onClick={() => setWardrobe(false)}>{tr('Xong')}</button>
      </div>}
    </div>
  )
}
