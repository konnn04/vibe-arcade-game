import { useState } from 'react'
import { tr } from '@arcade/sdk'
import { LangButton, useLang } from '@arcade/sdk/controls'
import { createRoot } from 'react-dom/client'
// Đậm nhất chỉ dùng 700: bản 800 làm dấu huyền, dấu hỏi dính vào mũ ê ô â ở chữ nhỏ
import '@fontsource/baloo-2/vietnamese-600.css'
import '@fontsource/baloo-2/latin-600.css'
import '@fontsource/baloo-2/vietnamese-700.css'
import '@fontsource/baloo-2/latin-700.css'
import './styles.css'
import './en'
import { isPhone, PlayerApp } from './PlayerApp'
import { ScreenApp } from './ScreenApp'
import { UpdateNote } from './UpdateNote'

type Role = 'screen' | 'player' | null
const q = new URLSearchParams(location.search)

function App() {
  useLang() // đổi ngôn ngữ thì vẽ lại cả cây
  // Quét QR có sẵn mã phòng thì vào thẳng tay cầm.
  const [role, setRole] = useState<Role>(q.has('room') || q.has('pad') ? 'player' : (sessionStorage.getItem('role') as Role))
  const go = (r: Role) => {
    if (r) sessionStorage.setItem('role', r); else { sessionStorage.removeItem('role'); history.replaceState(null, '', location.pathname) }
    setRole(r)
  }
  if (role === 'screen') return <ScreenApp back={() => go(null)} />
  if (role === 'player') return <PlayerApp back={() => go(null)} />
  const phone = isPhone()
  return (
    <main className="landing">
      <h1>Arcade LAN</h1>
      <p className="lead">{tr('Thiết bị này là gì?')}</p>
      <div className={`roles ${phone ? 'phone-first' : ''}`}>
        <button className="role role-screen" onClick={() => go('screen')}>
          <svg viewBox="0 0 120 90" aria-hidden><rect x="6" y="6" width="108" height="66" rx="9" /><path className="line" d="M40 84h40M20 52l22-18 16 12 24-22 18 14" /></svg>
          <b>{tr('Màn hình')}</b><span>{tr('TV hoặc laptop, nơi hiện game')}</span>
        </button>
        <button className="role role-pad" onClick={() => go('player')}>
          <svg viewBox="0 0 120 90" aria-hidden><rect x="6" y="18" width="108" height="54" rx="12" /><circle cx="34" cy="45" r="13" /><circle cx="84" cy="52" r="7" /><circle cx="98" cy="38" r="7" /></svg>
          <b>{tr('Tay cầm')}</b><span>{tr('Điện thoại, dùng để chơi')}</span>
        </button>
      </div>
      <small className="ver">{tr('Phiên bản {0}', __VERSION__)}</small>
      <UpdateNote />
      <LangButton />
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
