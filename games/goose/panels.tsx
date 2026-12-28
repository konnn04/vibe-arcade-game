/** Các tấm thẻ trên tay cầm: vai, màn gục, kết quả tài riêng, bản đồ lớn, mẹo lần đầu. */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { tr } from '@arcade/sdk'
import { sfx } from '@arcade/sdk/audio'
import { birdSvg, feathers, icon, SLIPPER } from './art'
import { roomName, type Goal } from './guide'
import { BADGES, HAT_LV, HATS, ROLES, TEAM_NAME, type Mode } from './kit'
import { MAPS } from './maps'
import { MapView } from './minimap'
import type { Cut } from './sim'
import { cutTitle, goalOf, SAB } from './words'

export interface Man { name: string; color: string; hat: number; out: number }
export type Cmd = (a: string, v?: number, w?: number, r?: number) => void
export const Bird = ({ m, dead, mute, ghost }: { m: { color: string; hat: number }; dead?: boolean; mute?: boolean; ghost?: boolean }) => <span className="gk-bird" dangerouslySetInnerHTML={{ __html: birdSvg(m.color, m.hat, { dead, mute, ghost }) }} />
export const Ic = ({ n }: { n: string }) => <span className="gk-ic" dangerouslySetInnerHTML={{ __html: icon(n) }} />

/** Vai của mình: phe nào, thắng ra sao, có tài gì. */
export function RoleCard({ role, mode, m, team, ghost }: { role: number; mode: Mode; m: { color: string; hat: number }; team: string; ghost?: boolean }) {
  const r = ROLES[role], plain = mode === 'lay' && r.id === 'vit'
  return (
    <article className={`gk-card t${r.team}`}>
      <div className="gk-card-pic"><i /><Bird m={m} ghost={ghost} />{ICONIC.has(r.id) && <Ic n={r.id} />}</div>
      <div><small>{tr(TEAM_NAME[r.team])}</small><h1>{tr(r.name)}</h1>
        <p><b>{tr('Thắng khi')}</b>{tr(goalOf(role, mode))}</p><p><b>{tr('Tài riêng')}</b>{tr(plain ? 'Lại gần một con ngỗng rồi bấm Lây' : r.id === 'ngong' ? 'Không có. Chăm việc và tinh mắt là đủ' : r.desc)}</p>{team && <p className="gold">{team}</p>}</div>
    </article>
  )
}
const ICONIC = new Set(['thamtu', 'thaylang', 'thoong', 'hove', 'landau', 'khoamo', 'hoatrang', 'donxac', 'phaotep', 'namvung', 'tatden', 'cuvo'])

export function Reveal({ h, mode, m, team, cmd }: { h: any; mode: Mode; m: Man; team: string; cmd: Cmd }) {
  const [open, setOpen] = useState(false), [up, setUp] = useState(false), have = BADGES.filter((_, i) => h.badges & (1 << i))
  useEffect(() => { const t = setTimeout(() => { setUp(true); sfx('deal', 0.5) }, 500); return () => clearTimeout(t) }, [])
  return (
    <div className="gk-screen gk-reveal">
      <p className="gk-top">{tr('Vai bí mật của bạn. Che máy lại, đừng cho ai xem')}</p>
      <div className={`gk-flip ${up ? 'up' : ''}`}><div className="back"><Ic n="abil" /></div><div className="front"><RoleCard role={h.role} mode={mode} m={m} team={team} /></div></div>
      <button className="gk-hatbtn" onClick={() => setOpen(true)}><Bird m={m} />{tr('Đổi mũ')}</button>
      {open && <Sheet title={tr('Tủ mũ · cấp {0}', h.lv)} close={() => setOpen(false)}>
        <div className="gk-hats">{HATS.map((n, i) => <button key={n} aria-pressed={h.hat === i} disabled={HAT_LV[i] > h.lv} onClick={() => { cmd('hat', i); try { localStorage.setItem('goose-hat', String(i)) } catch { /* chế độ ẩn danh */ } }}><Bird m={{ color: m.color, hat: i }} /><span>{HAT_LV[i] > h.lv ? tr('cấp {0}', HAT_LV[i]) : tr(n)}</span></button>)}</div>
        <p>{[tr('Huy hiệu {0}/{1}', have.length, BADGES.length), have.map((b) => tr(b[0])).join(', ')].filter(Boolean).join(': ')}</p>
      </Sheet>}
    </div>
  )
}
export function Sheet({ title, close, children, className = '' }: { title: ReactNode; close(): void; children: ReactNode; className?: string }) {
  return <div className={`gk-sheet ${className}`} role="dialog"><header>{typeof title === 'string' ? <b>{title}</b> : title}<button onClick={close}>{tr('Đóng')}</button></header><div className="gk-sheet-in">{children}</div></div>
}

/** Màn gục: hoạt cảnh ngắn hai con, rồi tới lời giải thích hồn ma làm được gì. */
export function CutScene({ cut, me, foe, h, mode, cmd, close }: { cut: Cut; me: Man; foe: Man | null; h: any; mode: Mode; cmd: Cmd; close(): void }) {
  const [card, setCard] = useState(false), flu = cut.how === 'flu', live = useRef(close); live.current = close
  useEffect(() => {
    // Tiếng nhỏ vừa đủ cho người cầm máy: cả phòng ngồi chung, kêu to là lộ
    const at = (ms: number, f: () => void) => setTimeout(f, ms), t = [at(250, () => sfx('swish', 0.35)), at(620, () => sfx(flu ? 'splat' : cut.how === 'bomb' ? 'boom' : 'hit', 0.4)), at(1000, () => sfx('gasp', 0.35)), at(1500, () => sfx('drop', 0.35)), at(2500, () => setCard(true))]
    return () => t.forEach(clearTimeout)
  }, [])
  // Cả làng về họp thì thẻ tự cất để còn xem
  useEffect(() => { if (!card || h.ph === 'play') return; const t = setTimeout(() => live.current(), 3500); return () => clearTimeout(t) }, [card, h.ph])
  const title = cutTitle(cut, foe?.name ?? ''), duck = ROLES[h.role].team === 'd'
  if (!card) return (
    <div className={`gk-cut ${cut.how}`} role="alert">
      <i className="rays" />
      {foe && <div className="foe"><Bird m={foe} />{!flu && <span className="slip" dangerouslySetInnerHTML={{ __html: SLIPPER }} />}</div>}
      <div className="vic"><Bird m={me} /><Bird m={me} dead={!flu} /></div>
      <b className="pow">{tr(flu ? 'HẮT XÌ!' : cut.how === 'bomb' ? 'ĐÙNG!' : cut.how === 'love' ? 'TAN NÁT!' : 'BỐP!')}</b>
      {!flu && <div className="fea" dangerouslySetInnerHTML={{ __html: feathers(18) }} />}
      <h1>{title}</h1>
    </div>
  )
  return (
    <div className={`gk-dead ${flu ? 'flu' : ''}`} role="dialog">
      <div className="who"><Bird m={me} ghost={!flu} />{foe && <figure><Bird m={foe} /><figcaption>{tr(flu ? 'lây cho bạn' : 'ra tay')}</figcaption></figure>}</div>
      <div className="txt">
        <h1>{title}</h1>
        <ul>{(flu ? ['Giờ bạn là vịt. Lại gần một con ngỗng rồi bấm Lây', 'Cứ giả vờ làm việc cho khỏi bị nghi'] : [duck ? 'Bạn thành hồn ma, vẫn phá hoại giúp đồng bọn được' : 'Bạn thành hồn ma, việc bạn làm vẫn tính cho làng', 'Bay xuyên tường, thấy hết mọi con. Bấm Nghịch để trêu người sống', 'Suỵt! Không được mách ai là thủ phạm']).map((t) => <li key={t}>{tr(t)}</li>)}</ul>
        {!flu && mode !== 'dem' && h.ghost && h.ghost[1] < 0 && <div className="bet"><span>{tr('Đoán phe thắng, đúng thì được hai điểm')}</span>{['Ngỗng', 'Vịt', 'Phe Lẻ'].map((t, i) => <button key={t} onClick={() => { cmd('bet', i); sfx('click') }}>{tr(t)}</button>)}</div>}
        {h.ghost?.[1] >= 0 && <p className="gold">{tr('Bạn đã đoán: {0}', tr(['Ngỗng', 'Vịt', 'Phe Lẻ'][h.ghost[1]]))}</p>}
        <button className="gk-yes" onClick={close}>{tr(flu ? 'Đi lây thôi' : 'Bay đi')}</button>
      </div>
    </div>
  )
}

/** Kết quả tài riêng: soi ai, ra sao. Chạm để cất, hoặc tự cất sau vài giây. */
export function ResultCard({ card, who, close }: { card: { role: number; good: boolean; text: any; n: number }; who: Man; close(): void }) {
  const end = useRef(close); end.current = close
  useEffect(() => { sfx(card.good ? 'ok' : 'gasp', 0.35); const t = setTimeout(() => end.current(), 6000); return () => clearTimeout(t) }, [card.n])
  return <button className={`gk-res ${card.good ? 'good' : 'bad'}`} onClick={close}><Bird m={who} /><span><small>{tr(ROLES[card.role].act ?? '')} · {who.name}</small><b>{tr(card.text)}</b><em>{tr('Chỉ bạn thấy. Chạm để cất')}</em></span></button>
}

/** Bản đồ lớn: xem việc, chọn việc để được dẫn đường; vịt phá hoại ở đây. */
export function MapSheet({ map, mode, h, goal, tab, pick, close, cmd }: { map: number; mode: Mode; h: any; goal: Goal | null; tab: 'viec' | 'pha'; pick(i: number): void; close(): void; cmd: Cmd }) {
  const M = MAPS[map], [at, setAt] = useState(tab), [sabCd, doorCd] = h.sab ?? [0, 0], rooms = [...new Set(M.doors.map((d) => d.room))], tasks: number[][] = h.tk ?? [], duck = !!h.sab
  const go = (v: number, w = -1) => { cmd('sab', v, w); sfx('click'); close() }
  return (
    <Sheet className="gk-map" close={close} title={duck ? <div className="gk-tabs"><button aria-pressed={at === 'viec'} onClick={() => setAt('viec')}>{tr('Việc')}</button><button aria-pressed={at === 'pha'} onClick={() => setAt('pha')}>{tr('Phá hoại')}</button></div> : tr('Bản đồ {0}', tr(M.name))}>
      <div className="gk-map-l"><MapView map={map} mode={mode} goal={goal} names /><p className="gk-legend"><i className="me" />{tr('Bạn')}<i className="task" />{tr('Việc')}<i className="table" />{tr('Bàn họp')}<i className="hide" />{tr('Chỗ nấp')}{duck && mode !== 'dem' && <><i className="vent" />{tr(M.ventName)}</>}</p></div>
      <div className="gk-side">
        {at === 'viec' ? <>
          <p>{tr(duck ? 'Việc giả của bạn. Đứng làm cho giống thật, thanh việc không nhích đâu' : ROLES[h.role].team === 'n' ? 'Việc của bạn không tính cho làng, nhưng làm thì đỡ bị nghi' : tasks.length ? 'Chạm một việc để được dẫn đường tới đó' : 'Loa hỏng nên không nhớ việc. Đi sửa loa trước đã')}</p>
          {tasks.map(([kind, sp, step, done], i) => <button key={i} className={`gk-job ${done ? 'done' : ''}`} aria-pressed={!done && goal?.id === `t${i}:${sp}`} disabled={!!done} onClick={() => { pick(i); close() }}><Ic n={done ? 'ok' : kind === 2 ? 'hold' : 'task'} /><span><b>{tr(M.spots[sp].name)}</b><small>{tr(roomName(M, M.spots[sp].x, M.spots[sp].y))}{kind === 1 && !done ? ' · ' + tr('bước {0}/2', step + 1) : ''}{kind === 2 ? ' · ' + tr('cần hai con') : ''}</small></span></button>)}
        </> : <>
          <p>{sabCd < 0 ? tr('Đang có chỗ hỏng, đợi sửa xong mới phá tiếp được') : sabCd > 0 ? tr('Phá hoại được sau {0} giây', sabCd) : tr('Chọn một món để phá')}</p>
          {SAB.map((s, i) => (mode !== 'dem' || !i) && <button key={s.k} className="gk-job bad" disabled={sabCd !== 0} onClick={() => go(i)}><Ic n={s.k === 'den' ? 'sab' : s.k === 'loa' ? 'report' : 'warn'} /><span><b>{tr(s.name)}</b><small>{tr(s.k === 'nguy' ? M.crisisName : s.gain)}</small></span></button>)}
          {mode !== 'dem' && <><p>{doorCd > 0 ? tr('Khoá cửa được sau {0} giây', doorCd) : tr('Khoá cửa một phòng trong chín giây')}</p><div className="gk-doors">{rooms.map((r) => <button key={r} disabled={doorCd > 0} onClick={() => go(3, r)}>{tr(M.rooms[r].name)}</button>)}</div></>}
        </>}
      </div>
    </Sheet>
  )
}

const KEY = 'goose-tips'
const read = (): string[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v : [] } catch { return [] } }
/** Mẹo chỉ hiện đúng một lần trên mỗi máy, vào lúc việc đó xảy ra lần đầu. */
export function useTips(list: [string, boolean, string][]) {
  const [seen, setSeen] = useState(read), done = (k: string[]) => { const n = [...new Set([...seen, ...k])]; setSeen(n); try { localStorage.setItem(KEY, JSON.stringify(n)) } catch { /* chế độ ẩn danh */ } }
  const cur = seen.includes('*') ? undefined : list.find(([k, on]) => on && !seen.includes(k)), off = useRef(done); off.current = done
  useEffect(() => { if (!cur) return; const t = setTimeout(() => off.current([cur[0]]), 11000); return () => clearTimeout(t) }, [cur?.[0]])
  return cur && <div className="gk-tip" key={cur[0]}><p>{tr(cur[2])}</p><div>{!seen.length && <button onClick={() => done(['*'])}>{tr('Tắt mẹo')}</button>}<button className="yes" onClick={() => done([cur[0]])}>{tr('Hiểu rồi')}</button></div></div>
}
