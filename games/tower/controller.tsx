import { useEffect, useRef, useState, type ReactNode } from 'react'
import { msg, tr, type ControllerProps } from '@arcade/sdk'
import { Notice } from '@arcade/sdk/notice'
import { buzz, PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { MOVE, PadArea, type Slots } from '@arcade/sdk/layout'
import './controller.css'
import * as C from './data'
import { svg } from './icons'

type At = { k: 'tower'; t: number; lv: number; br: number; own: boolean; owner: string; up: number; sell: number; fix: number; prio: number } | { k: 'gate'; closed: number; wait: number } | { k: 'slot' } | { k: 'path' } | { k: 'none' }
interface Hud {
  ph: 'pick' | 'build' | 'wave' | 'won' | 'lost'; cls: number; left: number; taken: [number, string, string][]; ms: number[]
  foes: number; total: number; max: number; lost: number; next: [number, number][]; nextBoss: number; boss: [number, number, number] | null; near: { a: number; d: number; hot: number } | null
  lv: number; xp: number; pts: number; sk: number[]; cd: number[]; hp: number; down: number; rev: number; coins: number; shared: boolean; at: At; tw: [number, number][]; tr: [number, number][]
  tal: number; relic: { seq: number; left: number; k: string[]; have: Record<string, number> } | null; wave: number; waves: number; timer: number; vote: boolean; votes: number; lives: number; rice: number
  mates: { i: number; name: string; color: string; coins: number }[]; send: number[] | null
}
const LAY = { move: MOVE, atk: { side: 'r', x: 22, y: 21, s: 33 }, s1: { side: 'r', x: 52, y: 13, s: 22 }, s2: { side: 'r', x: 49, y: 40, s: 22 }, s3: { side: 'r', x: 20, y: 56, s: 23 }, build: { side: 'r', x: 76, y: 33, s: 29 } } satisfies Slots
const r2 = (v: number) => Math.round(v * 100) / 100
const Icon = ({ n }: { n: string }) => <i className="tc-ico" dangerouslySetInnerHTML={{ __html: svg(n) }} />

/** Hình chụp từ mô hình thật, tạo bằng scripts/tower-pics.mjs. */
const PIC = import.meta.glob<string>('./icons/*.webp', { eager: true, query: '?url', import: 'default' })
const Pic = ({ k }: { k: string }) => <img className="tc-pic" src={PIC[`./icons/${k}.webp`]} alt="" draggable={false} />

const stats = (l: [string, string | number][]) => <div className="tc-stats">{l.map(([k, v]) => <span key={k}>{k} <b>{v}</b></span>)}</div>
function Pick({ hud, pick }: { hud: Hud; pick(c: number): void }) {
  const [sel, setSel] = useState(0), cur = hud.cls >= 0 ? hud.cls : sel, D = C.HEROES[cur]
  return <div className="tc-pick">
    <header><h2>{tr('Chọn tướng')}</h2><b>{hud.left}</b></header>
    <div className="tc-grid">{C.HEROES.map((h, i) => {
      const who = (hud.taken ?? []).filter((x) => x[0] === i)
      return <button key={i} aria-label={tr(h.name)} aria-pressed={i === cur} className={`${i === cur ? 'tc-on' : ''} ${hud.cls >= 0 && i !== hud.cls ? 'tc-dim' : ''}`} disabled={hud.cls >= 0} style={{ background: h.col }} onClick={() => setSel(i)}><Pic k={'hero-' + i} /><b>{tr(h.name)}</b><small>{tr(h.role)}{hud.ms[i] > 0 && ` ★${hud.ms[i]}`}</small>
        {hud.cls === i ? <em>✓</em> : who.length > 0 && <u>{who.map((x) => <i key={x[1]} style={{ background: x[2] }}>{x[1]}</i>)}</u>}</button>
    })}</div>
    <div className="tc-info"><h3>{tr(D.name)}</h3><p>{tr(D.note)}</p>{stats([[tr('Máu'), D.hp], [tr('Đòn'), D.dmg], [tr('Tầm'), D.range], [tr('Chạy'), D.spd]])}{D.sk.map((k) => <div key={k.name} className="tc-skill"><Icon n={k.ico} /><span><b>{tr(k.name)}</b>{tr(k.note)}</span></div>)}</div>
    <button className="tc-go" disabled={hud.cls >= 0} onClick={() => pick(cur)}>{hud.cls >= 0 ? tr('Đã chọn {0}, đợi mọi người', tr(D.name)) : tr('Chọn {0}', tr(D.name))}</button>
  </div>
}
/** Khay tháp và bẫy: chạm một món để xem công dụng, chạm lại hoặc bấm nút dưới để đặt. */
function Tray({ items, coins, trap, put }: { items: [number, number][]; coins: number; trap: boolean; put(t: number): void }) {
  const [sel, setSel] = useState(items[0]?.[0] ?? 0), cost = items.find((x) => x[0] === sel)?.[1] ?? 0
  const list = trap ? C.TRAPS : C.TOWERS, T = C.TOWERS[sel], X = list[sel]
  return <>
    <div className={`tc-tray ${trap ? 'tc-traps' : ''}`}>{items.map(([t, price]) => <button key={t} aria-label={tr(list[t].name)} aria-pressed={t === sel} className={`${t === sel ? 'tc-on' : ''} ${coins < price ? 'tc-poor' : ''}`} style={{ ['--c' as string]: list[t].col }} onClick={() => (t === sel && coins >= price ? put(t) : setSel(t))}><Pic k={(trap ? 'trap-' : 'tower-') + t} /><b>{tr(list[t].name)}</b><em>{price}</em></button>)}</div>
    <div className="tc-pickbar">
      <div>{trap ? <p>{tr(X.note)} · {tr('dùng {0} lượt', C.TRAPS[sel].charges)}</p> : <><p>{tr(X.note)}</p>{stats([...(T.dmg ? [[tr('Đòn'), T.dmg] as [string, number], [tr('Bắn/giây'), T.rate] as [string, number]] : []), [tr('Tầm'), T.range], ...(T.dmg ? [[tr('Giặc bay'), T.air ? tr('trúng') : tr('không')] as [string, string]] : [])])}</>}</div>
      <button className="tc-go" disabled={coins < cost} onClick={() => put(sel)}>{coins < cost ? tr('Thiếu {0} xu', cost - coins) : tr('Đặt {0} · {1} xu', tr(X.name), cost)}</button>
    </div>
  </>
}
/** Thông báo trên điện thoại suy ra từ thay đổi của trạng thái. */
function useNotice(hud: Hud | null) {
  const box = useRef<HTMLDivElement>(null), note = useRef<Notice | null>(null), was = useRef<Hud | null>(null)
  useEffect(() => () => { note.current?.dispose(); note.current = null }, [])
  useEffect(() => {
    if (!box.current || !hud) return
    // Đổi từ màn chọn tướng sang màn chơi thì khung chứa cũng đổi
    if (note.current && note.current.root.parentElement !== box.current) { note.current.dispose(); note.current = null }
    const n = (note.current ??= new Notice(box.current, true)), p = was.current
    was.current = hud
    if (hud.ph === 'pick' || hud.cls < 0) { n.goal(null); return }
    const boss = hud.boss ? C.BOSSES[hud.boss[0]] : null, wave = hud.waves ? msg('Đợt {0}/{1}', Math.max(1, hud.wave), hud.waves) : msg('Đợt {0}', Math.max(1, hud.wave))
    if (hud.ph === 'won' || hud.ph === 'lost') n.goal(null)
    else if (hud.down > 0) n.goal('Đã gục: gọi đồng đội', undefined, wave)
    else if (hud.rice) n.goal('Đưa cơm về cổng làng!', undefined, wave)
    else if (boss) n.goal(hud.boss![2] ? 'Đạp bệ sáng phá bùa!' : msg('Hạ {0}!', msg(boss.name)), hud.boss![1] / 100, wave)
    else if (hud.ph === 'build') n.goal(msg('Xây tháp! Còn {0} giây', hud.timer), undefined, wave)
    else n.goal(msg('Giữ làng: còn {0} giặc', hud.foes), hud.total ? 1 - hud.foes / hud.total : 0, wave)
    if (!p || p.ph === 'pick') return
    if (hud.ph === 'wave' && p.ph === 'build') n.big(msg('Đợt {0}', hud.wave), msg('{0} giặc đang kéo tới', hud.total), { tone: 'info', ms: 1500 })
    if (hud.ph === 'build' && p.ph === 'wave') n.toast('Sạch đợt! Xây và nâng tháp', { tone: 'good' })
    if (hud.boss && !p.boss) { n.big(msg('Trùm ra: {0}', msg(boss!.name)), boss!.tip, { tone: 'bad', ms: 3500 }); buzz(300) }
    if (hud.down > 0 && !p.down) n.big('Bạn gục rồi!', 'Chờ đồng đội tới đứng cạnh để cứu', { tone: 'bad' })
    if (!hud.down && p.down) n.toast('Đã đứng dậy!', { tone: 'good' })
    if (hud.lost > p.lost) n.big('Tháp của bạn bị phá!', 'Đứng lên ô đất để xây lại', { tone: 'bad' })
    if (hud.lives <= 5 && p.lives > 5) { n.big('Làng sắp mất!', msg('Chỉ còn {0} máu, dồn về giữ cổng làng', hud.lives), { tone: 'bad' }); buzz(200) }
    else if (hud.lives < p.lives) n.toast(msg('Giặc lọt vào làng, còn {0} máu', hud.lives), { tone: 'bad' })
  })
  return box
}
function Sheet({ title, close, children, cls = '' }: { title: string; close?: () => void; children: ReactNode; cls?: string }) {
  return <div className={`tc-sheet ${cls}`} role="dialog" aria-label={title}><header><h2>{title}</h2>{close && <button aria-label={tr('Đóng')} onClick={close}>×</button>}</header><div>{children}</div></div>
}

export default function TowerPad({ send, hud }: ControllerProps<Hud>) {
  const inp = useInput({ mx: 0, my: 0, a: 0, c: [0, '', 0, ''] as (number | string)[] }, send), seq = useRef(Math.floor(performance.now()) % 100000)
  const cmd = (v: string, a = 0, s = '') => { buzz(15); inp.set({ c: [++seq.current, v, a, s] }, true) }
  const [open, setOpen] = useState<'' | 'build' | 'more' | 'call' | 'send'>('')
  const notes = useNotice(hud), at = hud?.at, key = at ? at.k + (at.k === 'tower' ? `${at.t}.${at.lv}` : '') : ''
  // Đi sang chỗ khác thì đóng bảng xây, khỏi bấm nhầm
  useEffect(() => { setOpen((o) => (o === 'build' || o === 'more' ? '' : o)) }, [at?.k])
  useEffect(() => { if (hud?.ph === 'pick') setOpen('') }, [hud?.ph])
  if (!hud) return <div className="pad tc" />
  if (hud.ph === 'pick' || hud.cls < 0) return <div className="pad tc"><div ref={notes} /><Pick hud={hud} pick={(c) => cmd('pick', c)} /></div>
  const D = C.HEROES[hud.cls]
  const tower = at?.k === 'tower' ? at : null
  const min = (l: [number, number][]) => Math.min(...l.map((x) => x[1]))
  // Đứng ở đâu thì nói luôn ở đó làm được gì, giá bao nhiêu
  const hint = at?.k === 'slot' ? tr('Ô đất trống: xây tháp từ {0} xu', min(hud.tw)) : at?.k === 'path' && hud.tr.length ? tr('Đang trên đường: đặt bẫy từ {0} xu', min(hud.tr)) : at?.k === 'gate' ? tr(at.closed ? 'Cổng tre đang đóng: giặc đi đường vòng' : 'Cổng tre đang mở: đóng để giặc đi vòng') : tr('Tới ô đất tròn để xây tháp')
  const coming = hud.ph === 'build' ? [...(hud.nextBoss >= 0 ? [tr(C.BOSSES[hud.nextBoss].name)] : []), ...hud.next.map(([k, n]) => `${tr(C.FOES[k].name)} ×${n}`)].join(', ') : ''
  // Một nút làm việc đúng theo chỗ đang đứng
  const main = !at || at.k === 'none' ? { ico: 'no', text: tr('Xây'), sub: tr('Tới ô đất'), off: true, go: () => {} }
    : at.k === 'slot' ? { ico: 'hammer', text: tr('Xây'), sub: '', off: false, go: () => setOpen(open === 'build' ? '' : 'build') }
    : at.k === 'path' ? { ico: 'chong', text: tr('Bẫy'), sub: '', off: false, go: () => setOpen(open === 'build' ? '' : 'build') }
    : at.k === 'gate' ? { ico: 'gate', text: tr(at.closed ? 'Mở cổng' : 'Đóng cổng'), sub: at.wait ? tr('{0} giây', at.wait) : '', off: at.wait > 0, go: () => cmd('gate') }
    : at.lv >= 5 ? { ico: C.TOWERS[at.t].key, text: tr('Tối đa'), sub: '', off: false, go: () => setOpen('more') }
    : at.lv === 3 ? { ico: 'up', text: tr('Chọn nhánh'), sub: String(at.up), off: false, go: () => setOpen(open === 'more' ? '' : 'more') }
    : { ico: 'up', text: tr('Nâng cấp'), sub: String(at.up), off: hud.coins < at.up, go: () => cmd('up') }
  const nope = hud.down > 0 || hud.ph === 'won' || hud.ph === 'lost'
  return (
    <PadArea id="tower" slots={LAY} className="tc">
      <div ref={notes} />
      <Stick slot="move" label={tr('Di chuyển')} onMove={(x, y) => inp.set({ mx: r2(x), my: r2(y) }, !x && !y)}>{tr('Chạy')}</Stick>
      <PadButton slot="atk" className="tc-atk" label={tr('Tấn công')} onChange={(d) => inp.set({ a: d ? 1 : 0 }, true)}><Icon n="sword" /></PadButton>
      {[0, 1, 2].map((i) => <PadButton key={i} slot={'s' + (i + 1)} className={`tc-sk ${i === 2 ? 'tc-ult' : ''} ${hud.cd[i] > 0 ? 'tc-cd' : ''}`} label={tr(D.sk[i].name)} disabled={hud.cd[i] > 0 || nope} onChange={(d) => d && cmd('skill', i)}><Icon n={D.sk[i].ico} />{hud.cd[i] > 0 ? <b>{hud.cd[i]}</b> : <small>{tr(D.sk[i].name)}</small>}</PadButton>)}
      <PadButton slot="build" className={`tc-build tc-on-${at?.k ?? 'none'}`} label={main.text} disabled={main.off || nope} onChange={(d) => d && main.go()}><Icon n={main.ico} /><small>{main.text}</small>{main.sub && <b>{main.sub}</b>}</PadButton>
      <div className="tc-top">
        <span className="tc-coin" aria-label={tr(hud.shared ? 'Quỹ chung' : 'Xu của bạn')}><Icon n="coin" />{hud.coins}</span>
        <span className="tc-life"><Icon n="heart" />{hud.lives}</span>
        <button className="tc-say" aria-label={tr('Gọi đồng đội')} onClick={() => setOpen(open === 'call' ? '' : 'call')}><Icon n="call" /></button>
        {hud.send && <button className="tc-send" onClick={() => setOpen(open === 'send' ? '' : 'send')}>{tr('Thả quân')}</button>}
      </div>
      {hud.ph === 'build' && !open && <button className={`tc-skip ${hud.vote ? 'tc-voted' : ''}`} onClick={() => cmd('skip')}><Icon n="horn" />{tr(hud.vote ? 'Đã gọi sớm' : 'Gọi đợt sớm')}</button>}
      {hud.near && hud.ph === 'wave' && <div className={`tc-near ${hud.near.hot ? 'tc-hot' : ''}`}><i style={{ transform: `rotate(${hud.near.a}rad)` }}><Icon n="up" /></i><span>{tr(hud.near.hot ? 'Giặc sắp vào làng' : 'Giặc đi xa nhất')}</span></div>}
      <div className="tc-me"><b>{hud.lv}</b><span><i className="tc-hp"><u style={{ width: `${hud.hp}%` }} /></i><i className="tc-xp"><u style={{ width: `${hud.xp}%` }} /></i></span></div>
      {tower && !hud.tal ? <div className="tc-at">
        <span><Icon n={C.TOWERS[tower.t].key} />{tr(tower.br ? (tower.br === 1 ? C.TOWERS[tower.t].a.name : C.TOWERS[tower.t].b.name) : C.TOWERS[tower.t].name)} <em>{tr('cấp {0}', tower.lv)}</em>{!tower.own && <small>{tower.owner}</small>}</span>
        {tower.fix >= 0 && <button onClick={() => cmd('fix')}><Icon n="fix" />{tr('Sửa')} {tower.fix || ''}</button>}
        <button aria-label={tr('Tuỳ chọn tháp')} onClick={() => setOpen(open === 'more' ? '' : 'more')}>•••</button>
        <p>{tr(tower.br ? (tower.br === 1 ? C.TOWERS[tower.t].a.note : C.TOWERS[tower.t].b.note) : C.TOWERS[tower.t].note)}</p>
      </div> : !open && !hud.tal && <div className="tc-at"><p>{hint}{coming && <b>{tr('Sắp tới: {0}', coming)}</b>}</p></div>}
      {hud.pts > 0 && <div className="tc-pts">{[0, 1, 2].map((i) => hud.sk[i] < 4 && <button key={i} aria-label={tr('Nâng {0}', tr(D.sk[i].name))} onClick={() => cmd('rank', i)}><Icon n={D.sk[i].ico} /><em>{hud.sk[i]}</em>+</button>)}</div>}
      {hud.tal > 0 && !open && <div className="tc-tal">{(hud.tal === 4 ? D.t4 : D.t8).map((t, i) => <button key={i} onClick={() => cmd('tal', i)}><b>{tr(t.name)}</b><small>{tr(t.note)}</small></button>)}</div>}
      {open === 'build' && at?.k === 'slot' && <Sheet title={tr('Xây tháp')} close={() => setOpen('')} cls="tc-shop"><Tray items={hud.tw} coins={hud.coins} trap={false} put={(t) => { cmd('build', t); setOpen('') }} /></Sheet>}
      {open === 'build' && at?.k === 'path' && <Sheet title={tr('Đặt bẫy')} close={() => setOpen('')} cls="tc-shop"><Tray items={hud.tr} coins={hud.coins} trap put={(t) => { cmd('trap', t); setOpen('') }} /></Sheet>}
      {open === 'more' && tower && <Sheet key={key} title={tr(C.TOWERS[tower.t].name)} close={() => setOpen('')} cls="tc-more">
        {tower.lv === 3 ? [C.TOWERS[tower.t].a, C.TOWERS[tower.t].b].map((b, i) => <button key={i} className="tc-br" disabled={hud.coins < tower.up} style={{ ['--c' as string]: b.col }} onClick={() => { cmd('up', i + 1); setOpen('') }}><Icon n={C.TOWERS[tower.t].key} /><b>{tr(b.name)}</b><small>{tr(b.note)}</small><em>{tower.up}</em></button>)
          : <p>{tr(tower.br ? (tower.br === 1 ? C.TOWERS[tower.t].a.note : C.TOWERS[tower.t].b.note) : C.TOWERS[tower.t].note)}</p>}
        <button onClick={() => cmd('prio')}><Icon n="aim" /><b>{tr('Ưu tiên bắn')}</b><small>{tr(C.TARGETS[tower.prio])}</small></button>
        <button className="tc-sell" disabled={!tower.sell} onClick={() => { cmd('sell'); setOpen('') }}><Icon n="sell" /><b>{tr('Bán')}</b><small>{tower.sell ? `+${tower.sell}` : tr('Tháp của {0}', tower.owner)}</small></button>
      </Sheet>}
      {open === 'call' && <Sheet title={tr('Gọi đồng đội')} close={() => setOpen('')} cls="tc-call">
        {C.CALLS.map((c, i) => <button key={c} onClick={() => { cmd('call', i); setOpen('') }}><b>{tr(c)}</b></button>)}
        {!hud.shared && hud.mates.map((m) => <button key={m.i} className="tc-gift" style={{ ['--c' as string]: m.color }} disabled={hud.coins < 1} onClick={() => cmd('gift', m.i)}><b>{tr('Tặng {0} xu', Math.min(100, hud.coins))}</b><small>{m.name} · {m.coins}</small></button>)}
      </Sheet>}
      {open === 'send' && hud.send && <Sheet title={tr('Thả quân sang làng bạn')} close={() => setOpen('')}>{hud.send.map((cost, i) => { const f = C.FOES[[1, 2, 3, 7, 5, 9, 6, 11][i]], n = [8, 4, 4, 5, 3, 4, 3, 1][i]; return <button key={i} disabled={hud.coins < cost} style={{ ['--c' as string]: f.col }} onClick={() => cmd('send', i)}><b>{tr(f.name)}</b><small>×{n}</small><em>{cost}</em></button> })}</Sheet>}
      {hud.relic && <Sheet title={tr('Chọn một bảo vật · {0}', hud.relic.left)} cls="tc-relic">{hud.relic.k.map((k) => { const R = C.RELICS[k]; return <button key={k} onClick={() => cmd('relic', hud.relic!.seq, k)}><b>{tr(R.name)}</b><small>{tr(R.note)}</small>{(hud.relic!.have[k] ?? 0) > 0 && <em>{tr('Đang có {0}', hud.relic!.have[k])}</em>}</button> })}</Sheet>}
      {hud.down > 0 && <div className="tc-down"><b>{tr('Bạn đã gục!')}</b>{hud.rev > 0 ? tr('Đang được cứu…') : tr('Gọi đồng đội tới cứu, còn {0} giây', hud.down)}</div>}
      {(hud.ph === 'won' || hud.ph === 'lost') && <div className="tc-down tc-end"><b>{tr(hud.ph === 'won' ? 'Trận đã xong' : 'Làng thất thủ')}</b></div>}
    </PadArea>
  )
}
