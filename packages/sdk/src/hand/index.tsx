import { useEffect, useRef, useState, type ReactNode } from 'react'
import { tr } from '../index'
import { toScreen, zone, type Mark } from './pose'
import { Tracker } from './track'
import './hand.css'
export * from './pose'

export interface HandFrame { img: Mark[]; world: Mark[]; /** Điểm thứ i trên màn hình, -1..1. */ at(i: number): [number, number]; /** Giây. */ t: number }
type Step = 'ask' | 'load' | 'on' | 'https' | 'denied' | 'none' | 'fail'
const WHY: Partial<Record<Step, string>> = { https: 'Cam chỉ mở được qua kết nối bảo mật.', denied: 'Trình duyệt chưa cho dùng cam. Mở quyền máy ảnh cho trang này rồi thử lại.', none: 'Không tìm thấy cam trước trên máy này.', fail: 'Không khởi động được phần nhận diện tay.' }
const BONES = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17]]

/** Cam trước có hình xem thử, khung ứng với màn hình TV và bộ xương bàn tay. Hình không rời khỏi máy. */
export function HandCam({ color, secure, onHand, onStep, back, children, mark = 8 }: { color: string; /** Đường vào lại bằng https. */ secure?: string; onHand(f: HandFrame | null, t: number): void; onStep?(ready: boolean): void; /** Đổi về chơi bằng tay. */ back(): void; children?: ReactNode; /** Điểm được khoanh to. */ mark?: number }) {
  const [step, setStep] = useState<Step>('ask'), [pct, setPct] = useState(0), [seen, setSeen] = useState(false), [size, setSize] = useState<[number, number]>([4, 3]), [go, setGo] = useState(0)
  const video = useRef<HTMLVideoElement>(null), cv = useRef<HTMLCanvasElement>(null), cb = useRef({ onHand, onStep, color, mark }); cb.current = { onHand, onStep, color, mark }
  useEffect(() => {
    let dead = false, stream: MediaStream | null = null, raf = 0, has = false, runs = 0; const v = video.current!, tk = new Tracker()
    const draw = (m: Mark[] | null) => {
      const c = cv.current; if (!c) return; const W = v.videoWidth, H = v.videoHeight, g = c.getContext('2d')!; if (c.width !== W || c.height !== H) { c.width = W; c.height = H } g.clearRect(0, 0, W, H)
      const z = zone(W, H), u = Math.min(W, H) / 100; g.strokeStyle = 'rgba(255,244,220,.9)'; g.lineWidth = u * 0.8; g.setLineDash([u * 4, u * 3]); g.strokeRect((1 - z.x - z.w / 2) * W, (z.y - z.h / 2) * H, z.w * W, z.h * H); g.setLineDash([]); if (!m) return
      g.lineJoin = g.lineCap = 'round'; for (const [w, s] of [[2.6, '#1b1530'], [1.3, '#fff4dc']] as const) { g.lineWidth = u * w; g.strokeStyle = s; for (const b of BONES) { g.beginPath(); b.forEach((i, k) => (k ? g.lineTo(m[i].x * W, m[i].y * H) : g.moveTo(m[i].x * W, m[i].y * H))); g.stroke() } }
      const p = m[cb.current.mark]; g.beginPath(); g.arc(p.x * W, p.y * H, u * 4.5, 0, 7); g.fillStyle = cb.current.color; g.fill(); g.lineWidth = u * 1.2; g.strokeStyle = '#1b1530'; g.stroke()
    }
    let old = -1
    const loop = () => {
      if (dead) return; raf = requestAnimationFrame(loop); if (v.readyState < 2 || v.currentTime === old) return; old = v.currentTime
      let r; try { r = tk.run(v) } catch { setStep('fail'); cancelAnimationFrame(raf); dead = true; cb.current.onStep?.(false); return } if (!r) return
      // Vài khung đầu rất chậm vì máy còn nạp, chạy êm rồi mới báo sẵn sàng
      if (runs < 6 && ++runs === 6) { setStep('on'); cb.current.onStep?.(true) }
      ;(window as any).__cam?.(r, tk.ms) // để bài thử đo
      const t = performance.now() / 1000, m = r.landmarks[0], W = v.videoWidth, H = v.videoHeight; draw(m ?? null); if (!!m !== has) { has = !!m; setSeen(has) }
      cb.current.onHand(m ? { img: m, world: r.worldLandmarks[0], at: (i) => toScreen(m[i], W, H), t } : null, t)
    }
    const boot = async () => {
      if (!window.isSecureContext) return setStep('https'); if (!navigator.mediaDevices?.getUserMedia) return setStep('none'); setStep('ask')
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60, min: 15 } } }) } catch (e) {
        const n = (e as Error).name; if (n === 'OverconstrainedError') { try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user' } }) } catch { /* báo bên dưới */ } } if (!stream) { if (!dead) setStep(n === 'NotAllowedError' || n === 'SecurityError' ? 'denied' : 'none'); return } }
      if (dead) { stream.getTracks().forEach((t) => t.stop()); return }
      v.srcObject = stream; await v.play().catch(() => {}); setStep('load')
      try { await tk.open((p) => { if (!dead) setPct(Math.round(p * 100)) }) } catch (e) { console.warn(e); if (!dead) setStep('fail'); return }
      if (dead) return; raf = requestAnimationFrame(loop)
    }
    const fit = () => { if (v.videoWidth) setSize([v.videoWidth, v.videoHeight]) }; v.addEventListener('resize', fit); v.addEventListener('loadedmetadata', fit)
    // Tắt màn hình rồi mở lại thì nhiều máy dừng hình
    const wake = () => { if (!document.hidden) void v.play().catch(() => {}) }; document.addEventListener('visibilitychange', wake)
    void boot()
    return () => { dead = true; cancelAnimationFrame(raf); tk.close(); stream?.getTracks().forEach((t) => t.stop()); v.srcObject = null; v.removeEventListener('resize', fit); v.removeEventListener('loadedmetadata', fit); document.removeEventListener('visibilitychange', wake) }
  }, [go])
  const bad = WHY[step]
  return (
    <div className="hc" style={{ ['--ar' as any]: size[0] / size[1] }}>
      <div className="hc-in"><video ref={video} playsInline muted autoPlay /><canvas ref={cv} /></div>
      {children}
      {step === 'on' && !seen && <p className="hc-tip">{tr('Giơ một bàn tay vào khung')}</p>}
      {step !== 'on' && <div className="hc-msg" role="status">{bad ? <><p>{tr(bad)}</p>{step === 'https' ? secure && <><small>{tr('Trình duyệt sẽ báo kết nối không riêng tư, vì chứng chỉ do chính máy chủ trong nhà bạn tạo ra. Chọn “Nâng cao”, rồi “Tiếp tục truy cập”.')}</small><a className="button big" href={secure}>{tr('Mở kết nối bảo mật')}</a></> : <button className="big" onClick={() => setGo(go + 1)}>{tr('Thử lại')}</button>}</> : <><span className="spin" /><p>{step === 'ask' ? tr('Bấm Cho phép để bật cam trước') : tr('Đang nạp bộ nhận diện tay… {0}%', pct)}</p><small>{tr('Hình chỉ xử lý ngay trên máy này, không gửi đi đâu.')}</small></>}<button onClick={back}>{tr('Chơi bằng vuốt')}</button></div>}
    </div>
  )
}
