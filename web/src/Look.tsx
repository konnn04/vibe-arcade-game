import { tr } from '@arcade/sdk'
import sheet from './assets/pets.webp?url'
import { Ico } from './Ico'
import { COLORS, PETS, type Look } from './colors'
import type { Member } from './net'

/** Ảnh con thú theo màu, cắt từ tấm chụp sẵn. */
export const PetPic = ({ look, className = '' }: { look: Look; className?: string }) => <i className={`petpic ${className}`} style={{ backgroundImage: `url(${sheet})`, backgroundPosition: `${(look.c / 7) * 100}% ${(look.p / (PETS.length - 1)) * 100}%` }} />

export function LookPicker({ looks, id, members, pick, done }: { looks: Record<string, Look>; id: string; members: Member[]; pick(v: Partial<Look>): void; done(): void }) {
  const me = looks[id] ?? { p: 0, c: 0 }, who = (k: 'p' | 'c', v: number) => { const o = Object.entries(looks).find(([i, l]) => i !== id && l[k] === v); return o ? members.find((m) => m.id === o[0])?.name || tr('Người khác') : '' }
  return (
    <div className="veil solid lookpick" style={{ ['--me' as any]: COLORS[me.c] }}>
      <div className="lp-me"><PetPic look={me} /><h1>{tr(PETS[me.p])}</h1></div>
      <div className="lp-pets">{PETS.map((n, p) => { const o = who('p', p); return <button key={n} aria-pressed={p === me.p} disabled={!!o} onClick={() => pick({ p })}><PetPic look={{ p, c: me.c }} /><b>{o || tr(n)}</b></button> })}</div>
      <div className="lp-cols">{COLORS.map((c, i) => <button key={c} aria-label={tr('Màu {0}', i + 1)} aria-pressed={i === me.c} disabled={!!who('c', i)} style={{ background: c }} onClick={() => pick({ c: i })} />)}</div>
      <button className="big" onClick={done}><Ico n="ok" />{tr('Xong')}</button>
    </div>
  )
}
