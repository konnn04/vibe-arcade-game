import { useEffect } from 'react'
import { tr } from '@arcade/sdk'
import { Rays } from './Arcade'
import { PETS } from './colors'
import { PetPic } from './Look'
import type { Branding } from './net'
import './intro.css'

export function Intro({ brand, done }: { brand: Branding; done(): void }) {
  const p = Math.max(0, PETS.indexOf(brand.mascot))
  useEffect(() => {
    const timer = setTimeout(done, brand.introMs)
    const skip = (e: KeyboardEvent) => {
      if (['Escape', 'Enter', ' '].includes(e.key)) {
        e.preventDefault()
        done()
      }
    }
    window.addEventListener('keydown', skip)
    return () => { clearTimeout(timer); window.removeEventListener('keydown', skip) }
  }, [brand.introMs, done])

  return (
    <main className="intro">
      <Rays />
      <div className="intro-stage" aria-hidden>
        <PetPic look={{ p, c: 2 }} />
        <svg viewBox="0 0 320 224" fill="none" stroke="var(--ink)" strokeWidth="5" strokeLinejoin="round">
          <g className="intro-sparks" fill="var(--gold)" stroke="none">
            <path d="M58 35Q59 53 76 55Q59 57 58 75Q56 57 39 55Q56 53 58 35M258 6Q260 21 274 23Q260 25 258 40Q256 25 242 23Q256 21 258 6"/>
            <path fill="var(--teal)" d="M24 107l7 -12 12 7-7 12zM269 89l6-16 16 6-6 16z"/>
            <circle cx="87" cy="13" r="5" fill="var(--red)"/><circle cx="286" cy="117" r="6" fill="var(--cream)"/>
          </g>
          <path fill="#d07a28" d="M44 178h232v18q0 10-12 10H56q-12 0-12-10z"/>
          <path fill="var(--gold)" d="M44 179l16-31q3-6 11-6h178q8 0 11 6l16 31q1 7-9 7H53q-10 0-9-7z"/>
          <path stroke="#ffe397" strokeLinecap="round" d="M58 176l11-23h181"/>
          <ellipse cx="101" cy="166" rx="23" ry="7" fill="#504069"/>
          <g className="intro-stick">
            <path d="M101 164v-42" strokeWidth="12"/><path d="M101 162v-40" stroke="#e5def7" strokeWidth="4"/>
            <circle cx="101" cy="117" r="20" fill="var(--red)"/>
            <ellipse cx="95" cy="110" rx="7" ry="5" fill="#ffb69b" stroke="none"/>
          </g>
          <ellipse cx="195" cy="166" rx="16" ry="9" fill="var(--teal)"/>
          <ellipse cx="232" cy="157" rx="16" ry="9" fill="var(--red)"/>
        </svg>
      </div>
      <div className="intro-copy">
        <h1 className="app-name">{brand.name}</h1>
        <strong>{tr('Chào bạn, mình là {0}!', tr(PETS[p]))}</strong>
        <p>{brand.introText || tr('Mở phòng trên TV hoặc laptop. Quét mã bằng điện thoại để chơi.')}</p>
        {brand.showAuthor && brand.author && <small>{tr('Tác giả {0}', brand.author)}</small>}
      </div>
      <button className="intro-skip" onClick={done}>{tr('Bỏ qua giới thiệu')}</button>
    </main>
  )
}
