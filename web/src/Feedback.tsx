import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { tr } from '@arcade/sdk'
import type { Info, Net, RoomState } from './net'
import { thisDevice } from './device'
import './feedback.css'

export const HostInfo = createContext<Info | null>(null)

export function Version() {
  const info = useContext(HostInfo)
  return info?.version ? <small className="build-version">v{info.version.replace(/^v/, '')}</small> : null
}

const WHY: Record<string, string> = {
  net: 'Máy chủ không ra được internet nên chưa gửi được.',
  limit: 'Discord đang nhận quá nhiều tin, đợi một phút rồi thử lại.',
  hook: 'Discord từ chối link nhận đánh giá. Link có thể đã bị xoá hoặc đổi.',
  round: 'Ván này đã gửi rồi, hoặc bạn không còn trong ván.',
  lan: 'Mất kết nối tới máy chủ.',
}
export function Feedback({ net, st }: { net: Net; st: RoomState }) {
  const info = useContext(HostInfo)
  const remaining = useRef(300000)
  const [due, setDue] = useState(false)
  const [opened, setOpened] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [stars, setStars] = useState(0)
  const [bug, setBug] = useState(false)
  const [note, setNote] = useState('')
  const [status, setStatus] = useState<'idle' | 'busy' | 'error' | 'sent'>('idle')
  const [why, setWhy] = useState('')
  useEffect(() => {
    if (st.phase !== 'playing' || due) return
    const start = performance.now(), timer = setTimeout(() => setDue(true), remaining.current)
    return () => { clearTimeout(timer); remaining.current -= performance.now() - start }
  }, [st.phase, due])
  const submit = async () => {
    if (!stars || status === 'busy') return
    setStatus('busy'); setWhy('lan')
    try {
      if (info?.feedback) {
        const r = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ room: net.snap.room, token: net.token, game: st.game, round: st.round, stars, bug, note, ...thisDevice() }) })
        if (!r.ok) throw Error((await r.text().catch(() => '')).trim())
      } else localStorage.setItem('rating-' + st.game, String(stars))
      setStatus('sent')
    } catch (e) { const m = (e as Error).message; setWhy(m in WHY ? m : e instanceof TypeError ? 'lan' : ''); setStatus('error') }
  }
  if (dismissed || !info) return null
  const result = st.phase === 'results'
  if (!opened && !result) return due && st.phase === 'playing'
    ? <button className="rate-invite" onClick={() => setOpened(true)}>★ {tr('Góp ý')}</button> : null
  return <aside className="rate-wrap">
    <section className="rate-card" role="dialog" aria-label={tr('Đánh giá ván chơi')}>
      <header><b>{tr(status === 'sent' ? 'Cảm ơn bạn!' : 'Đánh giá ván chơi')}</b>
        <button onClick={() => setDismissed(true)} aria-label={tr('Đóng')}>×</button>
      </header>
      {status !== 'sent' && <>
        <div className="rate-stars">{[1, 2, 3, 4, 5].map(n => <button key={n} aria-label={tr('{0} sao', n)} aria-pressed={stars === n} className={stars >= n ? 'lit' : ''} onClick={() => setStars(n)}>★</button>)}</div>
        {info.feedback && stars > 0 && <>
          <div className="rate-type">
            <button aria-pressed={!bug} onClick={() => setBug(false)}>{tr('Trải nghiệm')}</button>
            <button aria-pressed={bug} onClick={() => setBug(true)}>{tr('Báo lỗi')}</button>
          </div>
          <textarea maxLength={700} rows={2} value={note} onChange={e => setNote(e.target.value)} placeholder={tr(bug ? 'Bạn gặp lỗi gì?' : 'Bạn muốn cải thiện điều gì?')} />
          <small>{tr('Gửi lên Discord của tác giả: số sao, nội dung, tên trong game, trình duyệt, loại máy và cỡ màn hình. Đừng ghi thông tin riêng tư.')}</small>
        </>}
        {!info.feedback && <small>{tr('Số sao chỉ lưu trên máy này.')}</small>}
        {status === 'error' && <small role="alert">{tr(WHY[why] ?? 'Chưa lưu được, hãy thử lại.')}</small>}
      </>}
      <footer>
        {info.donate && <a href={info.donate} target="_blank" rel="noopener noreferrer">{tr('Ủng hộ tác giả')}</a>}
        {status === 'sent' ? <button onClick={() => setDismissed(true)}>{tr('Đóng')}</button> :
          <button disabled={status === 'busy'} onClick={stars ? submit : () => setDismissed(true)}>
            {status === 'busy' ? '…' : tr(!stars ? 'Để sau' : info.feedback ? 'Gửi đánh giá' : 'Lưu đánh giá')}
          </button>}
      </footer>
    </section>
  </aside>
}
