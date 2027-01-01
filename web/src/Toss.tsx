import { useEffect, useRef, useState } from 'react'
import { tr, type GameView } from '@arcade/sdk'
import { buzz } from '@arcade/sdk/controls'
import { sfx } from '@arcade/sdk/audio'
import type { RoomState } from './net'
import { PetPic } from './Look'

/** Cảnh game đang hiện trên trang này, để biết người chơi ngồi chỗ nào. */
export const shown: { v: GameView | null } = { v: null }

/** Trêu nhau ở bàn bài: món nào bay tới ai, trúng thì sao. bad: món chọc phá. */
export const ITEMS: Record<string, { name: string; bad?: boolean; svg: string; hit: [string, number][]; bits: string[] }> = {
  gach: { name: 'Gạch', bad: true, hit: [['brick', 1], ['hurt', 0.7]], bits: ['#c8553a', '#e07a58', '#8a3422'], svg: '<g stroke="#4a1a10" stroke-width="2.5" stroke-linejoin="round"><path fill="#e07a58" d="m6 22 30-10 22 9-30 12z"/><path fill="#c8553a" d="m6 22 22 11v17L6 38z"/><path fill="#a33f28" d="m28 33 30-12v16L28 50z"/></g><g fill="#7d2c1a"><ellipse cx="24" cy="21.500" rx="4" ry="2"/><ellipse cx="33" cy="18.500" rx="4" ry="2"/><ellipse cx="42" cy="23" rx="4" ry="2"/><ellipse cx="33" cy="26" rx="4" ry="2"/></g>' },
  dep: { name: 'Dép', bad: true, hit: [['slash', 0.5], ['hit', 1]], bits: ['#ffffff', '#3a8ad8', '#bfe0ff'], svg: '<g stroke="#12304a" stroke-width="2.5" stroke-linejoin="round"><path fill="#3a8ad8" d="M32 4c10 0 15 9 13 20-1 7-2 9-1 16 1 11-4 20-12 20s-13-9-12-20c1-7 0-9-1-16C17 13 22 4 32 4z"/><path fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" d="M32 15c-1 9-6 13-12 16M32 15c1 9 6 13 12 16"/></g>' },
  cachua: { name: 'Cà chua', bad: true, hit: [['splat', 1]], bits: ['#e0392b', '#ff6a50', '#ffd23f'], svg: '<path fill="#e0392b" stroke="#6a130c" stroke-width="2.5" d="M32 18c16-7 27 3 26 17-1 15-13 23-26 23S7 50 6 35C5 21 16 11 32 18z"/><path fill="#3a9a4a" stroke="#1b4a22" stroke-width="2" stroke-linejoin="round" d="m32 20-12 5 5-9-8-4 11-1 4-7 4 7 11 1-8 4 5 9z"/><path fill="none" stroke="#ff9a85" stroke-width="4" stroke-linecap="round" d="M14 36c0 6 3 10 7 13"/>' },
  hoa: { name: 'Hoa', hit: [['pickup', 0.9], ['heal', 0.5]], bits: ['#ff6a8a', '#ffb0c4', '#ffe08a'], svg: '<path fill="none" stroke="#2f7a3a" stroke-width="5" stroke-linecap="round" d="M32 30c1 12 0 20-3 30"/><path fill="#4aa858" stroke="#1b4a22" stroke-width="2" d="M31 48c6-9 13-9 18-7-3 7-10 11-18 7z"/><g fill="#e8385c" stroke="#7a1230" stroke-width="2"><circle cx="21" cy="17" r="9"/><circle cx="43" cy="17" r="9"/><circle cx="25" cy="30" r="9"/><circle cx="39" cy="30" r="9"/><circle cx="32" cy="10" r="9"/></g><circle cx="32" cy="21" r="8" fill="#ff8aa4" stroke="#7a1230" stroke-width="2"/>' },
  tim: { name: 'Thả tim', hit: [['heart', 1]], bits: ['#ff4b6a', '#ff9ab0', '#ffffff'], svg: '<path fill="#ff4b6a" stroke="#7a1230" stroke-width="2.5" stroke-linejoin="round" d="M32 57C10 42 5 31 7 21 9 9 25 6 32 18 39 6 55 9 57 21c2 10-3 21-25 36z"/><path fill="none" stroke="#ffc4d0" stroke-width="4" stroke-linecap="round" d="M15 24c0-5 3-7 6-8"/>' },
  tra: { name: 'Trà đá', hit: [['glass', 0.7], ['gulp', 0.9]], bits: ['#d9f2ff', '#e8b84a', '#ffffff'], svg: '<path fill="#e8b84a" d="m16 22 4 35h24l4-35z"/><g fill="#fff8" stroke="#fff"><rect x="21" y="25" width="10" height="10" rx="2"/><rect x="33" y="30" width="10" height="10" rx="2"/></g><path fill="none" stroke="#37506a" stroke-width="3" stroke-linejoin="round" d="m13 10 6 48h26l6-48z"/><path stroke="#e0392b" stroke-width="4" stroke-linecap="round" d="m34 24 8-21"/>' },
}
const Pic = ({ k }: { k: string }) => <svg viewBox="0 0 64 64" aria-hidden dangerouslySetInnerHTML={{ __html: ITEMS[k].svg }} />

/** Trên màn hình: món đồ bay vòng cung từ ghế này sang ghế kia. */
export function TossLayer({ st }: { st: RoomState }) {
  const el = useRef<HTMLDivElement>(null), seen = useRef(Math.max(0, ...(st.toss ?? []).map((t) => t.n)))
  useEffect(() => {
    for (const t of st.toss ?? []) {
      if (t.n <= seen.current) continue
      seen.current = t.n
      const box = el.current, it = ITEMS[t.k], a = st.players.findIndex((p) => p.id === t.a), b = st.players.findIndex((p) => p.id === t.b), at = (i: number) => shown.v?.seatAt?.(i)
      const A = at(a), B = at(b); if (!box || !it || !A || !B) continue
      const W = box.clientWidth, H = box.clientHeight, size = Math.min(W, H) * 0.11, fit = (p: [number, number]): [number, number] => [Math.max(size, Math.min(W - size, p[0])), Math.max(size, Math.min(H - size, p[1]))]
      const [ax, ay] = fit(A), [bx, by] = fit(B), high = Math.min(ay, by) - H * 0.16
      const d = document.createElement('div'); d.className = 'toss-x'; d.style.cssText = `width:${size}px;height:${size}px;margin:${-size / 2}px`; d.innerHTML = `<svg viewBox="0 0 64 64">${it.svg}</svg>`; box.append(d)
      sfx('swish', 0.7)
      const N = 14, turn = it.bad ? 720 * Math.sign(bx - ax || 1) : 20
      d.animate(Array.from({ length: N + 1 }, (_, i) => { const q = i / N, y = (1 - q) ** 2 * ay + 2 * q * (1 - q) * (2 * high - (ay + by) / 2) + q * q * by; return { transform: `translate(${ax + (bx - ax) * q}px, ${y}px) rotate(${turn * q}deg) scale(${0.6 + Math.sin(q * Math.PI) * 0.7 + q * 0.3})` } }), { duration: 750, fill: 'forwards' }).onfinish = () => {
        it.hit.forEach(([s, v]) => sfx(s, v)); shown.v?.react?.(b, !it.bad)
        it.bits.concat(it.bits, it.bits, it.bits).forEach((c, i, l) => {
          const s = document.createElement('i'), g = (i / l.length) * 6.283 + Math.random(), r = size * (0.7 + Math.random() * 0.9); s.style.cssText = `background:${c};width:${size * 0.16}px;height:${size * 0.16}px`; box.append(s)
          s.animate([{ transform: `translate(${bx}px, ${by}px) scale(1)` }, { transform: `translate(${bx + Math.cos(g) * r}px, ${by + Math.sin(g) * r + (it.bad ? size * 0.5 : -size * 0.4)}px) scale(0)` }], { duration: 650 + Math.random() * 350, easing: 'ease-out', fill: 'forwards' }).onfinish = () => s.remove()
        })
        const end = `translate(${bx}px, ${by}px) `
        d.animate(it.bad ? [{ transform: end + 'scale(1.2)', opacity: 1 }, { transform: end + 'scale(1.5, .8)', opacity: 1, offset: 0.1 }, { transform: `translate(${bx}px, ${by + size * 1.3}px) rotate(50deg) scale(.9)`, opacity: 0 }] : [{ transform: end + 'scale(.9)', opacity: 1 }, { transform: end + 'scale(1.5)', opacity: 1, offset: 0.2 }, { transform: `translate(${bx}px, ${by - size}px) scale(1.1)`, opacity: 0 }], { duration: it.bad ? 700 : 1300, fill: 'forwards' }).onfinish = () => d.remove()
      }
    }
  }, [st.toss])
  return <div className="toss-l" ref={el} aria-hidden />
}

/** Trên điện thoại: chọn người rồi chọn món. Nhớ người vừa chọn để trêu tiếp cho nhanh. */
export function TossButton({ st, me, send }: { st: RoomState; me: string; send(d: unknown): void }) {
  const [open, setOpen] = useState(false), [to, setTo] = useState(''), foes = st.players.filter((p) => p.id !== me), aim = foes.some((p) => p.id === to) ? to : foes[0]?.id
  if (!foes.length || !st.players.some((p) => p.id === me)) return null
  return <>
    <button className="toss-btn" aria-label={tr('Trêu bạn cùng bàn')} aria-expanded={open} onClick={() => { buzz(10); setOpen(!open) }}><Pic k="hoa" /></button>
    {open && <div className="toss-veil" onClick={() => setOpen(false)}><div className="toss-pop" role="dialog" aria-label={tr('Trêu bạn cùng bàn')} onClick={(e) => e.stopPropagation()}>
      <div className="toss-who">{foes.map((p) => <button key={p.id} aria-pressed={p.id === aim} style={{ ['--c' as any]: p.color }} onClick={() => setTo(p.id)}>{st.looks[p.id] ? <PetPic look={st.looks[p.id]} /> : <PetPic look={{ p: p.slot, c: 0 }} />}<b>{p.name}</b></button>)}</div>
      <div className="toss-what">{Object.entries(ITEMS).map(([k, x]) => <button key={k} onClick={() => { buzz(20); send({ k: 'toss', to: aim, v: k }); setOpen(false) }}><Pic k={k} /><span>{tr(x.name)}</span></button>)}</div>
    </div></div>}
  </>
}
