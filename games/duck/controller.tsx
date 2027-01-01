import { useEffect, useRef, useState } from 'react'
import { clamp, tr, wrapAngle, type ControllerProps } from '@arcade/sdk'
import { buzz, useInput } from '@arcade/sdk/controls'
import { sfx } from '@arcade/sdk/audio'
import { HandCam, pose, Smooth, thumb, Trigger, type HandFrame, type Pose } from '@arcade/sdk/hand'
import './controller.css'
import { comboMul } from './sim'
import { GUNS, POWER, type Power } from './data'

interface Hud { phase: string; pts: number; combo: number; ammo: number; gun: number; rel: boolean; pow: Power; team: number; rank: number; n: number }
const rad = Math.PI / 180, SPAN = [0.42, 0.33, 0.25, 0.19], q3 = (v: number) => Math.round(v * 1000) / 1000, SND = ['pistol', 'shotgun', 'sniper']
const get = (k: string, d: number) => { try { const v = localStorage.getItem('duck-' + k); return v === null ? d : Number(v) } catch { return d } }, put = (k: string, v: number) => { try { localStorage.setItem('duck-' + k, String(v)) } catch { /* máy chặn lưu */ } }
/** Hướng đầu máy đang chỉ: yaw sang phải là dương, pitch lên là dương. Không phụ thuộc máy bị vặn quanh trục. */
const nose = (a: number, b: number) => { const ca = Math.cos(a * rad), sa = Math.sin(a * rad), cb = Math.cos(b * rad), sb = Math.sin(b * rad); return { yaw: Math.atan2(-sa * cb, ca * cb), pitch: Math.asin(clamp(sb, -1, 1)) } }
const GunPic = ({ g }: { g: number }) => <svg viewBox="0 0 64 40" aria-hidden><g stroke="#1b1530" strokeWidth="3" strokeLinejoin="round">{g === 0 ? <><path d="M14 18h36v-8H18z" fill="#ff7a3a" /><path d="M16 18h14l-4 17H14z" fill="#8a4a26" /><rect x="48" y="9" width="8" height="10" rx="3" fill="#e8c88a" /></> : g === 1 ? <><path d="M4 26 18 14h40v5H22l-8 14z" fill="#8a4a26" /><path d="M22 9h38v5H22zM22 14h38v5H22z" fill="#9aa4b8" /></> : <><path d="M3 30 16 18h30v6H22l-10 12z" fill="#2f6a4a" /><path d="M44 18h18v4H44z" fill="#4a5068" /><rect x="20" y="8" width="20" height="7" rx="3" fill="#4ad0ff" /></>}</g></svg>

export default function DuckPad({ send, hud: h, me, caps, options, secure }: ControllerProps<Hud>) {
  const inp = useInput({ x: 0, y: 0, n: 0, sx: 0, sy: 0, r: 0, g: 0, h: false, w: options.ctl === 'cam' ? 1 : 0 }, send), [cam, setCam] = useState(options.ctl === 'cam'), [gyro, setGyro] = useState(options.ctl !== 'cam' && caps.gyro && get('touch', 0) < 1), [sp, setSp] = useState(() => clamp(get('sp', 1), 0, 3)), [gun, setGun] = useState(0), [set, setSet] = useState(false)
  const ref = useRef({ yaw: 0, pitch: 0, has: false }), span = useRef(sp), past = useRef<{ t: number; x: number; y: number }[]>([]), up = useRef(false), drag = useRef<{ id: number; x: number; y: number } | null>(null), kick = useRef<HTMLDivElement>(null), raw = useRef({ yaw: 0, pitch: 0 }); span.current = sp
  const cur = useRef(h); cur.current = h
  const reload = () => { inp.set({ r: inp.cur.r + 1 }, true); buzz(20) }
  useEffect(() => {
    if (!gyro) return
    const f = (e: DeviceOrientationEvent) => {
      if (e.alpha === null || e.beta === null) return
      const a = nose(e.alpha, e.beta), R = ref.current, W = SPAN[span.current], H = W * 0.6; raw.current = a
      if (!R.has) { R.yaw = a.yaw; R.pitch = a.pitch; R.has = true }
      // Chĩa hẳn lên trời là nạp đạn, hạ xuống mới nạp lại được
      const sky = a.pitch - R.pitch > 0.75 || a.pitch > 1.35; if (sky && !up.current && (cur.current?.ammo ?? 0) < GUNS[cur.current?.gun ?? 0].ammo) reload(); up.current = sky; if (sky) return
      // Quá mép thì kéo gốc theo, nhờ vậy lệch dần tự hết
      let dx = wrapAngle(a.yaw - R.yaw), dy = a.pitch - R.pitch; if (Math.abs(dx) > W * 1.06) { R.yaw = wrapAngle(a.yaw - Math.sign(dx) * W * 1.06); dx = Math.sign(dx) * W * 1.06 } if (dy < -H * 1.06) { R.pitch = a.pitch + H * 1.06; dy = -H * 1.06 }
      const tx = clamp(dx / W, -1.05, 1.05), ty = clamp(dy / H, -1.05, 1.05), c = inp.cur, d = Math.hypot(tx - c.x, ty - c.y), k = clamp(0.25 + d * 9, 0.25, 1) // đứng yên thì lọc rung, vẩy nhanh thì bám sát
      const x = c.x + (tx - c.x) * k, y = c.y + (ty - c.y) * k; inp.set({ x: q3(x), y: q3(y) }); past.current.push({ t: performance.now(), x, y }); if (past.current.length > 16) past.current.shift()
    }
    window.addEventListener('deviceorientation', f); return () => window.removeEventListener('deviceorientation', f)
  }, [gyro])
  const centre = () => { ref.current = { ...raw.current, has: true }; inp.set({ x: 0, y: 0 }, true); buzz(30) }
  const shoot = (back = 60) => {
    // Bấm cò làm máy giật xuống: lấy chỗ ngắm từ 60 ms trước
    const now = performance.now(), b = gyro || cam ? [...past.current].reverse().find((p) => now - p.t > back) : null; inp.set({ n: inp.cur.n + 1, sx: q3(b?.x ?? inp.cur.x), sy: q3(b?.y ?? inp.cur.y), h: true }, true)
    if (h?.phase === 'play' && !h.rel && (h.ammo > 0 || h.pow === 'rapid')) { sfx(SND[h.gun], 0.8); buzz([45, 90, 70][h.gun]); kick.current?.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(16px) scale(.96)' }, { transform: 'none' }], 160) } else { sfx('empty', 0.6); buzz(8) }
  }
  // Chơi bằng cam: tay hình khẩu súng để ngắm, gập ngón cái là bắn, xoè cả bàn là nạp đạn
  const air = useRef({ x: new Smooth(1.3, 1.1), y: new Smooth(1.3, 1.1), tr: new Trigger(), t: 0, open: 0, pose: '' as Pose | '', gone: 0 }), [sign, setSign] = useState<Pose | ''>('')
  const hand = (f: HandFrame | null, t: number) => {
    const A = air.current; if (!f) { if (!A.gone) A.gone = t; if (t - A.gone > 0.3) { A.tr.reset(); A.open = 0; if (A.pose) setSign((A.pose = '')); if (inp.cur.h) inp.set({ h: false }, true) } return }
    A.gone = 0; const dt = clamp(t - A.t, 0.004, 1), [ax, ay] = f.at(5), [bx, by] = f.at(8), p = pose(f.world); A.t = t
    const x = clamp(A.x.step(ax * 0.5 + bx * 0.5, dt), -1.05, 1.05), y = clamp(A.y.step(ay * 0.5 + by * 0.5, dt), -1.05, 1.05); past.current.push({ t: performance.now(), x, y }); if (past.current.length > 24) past.current.shift(); inp.set({ x: q3(x), y: q3(y) }); if (p !== A.pose) setSign((A.pose = p))
    if (p === 'open') { A.tr.reset(); if (A.open >= 0 && (A.open += dt) > 0.18) { A.open = -1; if ((cur.current?.ammo ?? 0) < GUNS[cur.current?.gun ?? 0].ammo) reload() } } else A.open = 0
    if (p === 'gun') { if (A.tr.step(thumb(f.world), dt)) shoot(110); else if (inp.cur.h && !A.tr.down) inp.set({ h: false }, true) } else if (inp.cur.h) inp.set({ h: false }, true)
  }
  const G = GUNS[h?.gun ?? gun], c = h?.team === 0 ? '#ff4b3e' : h?.team === 1 ? '#2f8bff' : me.color, mul = comboMul(h?.combo ?? 0)
  return (
    <div className="pad dk" style={{ ['--c' as any]: c }}>
      <header><b>{h?.pts ?? 0}</b><span>{h && h.n > 1 ? tr('Hạng {0}/{1}', h.rank, h.n) : ''}</span>{mul > 1 && <em key={mul}>×{mul}</em>}</header>
      {cam ? <div className="dk-aim dk-cam"><HandCam color={c} secure={secure} onHand={hand} onStep={(ok) => ok && inp.set({ w: 0 }, true)} back={() => { inp.set({ w: 0 }, true); setCam(false); setGyro(caps.gyro) }}>
        <p className={`dk-sign ${sign}`}>{h?.rel ? tr('Đang nạp…') : h && h.ammo < 1 && !h.pow ? tr('Hết đạn, xoè bàn tay để nạp') : tr(sign === 'gun' ? 'Gập ngón cái để bắn' : sign === 'open' ? 'Nạp đạn' : 'Giơ ngón trỏ và ngón cái như khẩu súng')}</p>
        <div className={h?.rel ? 'dk-shells rel' : 'dk-shells'}>{h?.pow === 'rapid' ? <b>∞</b> : Array.from({ length: G.ammo }, (_, i) => <i key={i} className={i < (h?.ammo ?? G.ammo) ? 'on' : ''} />)}</div></HandCam></div>
      : <div className={gyro ? 'dk-aim' : 'dk-aim dk-drag'} role="application" aria-label={tr(gyro ? 'Ngắm bằng máy' : 'Vuốt ở đây để ngắm')} onPointerDown={(e) => { if (gyro || drag.current) return; try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* con trỏ đã mất */ } drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY } }}
        onPointerMove={(e) => { const d = drag.current; if (!d || d.id !== e.pointerId) return; const k = [2.6, 3.4, 4.4, 5.6][sp] / Math.min(innerWidth, innerHeight); inp.set({ x: q3(clamp(inp.cur.x + (e.clientX - d.x) * k * 0.72, -1.05, 1.05)), y: q3(clamp(inp.cur.y - (e.clientY - d.y) * k * 1.1, -1.05, 1.05)) }); d.x = e.clientX; d.y = e.clientY }} onPointerUp={(e) => { if (drag.current?.id === e.pointerId) drag.current = null }} onPointerCancel={() => { drag.current = null }}>
        <div className="dk-gun" ref={kick}><GunPic g={h?.gun ?? gun} /></div>
        <div className={h?.rel ? 'dk-shells rel' : 'dk-shells'}>{h?.pow === 'rapid' ? <b>∞</b> : Array.from({ length: G.ammo }, (_, i) => <i key={i} className={i < (h?.ammo ?? G.ammo) ? 'on' : ''} />)}</div>
        <p>{h?.pow ? tr(POWER[h.pow].name) : h?.rel ? tr('Đang nạp…') : h && h.ammo < 1 ? tr(gyro ? 'Hết đạn, chĩa lên trời' : 'Nạp đạn') : tr(gyro ? 'Chĩa đầu máy vào giữa TV rồi bấm Về giữa' : 'Vuốt ở đây để ngắm')}</p>
      </div>}
      <div className="dk-guns">{GUNS.map((g, i) => <button key={i} aria-pressed={(h?.gun ?? gun) === i} aria-label={tr(g.name)} onClick={() => { setGun(i); inp.set({ g: i }, true); buzz(12) }}><GunPic g={i} /><b>{tr(g.name)}</b></button>)}</div>
      {!cam && <div className="dk-act">
        <button className={h && h.ammo < 1 && !h.rel && !h.pow ? 'dk-rel hot' : 'dk-rel'} onPointerDown={reload}><svg viewBox="0 0 24 24" aria-hidden><path d="M20 12a8 8 0 1 1-2.5-5.800M20 2v5h-5" /></svg>{tr('Nạp đạn')}</button>
        <button className="dk-fire" aria-label={tr('Bắn')} onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* con trỏ đã mất */ } shoot() }} onPointerUp={() => inp.set({ h: false }, true)} onPointerCancel={() => inp.set({ h: false }, true)}><b>{tr('Bắn')}</b></button>
        {gyro ? <button className={h?.phase === 'ready' ? 'dk-mid hot' : 'dk-mid'} onPointerDown={centre}><svg viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="6" /><path d="M12 1v6M12 17v6M1 12h6M17 12h6" /></svg>{tr('Về giữa')}</button> : <button className="dk-mid" onPointerDown={() => inp.set({ x: 0, y: 0 }, true)}><svg viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="6" /><path d="M12 1v6M12 17v6M1 12h6M17 12h6" /></svg>{tr('Về giữa')}</button>}
      </div>}
      {!cam && <button className="dk-set" aria-expanded={set} onClick={() => setSet(!set)}>{tr('Nhạy')} {sp + 1}</button>}
      {set && <div className="dk-pop"><div>{[0, 1, 2, 3].map((v) => <button key={v} aria-pressed={v === sp} onClick={() => { setSp(v); put('sp', v) }}>{v + 1}</button>)}</div>{caps.gyro && <button onClick={() => { put('touch', gyro ? 1 : 0); setGyro(!gyro); setSet(false) }}>{tr(gyro ? 'Ngắm bằng vuốt' : 'Ngắm bằng máy')}</button>}</div>}
    </div>
  )
}
