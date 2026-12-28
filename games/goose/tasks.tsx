/**
 * Việc tay chân trên điện thoại. Tất cả vẽ trong khung 320×220 rồi co theo máy, nên máy nhỏ hay to đều vừa.
 * Vịt làm y hệt ngỗng: cùng hình, cùng tiếng, chỉ là máy chính không tính.
 */
import { useEffect, useMemo, useRef, useState, type PointerEvent as PE, type ReactNode } from 'react'
import { tr } from '@arcade/sdk'
import { sfx } from '@arcade/sdk/audio'
import type { Game } from './maps'

const { floor, random, hypot, atan2, min, max, abs, PI } = Math
const rnd = (n: number) => floor(random() * n)
const mix = <T,>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]] } return a }
const range = (n: number) => Array.from({ length: n }, (_, i) => i)
type P = { x: number; y: number }
type G = { done(): void; gyro: boolean }
const INK = '#1b1530', CREAM = '#fff4dc', GOLD = '#ffb61e', RED = '#e23b4e', GREEN = '#2fbf6a', BLUE = '#2f8cff', WOOD = '#b07a45'
const COL = [RED, BLUE, GOLD, GREEN]

/** Khung vẽ nhận một ngón tay, toạ độ tính theo khung 320×220. */
function Board({ children, down, move, up, bg = '#3a2c6e' }: { children: ReactNode; down?(p: P): void; move?(p: P): void; up?(p: P): void; bg?: string }) {
  const id = useRef<number | null>(null)
  const at = (e: PE<SVGSVGElement>) => { const m = e.currentTarget.getScreenCTM()!.inverse(); return { x: e.clientX * m.a + e.clientY * m.c + m.e, y: e.clientX * m.b + e.clientY * m.d + m.f } }
  const end = (e: PE<SVGSVGElement>) => { if (id.current !== e.pointerId) return; id.current = null; up?.(at(e)) }
  return (
    <svg className="gk-board" viewBox="0 0 320 220" style={{ background: bg }} onPointerDown={(e) => { if (id.current !== null) return; id.current = e.pointerId; try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* con trỏ đã mất */ } down?.(at(e)) }} onPointerMove={(e) => { if (id.current === e.pointerId) move?.(at(e)) }} onPointerUp={end} onPointerCancel={end}>
      {children}
    </svg>
  )
}
const T = ({ x, y, s = 16, c = CREAM, children }: { x: number; y: number; s?: number; c?: string; children: ReactNode }) => <text x={x} y={y} fontSize={s} fontWeight="800" textAnchor="middle" fill={c} style={{ pointerEvents: 'none' }}>{children}</text>
const Bar = ({ v, y = 205 }: { v: number; y?: number }) => <g><rect x="60" y={y} width="200" height="10" rx="5" fill="#ffffff2a" /><rect x="60" y={y} width={200 * max(0, min(1, v))} height="10" rx="5" fill={GREEN} /></g>
/** Gọi lại đều đặn, cho việc cần giữ một lúc. */
function useTick(f: (dt: number) => void) {
  const fn = useRef(f); fn.current = f
  useEffect(() => { let id = 0, last = performance.now(); const loop = (now: number) => { id = requestAnimationFrame(loop); fn.current(min(0.05, (now - last) / 1000)); last = now }; id = requestAnimationFrame(loop); return () => cancelAnimationFrame(id) }, [])
}

function Wires({ done }: G) {
  const left = useMemo(() => mix(range(4)), []), right = useMemo(() => mix(range(4)), []), [ok, setOk] = useState<number[]>([]), [drag, setDrag] = useState<{ c: number; p: P } | null>(null)
  const Y = (i: number) => 35 + i * 50
  return (
    <Board down={(p) => { const i = range(4).find((i) => hypot(p.x - 40, p.y - Y(i)) < 28); if (i !== undefined && !ok.includes(left[i])) setDrag({ c: left[i], p }) }} move={(p) => drag && setDrag({ ...drag, p })}
      up={(p) => { if (!drag) return; const j = range(4).find((j) => hypot(p.x - 280, p.y - Y(j)) < 32); if (j !== undefined && right[j] === drag.c) { const n = [...ok, drag.c]; setOk(n); sfx('click'); if (n.length === 4) done() } setDrag(null) }}>
      {ok.map((c) => <path key={c} d={`M40 ${Y(left.indexOf(c))}C160 ${Y(left.indexOf(c))} 160 ${Y(right.indexOf(c))} 280 ${Y(right.indexOf(c))}`} stroke={COL[c]} strokeWidth="9" fill="none" />)}
      {drag && <path d={`M40 ${Y(left.indexOf(drag.c))}L${drag.p.x} ${drag.p.y}`} stroke={COL[drag.c]} strokeWidth="9" strokeLinecap="round" />}
      {range(4).map((i) => <g key={i}><circle cx="40" cy={Y(i)} r="17" fill={COL[left[i]]} stroke={INK} strokeWidth="4" /><rect x="264" y={Y(i) - 16} width="32" height="32" rx="7" fill={COL[right[i]]} stroke={INK} strokeWidth="4" /></g>)}
    </Board>
  )
}

/** Ống nước: chạm để xoay cho nước chảy từ trái qua phải. */
function Pipes({ done }: G) {
  const { tiles, r0, r1 } = useMemo(() => {
    // Đường đi ngẫu nhiên qua 4 cột, 3 hàng; ô nào ngoài đường thì là ống thừa
    const path: [number, number][] = []; const r0 = rnd(3); let r = r0
    for (let x = 0; x < 4; x++) { path.push([x, r]); const to = x === 3 ? r : rnd(3); while (r !== to) { r += to > r ? 1 : -1; path.push([x, r]) } }
    const tiles = range(12).map(() => ({ bend: rnd(2) === 1, rot: rnd(4) }))
    path.forEach(([x, y], k) => { const a = k ? path[k - 1] : [-1, y], b = path[k + 1] ?? [4, y]; tiles[y * 4 + x] = { bend: !(a[0] === b[0] || a[1] === b[1]), rot: rnd(4) } })
    return { tiles, r0, r1: r }
  }, [])
  const [rot, setRot] = useState(tiles.map((t) => t.rot))
  // Cửa ống theo hướng: 0 trên, 1 phải, 2 dưới, 3 trái
  const ends = (i: number, q: number[]) => (tiles[i].bend ? [0, 1] : [1, 3]).map((d) => (d + q[i]) % 4)
  const flow = (q: number[]) => {
    let x = 0, y = r0, from = 3; const wet: number[] = []
    for (let n = 0; n < 24; n++) {
      if (x === 4 && y === r1) return { wet, ok: true }
      if (x < 0 || x > 3 || y < 0 || y > 2) break
      const i = y * 4 + x, e = ends(i, q); if (!e.includes(from) || wet.includes(i)) break
      wet.push(i); const out = e[0] === from ? e[1] : e[0]; x += [0, 1, 0, -1][out]; y += [-1, 0, 1, 0][out]; from = (out + 2) % 4
    }
    return { wet, ok: false }
  }
  // Không để ra đề đã giải sẵn
  useEffect(() => { if (flow(rot).ok) setRot(rot.map((v, i) => (i === r0 * 4 ? v + 1 : v))) }, [])
  const { wet } = flow(rot), X = (i: number) => 66 + (i % 4) * 62, Y = (i: number) => 48 + floor(i / 4) * 62
  return (
    <Board down={(p) => { const i = range(12).find((i) => abs(p.x - X(i)) < 31 && abs(p.y - Y(i)) < 31); if (i === undefined) return; const q = rot.map((v, k) => (k === i ? (v + 1) % 4 : v)); setRot(q); sfx('click'); if (flow(q).ok) done() }}>
      <path d={`M0 ${Y(r0 * 4)}H36M284 ${Y(r1 * 4)}H320`} stroke="#4fb8e8" strokeWidth="14" />
      {range(12).map((i) => <g key={i} transform={`translate(${X(i)} ${Y(i)})`}><rect x="-29" y="-29" width="58" height="58" rx="9" fill="#2a1f52" stroke={INK} strokeWidth="3" /><g transform={`rotate(${rot[i] * 90})`}><path d={tiles[i].bend ? 'M0 -29V0H29' : 'M-29 0H29'} stroke={wet.includes(i) ? '#4fb8e8' : '#b9b3c8'} strokeWidth="14" fill="none" strokeLinejoin="round" /></g></g>)}
    </Board>
  )
}

/** Phân loại: kéo từng thứ vào đúng rổ. */
function Sort({ done }: G) {
  const shape = (k: number, x: number, y: number, s = 1) => k === 0 ? <circle cx={x} cy={y} r={16 * s} fill="#ff8a2a" stroke={INK} strokeWidth="3" /> : k === 1 ? <path d={`M${x} ${y - 19 * s}L${x + 18 * s} ${y + 14 * s}H${x - 18 * s}Z`} fill="#6abf3a" stroke={INK} strokeWidth="3" strokeLinejoin="round" /> : <rect x={x - 17 * s} y={y - 11 * s} width={34 * s} height={22 * s} rx={11 * s} fill="#b05ac8" stroke={INK} strokeWidth="3" />
  const [items, setItems] = useState(() => mix(range(6).map((i) => i % 3)).map((k, i) => ({ k, x: 40 + i * 48, y: 45 + (i % 2) * 34 }))), [held, setHeld] = useState(-1), home = useRef<P>({ x: 0, y: 0 })
  const put = (i: number, p: P) => setItems((l) => l.map((q, j) => (j === i ? { ...q, ...p } : q)))
  return (
    <Board down={(p) => { const i = items.findIndex((q) => q.k >= 0 && hypot(p.x - q.x, p.y - q.y) < 26); if (i >= 0) { setHeld(i); home.current = items[i] } }} move={(p) => held >= 0 && put(held, p)}
      up={(p) => { if (held < 0) return; const bin = floor(p.x / 107); if (p.y > 130 && bin === items[held].k) { sfx('click'); const n = items.map((q, j) => (j === held ? { ...q, k: -1 } : q)); setItems(n); if (n.every((q) => q.k < 0)) done() } else put(held, home.current); setHeld(-1) }}>
      {range(3).map((k) => <g key={k}><path d={`M${8 + k * 107} 145h91l-10 66H${18 + k * 107}z`} fill={WOOD} stroke={INK} strokeWidth="4" />{shape(k, 53 + k * 107, 178, 0.8)}</g>)}
      {items.map((q, i) => q.k >= 0 && <g key={i}>{shape(q.k, q.x, q.y)}</g>)}
    </Board>
  )
}

/** Múc: nhúng gáo vào nồi rồi đổ vào tô, ba lần. */
function Scoop({ done }: G) {
  const [p, setP] = useState({ x: 160, y: 60 }), [full, setFull] = useState(false), [n, setN] = useState(0)
  const at = (q: P) => { setP(q); if (!full && hypot(q.x - 75, (q.y - 150) * 1.6) < 50) { setFull(true); sfx('splash', 0.5) } else if (full && hypot(q.x - 245, q.y - 160) < 45) { setFull(false); sfx('click'); setN(n + 1); if (n + 1 >= 3) done() } }
  return (
    <Board down={at} move={at}>
      <path d="M20 130h110v45a55 30 0 0 1-110 0z" fill="#8a8f9e" stroke={INK} strokeWidth="4" /><ellipse cx="75" cy="132" rx="55" ry="18" fill="#e8a23a" stroke={INK} strokeWidth="4" />
      <path d="M200 160h90q-5 45-45 45t-45-45z" fill={CREAM} stroke={INK} strokeWidth="4" /><path d={`M205 ${162 + (3 - n) * 4}q40 ${n * 6} 80 0`} fill="#e8a23a" opacity={n ? 1 : 0} />
      <g transform={`translate(${p.x} ${p.y})`}><path d="M10 -8L60 -55" stroke={WOOD} strokeWidth="11" strokeLinecap="round" /><path d="M-24 0h48q-4 26-24 26T-24 0z" fill="#d8d0c0" stroke={INK} strokeWidth="4" />{full && <ellipse rx="22" ry="7" fill="#e8a23a" stroke={INK} strokeWidth="3" />}</g>
      <Bar v={n / 3} />
    </Board>
  )
}

/** Dò: kéo núm tới đúng sóng rồi giữ yên. */
function Tune({ done }: G) {
  const goal = useMemo(() => 0.15 + random() * 0.7, []), [v, setV] = useState(goal > 0.5 ? 0.1 : 0.9), held = useRef(0), [k, setK] = useState(0), t = useRef(0), near = abs(v - goal) < 0.045
  useTick((dt) => { t.current += dt * 6; held.current = near ? held.current + dt : 0; setK(held.current / 1.3); if (held.current > 1.3) { held.current = -99; done() } })
  const set = (p: P) => setV(min(1, max(0, (p.x - 40) / 240))), noise = min(1, abs(v - goal) * 3)
  return (
    <Board down={set} move={set}>
      <rect x="30" y="20" width="260" height="90" rx="10" fill="#10201c" stroke={INK} strokeWidth="4" />
      <path d={'M40 65' + range(49).map((i) => `L${40 + i * 5} ${65 + Math.sin(i * 0.6 + t.current) * 26 * (1 - noise) + (random() - 0.5) * 60 * noise}`).join('')} fill="none" stroke={near ? GREEN : '#7ad0a0'} strokeWidth="3" />
      <rect x="40" y="145" width="240" height="14" rx="7" fill={INK} />
      <circle cx={40 + v * 240} cy="152" r="24" fill={near ? GREEN : GOLD} stroke={INK} strokeWidth="4" /><path d={`M${40 + v * 240} 138v14`} stroke={INK} strokeWidth="5" />
      <Bar v={k} />
    </Board>
  )
}

/** Thăng bằng: nghiêng máy (hoặc kéo tay) giữ quả trứng trong vòng giữa. */
function Balance({ done, gyro }: G) {
  const st = useRef({ x: 60, y: 60, vx: 0, vy: 0, tx: 0, ty: 0, held: 0, drag: false, done: false }), [, draw] = useState(0)
  useEffect(() => {
    if (!gyro) return
    let base: { b: number; g: number } | null = null
    const f = (e: DeviceOrientationEvent) => { if (e.beta === null || e.gamma === null) return; base ??= { b: e.beta, g: e.gamma }; const a = (screen.orientation?.angle ?? 90) === 90 ? 1 : -1; st.current.tx = max(-1, min(1, ((e.beta - base.b) * a) / 22)); st.current.ty = max(-1, min(1, (-(e.gamma - base.g) * a) / 22)) }
    addEventListener('deviceorientation', f); return () => removeEventListener('deviceorientation', f)
  }, [gyro])
  useTick((dt) => {
    const s = st.current, wob = performance.now() / 700
    s.vx += (s.tx * 420 + Math.sin(wob * 1.7) * 70) * dt; s.vy += (s.ty * 420 + Math.cos(wob * 1.3) * 70) * dt
    s.vx *= 0.96; s.vy *= 0.96; s.x += s.vx * dt; s.y += s.vy * dt
    const d = hypot(s.x, s.y); if (d > 90) { s.x *= 90 / d; s.y *= 90 / d; s.vx *= -0.3; s.vy *= -0.3 }
    s.held = d < 34 ? s.held + dt : max(0, s.held - dt * 0.6)
    if (s.held > 2.5 && !s.done) { s.done = true; done() }
    draw((n) => n + 1)
  })
  const push = (p: P) => { const s = st.current; s.tx = max(-1, min(1, (p.x - 160) / 80)); s.ty = max(-1, min(1, (p.y - 105) / 80)); s.drag = true }
  const s = st.current
  return (
    <Board down={push} move={push} up={() => { s.tx = s.ty = 0 }}>
      <circle cx="160" cy="105" r="98" fill={WOOD} stroke={INK} strokeWidth="5" /><circle cx="160" cy="105" r="34" fill="none" stroke={GREEN} strokeWidth="5" strokeDasharray="10 7" />
      <ellipse cx={160 + s.x} cy={105 + s.y} rx="15" ry="19" fill={CREAM} stroke={INK} strokeWidth="4" />
      <Bar v={s.held / 2.5} />
      <T x={52} y={20} s={13}>{tr(gyro ? 'Nghiêng máy hoặc kéo' : 'Kéo để nghiêng mâm')}</T>
    </Board>
  )
}

/** Quét: vuốt cho lá bay khỏi sân. */
function Sweep({ done }: G) {
  const [leaves, set] = useState(() => range(14).map(() => ({ x: 60 + rnd(200), y: 45 + rnd(130), a: rnd(360) }))), last = useRef<P | null>(null), [b, setB] = useState<P>({ x: 280, y: 190 })
  const go = (p: P) => {
    const o = last.current ?? p; last.current = p; setB(p)
    const n = leaves.map((l) => (hypot(l.x - p.x, l.y - p.y) < 30 ? { ...l, x: l.x + (p.x - o.x) * 1.6, y: l.y + (p.y - o.y) * 1.6, a: l.a + 25 } : l)).filter((l) => l.x > 20 && l.x < 300 && l.y > 15 && l.y < 205)
    if (n.length < leaves.length) sfx('click', 0.4)
    set(n); if (!n.length && leaves.length) done()
  }
  return (
    <Board down={(p) => { last.current = null; go(p) }} move={go} bg="#8a6a4a">
      {leaves.map((l, i) => <path key={i} transform={`translate(${l.x} ${l.y}) rotate(${l.a})`} d="M-16 0Q0-12 16 0Q0 12-16 0ZM-16 0H16" fill={i % 3 ? '#8fae3a' : '#d8a23a'} stroke={INK} strokeWidth="2.5" />)}
      <g transform={`translate(${b.x} ${b.y})`}><path d="M0 0L40-60" stroke={WOOD} strokeWidth="9" strokeLinecap="round" /><path d="M-22 14L4-10 20 4 2 28z" fill={GOLD} stroke={INK} strokeWidth="3" /></g>
    </Board>
  )
}

/** Quạt bếp: vuốt lên xuống, giữ kim lửa trong vùng xanh. */
function Fan({ done }: G) {
  const s = useRef({ heat: 0.1, held: 0, y: 0, a: 0, done: false }), [, draw] = useState(0)
  useTick((dt) => { const q = s.current; q.heat = max(0, q.heat - dt * 0.22); if (q.heat > 0.5 && q.heat < 0.8) q.held += dt; if (q.held > 3 && !q.done) { q.done = true; done() } draw((n) => n + 1) })
  const q = s.current, move = (p: P) => { const d = abs(p.y - q.y); q.y = p.y; q.heat = min(1, q.heat + d * 0.0016); q.a = (p.y - 110) / 3 }
  return (
    <Board down={(p) => { q.y = p.y }} move={move}>
      <path d="M40 170h130l-12 40H52z" fill="#7a5a50" stroke={INK} strokeWidth="4" />
      <path d={`M105 ${170 - q.heat * 130}Q${150} 150 130 170H80Q60 150 105 ${170 - q.heat * 130}Z`} fill={q.heat > 0.8 ? RED : '#ff8a2a'} stroke={INK} strokeWidth="3" />
      <rect x="190" y="20" width="26" height="170" rx="13" fill={INK} /><rect x="190" y={190 - 0.8 * 170} width="26" height={0.3 * 170} fill={GREEN} opacity=".8" /><path d={`M184 ${190 - q.heat * 170}h38`} stroke={CREAM} strokeWidth="7" strokeLinecap="round" />
      <g transform={`translate(270 110) rotate(${q.a})`}><path d="M0 70V10" stroke={WOOD} strokeWidth="10" strokeLinecap="round" /><path d="M0 14C-55 0-45-70 0-70S55 0 0 14Z" fill={CREAM} stroke={INK} strokeWidth="4" /></g>
      <Bar v={q.held / 3} />
    </Board>
  )
}

/** Xếp số: chạm lần lượt từ 1 tới 9. */
function Order({ done }: G) {
  const nums = useMemo(() => mix(range(9).map((i) => i + 1)), []), [n, setN] = useState(0), [bad, setBad] = useState(0)
  return (
    <Board down={(p) => { const i = range(9).find((i) => abs(p.x - (90 + (i % 3) * 70)) < 33 && abs(p.y - (42 + floor(i / 3) * 62)) < 30); if (i === undefined) return; if (nums[i] === n + 1) { sfx('click'); setN(n + 1); if (n + 1 === 9) done() } else if (nums[i] > n) { setN(0); setBad(bad + 1) } }}>
      {nums.map((v, i) => <g key={i} transform={`translate(${90 + (i % 3) * 70} ${42 + floor(i / 3) * 62})`}><rect x="-31" y="-28" width="62" height="56" rx="10" fill={v <= n ? GREEN : CREAM} stroke={INK} strokeWidth="4" /><T x={0} y={9} s={26} c={INK}>{v}</T></g>)}
      <Bar v={n / 9} />
    </Board>
  )
}

/** Cân: giữ để đổ, nhả đúng vạch. */
function Weigh({ done }: G) {
  const goal = useMemo(() => 4 + rnd(5), []), s = useRef({ w: 0, pour: false, rest: 0, done: false }), [, draw] = useState(0)
  useTick((dt) => { const q = s.current; if (q.pour) { q.w = min(10, q.w + dt * 3); q.rest = 0 } else if (abs(q.w - goal) <= 0.35) { if ((q.rest += dt) > 0.6 && !q.done) { q.done = true; done() } } else if (q.w > goal) q.w = max(0, q.w - dt * 2.5); draw((n) => n + 1) })
  const q = s.current
  return (
    <Board down={() => { q.pour = true }} up={() => { q.pour = false }}>
      <path d="M40 20h80l-22 55H62z" fill={WOOD} stroke={INK} strokeWidth="4" />{q.pour && <path d="M80 75v100" stroke="#e8cf8a" strokeWidth="8" strokeDasharray="4 6" />}
      <path d={`M30 180h110l-10-${8 + q.w * 4}H40z`} fill="#e8cf8a" stroke={INK} strokeWidth="4" /><rect x="20" y="180" width="130" height="18" rx="5" fill="#8a8f9e" stroke={INK} strokeWidth="4" />
      <rect x="185" y="30" width="110" height="60" rx="10" fill="#10201c" stroke={INK} strokeWidth="4" /><T x={240} y={72} s={34} c={abs(q.w - goal) <= 0.35 ? GREEN : CREAM}>{q.w.toFixed(1)}</T>
      <T x={240} y={116}>{tr('Cần {0} ký', goal)}</T><T x={240} y={150} s={14}>{tr('Giữ để đổ, nhả đúng số')}</T>
    </Board>
  )
}

/** Khoá số: vuốt từng ống lên xuống cho khớp mã. */
function Lock({ done }: G) {
  const code = useMemo(() => range(3).map(() => rnd(10)), []), [v, setV] = useState(() => code.map((c) => (c + 3 + rnd(5)) % 10)), grab = useRef<{ i: number; y: number } | null>(null)
  return (
    <Board down={(p) => { const i = range(3).find((i) => abs(p.x - (90 + i * 70)) < 32); if (i !== undefined) grab.current = { i, y: p.y } }}
      move={(p) => { const g = grab.current; if (!g || abs(p.y - g.y) < 18) return; const q = v.map((x, i) => (i === g.i ? (x + (p.y < g.y ? 1 : 9)) % 10 : x)); g.y = p.y; setV(q); sfx('click', 0.6); if (q.every((x, i) => x === code[i])) { grab.current = null; done() } }} up={() => (grab.current = null)}>
      <rect x="95" y="8" width="130" height="36" rx="8" fill={CREAM} stroke={INK} strokeWidth="4" /><T x={160} y={35} s={26} c={INK}>{code.join(' ')}</T>
      {v.map((x, i) => <g key={i} transform={`translate(${90 + i * 70} 135)`}><rect x="-28" y="-70" width="56" height="140" rx="12" fill={x === code[i] ? GREEN : '#8a8f9e'} stroke={INK} strokeWidth="4" /><T x={0} y={13} s={38} c={INK}>{x}</T><T x={0} y={-42} s={18} c={INK}>{(x + 1) % 10}</T><T x={0} y={56} s={18} c={INK}>{(x + 9) % 10}</T></g>)}
    </Board>
  )
}

/** Hái: chỉ chạm búp non màu sáng, đừng đụng lá già hay sâu. */
function Pick({ done }: G) {
  const make = () => ({ k: random() < 0.45 ? 0 : random() < 0.75 ? 1 : 2, t: random() })
  const [buds, set] = useState(() => { const l = range(12).map(make); range(4).forEach((i) => (l[i].k = 0)); return mix(l) }), [n, setN] = useState(0)
  return (
    <Board bg="#2f5a38" down={(p) => { const i = range(12).find((i) => hypot(p.x - (55 + (i % 4) * 70), p.y - (40 + floor(i / 4) * 60)) < 30); if (i === undefined) return; const good = buds[i].k === 0; sfx('click'); setN(good ? n + 1 : max(0, n - 1)); if (good && n + 1 >= 5) done(); set(buds.map((b, j) => (j === i ? make() : b))) }}>
      {buds.map((b, i) => <g key={i} transform={`translate(${55 + (i % 4) * 70} ${40 + floor(i / 4) * 60}) rotate(${b.t * 40 - 20})`}>{b.k === 2 ? <g><circle cx="-12" r="9" fill="#c8a23a" stroke={INK} strokeWidth="3" /><circle r="10" fill="#c8a23a" stroke={INK} strokeWidth="3" /><circle cx="13" r="11" fill="#e2b23a" stroke={INK} strokeWidth="3" /><circle cx="17" cy="-3" r="2.5" fill={INK} /></g> : <path d="M0 22Q-28 4 0-24Q28 4 0 22ZM0 22V-8" fill={b.k ? '#4a6a2a' : '#b8ee5a'} stroke={INK} strokeWidth="3" />}</g>)}
      <Bar v={n / 5} />
    </Board>
  )
}

/** Chèo: đổi tay trái phải liên tục. */
function Row({ done }: G) {
  const [n, setN] = useState(0), [side, setSide] = useState(-1)
  return (
    <Board bg="#2f7a94" down={(p) => { const s = p.x < 160 ? 0 : 1; if (s === side) return; setSide(s); sfx('swish', 0.4); setN(n + 1); if (n + 1 >= 14) done() }}>
      <g transform={`translate(160 ${170 - n * 7})`}><path d="M0-40Q34-5 22 40H-22Q-34-5 0-40Z" fill={WOOD} stroke={INK} strokeWidth="4" />{[0, 1].map((s) => <path key={s} d={`M${s ? 18 : -18} 5l${s ? 55 : -55} ${side === s ? 35 : -20}`} stroke={CREAM} strokeWidth="9" strokeLinecap="round" />)}</g>
      {[0, 1].map((s) => <g key={s} transform={`translate(${s ? 265 : 55} 110)`}><circle r="42" fill={side === s ? '#ffffff30' : GOLD} stroke={INK} strokeWidth="4" /><T x={0} y={7} s={20} c={side === s ? CREAM : INK}>{tr(s ? 'Phải' : 'Trái')}</T></g>)}
      <Bar v={n / 14} />
    </Board>
  )
}

/** Khâu: kéo qua các mũi theo thứ tự. */
function Stitch({ done }: G) {
  const pts = useMemo(() => range(8).map((i) => ({ x: 40 + i * 34, y: (i % 2 ? 150 : 60) + rnd(40) - 20 })), []), [n, setN] = useState(0)
  const go = (p: P) => { if (n < 8 && hypot(p.x - pts[n].x, p.y - pts[n].y) < 24) { sfx('click', 0.5); setN(n + 1); if (n === 7) done() } }
  return (
    <Board down={go} move={go} bg="#6a4a6a">
      <path d={'M' + pts.map((p) => `${p.x} ${p.y}`).join('L')} stroke="#ffffff40" strokeWidth="4" strokeDasharray="6 8" fill="none" />
      {n > 1 && <path d={'M' + pts.slice(0, n).map((p) => `${p.x} ${p.y}`).join('L')} stroke={GOLD} strokeWidth="6" fill="none" />}
      {pts.map((p, i) => <g key={i}><circle cx={p.x} cy={p.y} r="15" fill={i < n ? GREEN : i === n ? GOLD : CREAM} stroke={INK} strokeWidth="4" /><T x={p.x} y={p.y + 5} s={14} c={INK}>{i + 1}</T></g>)}
    </Board>
  )
}

/** Đóng dấu: chạm khi hộp chạy tới đúng khuôn. */
function Stamp({ done }: G) {
  const s = useRef({ x: -40, v: 150, n: 0, hit: 0 }), [, draw] = useState(0)
  useTick((dt) => { const q = s.current; q.hit -= dt; q.x += q.v * dt; if (q.x > 360) q.x = -40; draw((n) => n + 1) })
  const q = s.current
  return (
    <Board down={() => { if (abs(q.x - 160) < 28 && q.hit <= 0) { q.n++; q.hit = 0.4; q.v += 40; q.x = -40; sfx('chips'); if (q.n >= 3) done() } else if (q.hit <= 0) q.hit = 0.3 }}>
      <rect y="150" width="320" height="30" fill="#4a4650" />
      <rect x="122" y="96" width="76" height="62" rx="6" fill="none" stroke={GREEN} strokeWidth="4" strokeDasharray="9 7" />
      <rect x={q.x - 30} y="105" width="60" height="45" rx="5" fill={WOOD} stroke={INK} strokeWidth="4" />
      <g transform={`translate(160 ${q.hit > 0 ? 100 : 45})`}><rect x="-12" y="-35" width="24" height="30" rx="10" fill={RED} stroke={INK} strokeWidth="4" /><rect x="-24" y="-8" width="48" height="14" rx="4" fill={GOLD} stroke={INK} strokeWidth="4" /></g>
      <Bar v={q.n / 3} />
    </Board>
  )
}

/** Đếm: trong đống trứng và đá, đếm số trứng. */
function Count({ done }: G) {
  const make = () => { const n = 6 + rnd(7), cells = mix(range(28)).slice(0, n + 5); return { n, list: cells.map((c, i) => ({ x: 46 + (c % 7) * 38 + rnd(8), y: 26 + floor(c / 7) * 34 + rnd(6), egg: i < n })), pick: mix([n, n + 1, n - 1, n + 2]) } }
  const [q, set] = useState(make)
  return (
    <Board down={(p) => { const i = range(4).find((i) => abs(p.x - (50 + i * 73)) < 33 && abs(p.y - 188) < 26); if (i === undefined) return; if (q.pick[i] === q.n) { sfx('click'); done() } else set(make()) }} bg="#8a6a4a">
      {q.list.map((e, i) => e.egg ? <ellipse key={i} cx={e.x} cy={e.y} rx="11" ry="14" fill={CREAM} stroke={INK} strokeWidth="3" /> : <path key={i} d={`M${e.x - 13} ${e.y + 9}L${e.x - 6} ${e.y - 9}L${e.x + 10} ${e.y - 6}L${e.x + 13} ${e.y + 9}Z`} fill="#8a8f9e" stroke={INK} strokeWidth="3" />)}
      <T x={160} y={158} s={14}>{tr('Có bao nhiêu quả trứng?')}</T>
      {q.pick.map((v, i) => <g key={i} transform={`translate(${50 + i * 73} 188)`}><rect x="-31" y="-23" width="62" height="46" rx="10" fill={GOLD} stroke={INK} strokeWidth="4" /><T x={0} y={9} s={24} c={INK}>{v}</T></g>)}
    </Board>
  )
}

/** Quay: vẽ vòng tròn quanh trục ba vòng. */
function Crank({ done }: G) {
  const s = useRef({ a: 0, total: 0, done: false }), [, draw] = useState(0), q = s.current, ang = (p: P) => atan2(p.y - 105, p.x - 160)
  return (
    <Board down={(p) => { q.a = ang(p) }} move={(p) => { const a = ang(p); let d = a - q.a; if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; q.a = a; if (d > 0 && d < 1.2) q.total += d; if (q.total > PI * 6 && !q.done) { q.done = true; done() } draw((n) => n + 1) }}>
      <circle cx="160" cy="105" r="85" fill="none" stroke={WOOD} strokeWidth="16" />
      <g transform={`rotate(${(q.total * 180) / PI} 160 105)`}><path d="M160 105H245M160 105H75M160 105V190M160 105V20" stroke={WOOD} strokeWidth="9" /><circle cx="245" cy="105" r="21" fill={GOLD} stroke={INK} strokeWidth="4" /></g>
      <circle cx="160" cy="105" r="18" fill={INK} />
      <T x={52} y={25} s={13}>{tr('Quay theo chiều kim đồng hồ')}</T>
      <Bar v={q.total / (PI * 6)} />
    </Board>
  )
}

/** Nhịp: nghe và gõ lại bốn tiếng. */
function Beat({ done }: G) {
  const seq = useMemo(() => range(4).map(() => rnd(4)), []), [lit, setLit] = useState(-1), [n, setN] = useState(0), [turn, setTurn] = useState(false), [again, setAgain] = useState(0)
  useEffect(() => {
    setTurn(false); setN(0)
    const t = seq.flatMap((k, i) => [setTimeout(() => setLit(k), 500 + i * 600), setTimeout(() => setLit(-1), 850 + i * 600)])
    t.push(setTimeout(() => setTurn(true), 500 + 4 * 600))
    return () => t.forEach(clearTimeout)
  }, [again])
  return (
    <Board down={(p) => { if (!turn) return; const k = (p.x > 160 ? 1 : 0) + (p.y > 105 ? 2 : 0); setLit(k); setTimeout(() => setLit(-1), 160); sfx('click'); if (seq[n] !== k) return setAgain(again + 1); setN(n + 1); if (n === 3) done() }}>
      {range(4).map((k) => <rect key={k} x={18 + (k % 2) * 146} y={8 + floor(k / 2) * 96} width="138" height="90" rx="20" fill={COL[k]} opacity={lit === k ? 1 : 0.35} stroke={INK} strokeWidth="5" />)}
      <T x={160} y={214} s={14}>{tr(turn ? 'Tới lượt bạn' : 'Nhìn cho kỹ')}</T>
    </Board>
  )
}

/** Cầu dao: bật hết lên, mỗi cái kéo theo một cái khác. */
function Switches({ done }: G) {
  const link = useMemo(() => { const l = mix(range(6)); return range(6).map((i) => (i % 2 ? [i] : [i, l[i] === i ? (i + 1) % 6 : l[i]])) }, [])
  const flip = (q: boolean[], i: number) => q.map((v, k) => (link[i].includes(k) ? !v : v))
  const [on, set] = useState(() => { let q = range(6).map(() => true); for (const i of mix(range(6)).slice(0, 4)) q = flip(q, i); return q.every(Boolean) ? flip(q, 1) : q })
  return (
    <Board down={(p) => { const i = range(6).find((i) => abs(p.x - (40 + i * 48)) < 23); if (i === undefined) return; const q = flip(on, i); set(q); sfx('click'); if (q.every(Boolean)) done() }}>
      {on.map((v, i) => <g key={i} transform={`translate(${40 + i * 48} 110)`}><circle cy="-78" r="11" fill={v ? GREEN : RED} stroke={INK} strokeWidth="3" /><rect x="-18" y="-55" width="36" height="120" rx="10" fill="#8a8f9e" stroke={INK} strokeWidth="4" /><rect x="-14" y={v ? -50 : 12} width="28" height="48" rx="8" fill={v ? CREAM : '#5a5560'} stroke={INK} strokeWidth="4" /></g>)}
      <T x={160} y={208} s={14}>{tr('Gạt cho đèn nào cũng xanh')}</T>
    </Board>
  )
}

const GAMES: Record<Exclude<Game, 'khieng'>, (p: G) => ReactNode> = { day: Wires, ong: Pipes, loai: Sort, muc: Scoop, do: Tune, nghieng: Balance, quet: Sweep, quat: Fan, so: Order, can: Weigh, khoa: Lock, hai: Pick, cheo: Row, khau: Stitch, dau: Stamp, dem: Count, quay: Crank, nhip: Beat, congtac: Switches }
const HELP: Record<Exclude<Game, 'khieng'>, string> = { day: 'Kéo dây sang ổ cùng màu', ong: 'Chạm để xoay ống cho nước chảy qua', loai: 'Kéo từng món vào đúng rổ', muc: 'Nhúng gáo vào nồi rồi đổ vào tô, ba lần', do: 'Kéo núm cho sóng rõ rồi giữ yên', nghieng: 'Giữ trứng trong vòng giữa', quet: 'Vuốt cho lá bay khỏi sân', quat: 'Vuốt lên xuống, giữ lửa trong vạch xanh', so: 'Chạm lần lượt từ 1 tới 9', can: 'Đổ cho đúng số ký', khoa: 'Vuốt ba ống cho khớp mã phía trên', hai: 'Chỉ hái búp non màu sáng, hái năm búp', cheo: 'Chạm trái phải thay phiên', khau: 'Kéo kim qua các mũi theo số', dau: 'Chạm khi hộp nằm đúng khuôn, ba lần', dem: 'Đếm trứng, đừng đếm đá', quay: 'Vẽ vòng tròn quanh trục ba vòng', nhip: 'Gõ lại đúng thứ tự vừa sáng', congtac: 'Bật hết cầu dao' }

/** Khung một việc: tên, lời dặn, nút bỏ. Xong thì báo một lần. */
export function TaskPanel({ game, title, gyro, done, quit }: { game: Exclude<Game, 'khieng'>; title: string; gyro: boolean; done(): void; quit(): void }) {
  const [ok, setOk] = useState(false), once = useRef(false), start = useRef(performance.now()), View = GAMES[game]
  // Máy chính đòi làm ít nhất một giây
  const finish = () => { if (once.current) return; once.current = true; setOk(true); sfx('ok'); setTimeout(done, max(550, 1150 - (performance.now() - start.current))) }
  return (
    <div className="gk-task">
      <header><b>{tr(title)}</b><span>{tr(HELP[game])}</span><button aria-label={tr('Bỏ dở')} onClick={quit}>×</button></header>
      <div className="gk-play"><View done={finish} gyro={gyro} />{ok && <p className="gk-ok">{tr('Xong!')}</p>}</div>
    </div>
  )
}
