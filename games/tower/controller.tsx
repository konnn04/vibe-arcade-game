import { useEffect, useRef, useState, type ReactNode } from 'react'
import { tr, type ControllerProps } from '@arcade/sdk'
import { buzz, PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { MOVE, PadArea, type Slots } from '@arcade/sdk/layout'
import './controller.css'
import * as C from './data'
import { svg } from './icons'

type At = { k: 'tower'; t: number; lv: number; br: number; own: boolean; owner: string; up: number; sell: number; fix: number; prio: number } | { k: 'gate'; closed: number; wait: number } | { k: 'slot' } | { k: 'path' } | { k: 'none' }
interface Hud {
  ph: 'pick' | 'build' | 'wave' | 'won' | 'lost'; cls: number; left: number; taken: number[]; ms: number[]
  lv: number; xp: number; pts: number; sk: number[]; cd: number[]; hp: number; down: number; rev: number; coins: number; shared: boolean; at: At; tw: [number, number][]; tr: [number, number][]
  tal: number; relic: { seq: number; left: number; k: string[]; have: Record<string, number> } | null; wave: number; waves: number; timer: number; vote: boolean; votes: number; lives: number; rice: number
  mates: { i: number; name: string; color: string; coins: number }[]; send: number[] | null
}
const LAY = { move: MOVE, atk: { side: 'r', x: 22, y: 21, s: 33 }, s1: { side: 'r', x: 52, y: 13, s: 22 }, s2: { side: 'r', x: 49, y: 40, s: 22 }, s3: { side: 'r', x: 20, y: 56, s: 23 }, build: { side: 'r', x: 76, y: 33, s: 29 } } satisfies Slots
const r2 = (v: number) => Math.round(v * 100) / 100
const Icon = ({ n }: { n: string }) => <i className="tc-ico" dangerouslySetInnerHTML={{ __html: svg(n) }} />

function Pick({ hud, pick }: { hud: Hud; pick(c: number): void }) {
  const [cur, setCur] = useState(0), D = C.HEROES[cur]
  return <div className="tc-pick">
    <header><h2>{tr('Chọn tướng')}</h2><b>{hud.left}</b></header>
    <div className="tc-grid">{C.HEROES.map((h, i) => <button key={i} aria-label={tr(h.name)} className={i === cur ? 'on' : ''} disabled={hud.cls >= 0} style={{ background: h.col }} onClick={() => setCur(i)}><Icon n={h.sk[2].ico} /><b>{tr(h.name)}</b><small>{tr(h.role)}{hud.ms[i] > 0 && ` ★${hud.ms[i]}`}{hud.taken.includes(i) && ' •'}</small></button>)}</div>
    <div className="tc-info"><h3>{tr(D.name)}</h3><p>{tr(D.note)}</p>{D.sk.map((k) => <div key={k.name}><Icon n={k.ico} /><span><b>{tr(k.name)}</b>{tr(k.note)}</span></div>)}</div>
    <button className="tc-go" disabled={hud.cls >= 0} onClick={() => pick(cur)}>{hud.cls >= 0 ? tr('Đợi mọi người chọn xong') : tr('Chọn {0}', tr(D.name))}</button>
  </div>
}
function Sheet({ title, close, children, cls = '' }: { title: string; close?: () => void; children: ReactNode; cls?: string }) {
  return <div className={`tc-sheet ${cls}`}><header><h2>{title}</h2>{close && <button aria-label={tr('Đóng')} onClick={close}>×</button>}</header><div>{children}</div></div>
}

export default function TowerPad({ send, hud }: ControllerProps<Hud>) {
  const inp = useInput({ mx: 0, my: 0, a: 0, c: [0, '', 0, ''] as (number | string)[] }, send), seq = useRef(Math.floor(performance.now()) % 100000)
  const cmd = (v: string, a = 0, s = '') => { buzz(15); inp.set({ c: [++seq.current, v, a, s] }, true) }
  const [open, setOpen] = useState<'' | 'build' | 'more' | 'call' | 'send'>('')
  const at = hud?.at, key = at ? at.k + (at.k === 'tower' ? `${at.t}.${at.lv}` : '') : ''
  // Đi sang chỗ khác thì đóng bảng xây, khỏi bấm nhầm
  useEffect(() => { setOpen((o) => (o === 'build' || o === 'more' ? '' : o)) }, [at?.k])
  useEffect(() => { if (hud?.ph === 'pick') setOpen('') }, [hud?.ph])
  if (!hud) return <div className="pad tc" />
  if (hud.ph === 'pick') return <div className="pad tc"><Pick hud={hud} pick={(c) => cmd('pick', c)} /></div>
  const D = C.HEROES[hud.cls]
  const tower = at?.k === 'tower' ? at : null
  // Một nút làm việc đúng theo chỗ đang đứng
  const main = !at || at.k === 'none' ? { ico: 'no', text: tr('Xây'), sub: tr('Tới ô đất'), off: true, go: () => {} }
    : at.k === 'slot' ? { ico: 'hammer', text: tr('Xây'), sub: '', off: false, go: () => setOpen(open === 'build' ? '' : 'build') }
    : at.k === 'path' ? { ico: 'chong', text: tr('Bẫy'), sub: '', off: false, go: () => setOpen(open === 'build' ? '' : 'build') }
    : at.k === 'gate' ? { ico: 'gate', text: tr(at.closed ? 'Mở cổng' : 'Đóng cổng'), sub: at.wait ? String(at.wait) : '', off: at.wait > 0, go: () => cmd('gate') }
    : at.lv >= 5 ? { ico: C.TOWERS[at.t].key, text: tr('Tối đa'), sub: '', off: false, go: () => setOpen('more') }
    : at.lv === 3 ? { ico: 'up', text: tr('Chọn nhánh'), sub: String(at.up), off: false, go: () => setOpen(open === 'more' ? '' : 'more') }
    : { ico: 'up', text: tr('Nâng cấp'), sub: String(at.up), off: hud.coins < at.up, go: () => cmd('up') }
  const nope = hud.down > 0 || hud.ph === 'won' || hud.ph === 'lost'
  return (
    <PadArea id="tower" slots={LAY} className="tc">
      <Stick slot="move" label={tr('Di chuyển')} onMove={(x, y) => inp.set({ mx: r2(x), my: r2(y) }, !x && !y)}>{tr('Chạy')}</Stick>
      <PadButton slot="atk" className="tc-atk" label={tr('Đánh')} onChange={(d) => inp.set({ a: d ? 1 : 0 }, true)}><Icon n="sword" /></PadButton>
      {[0, 1, 2].map((i) => <PadButton key={i} slot={'s' + (i + 1)} className={`tc-sk ${i === 2 ? 'ult' : ''} ${hud.cd[i] > 0 ? 'cd' : ''}`} label={tr(D.sk[i].name)} disabled={hud.cd[i] > 0 || nope} onChange={(d) => d && cmd('skill', i)}><Icon n={D.sk[i].ico} />{hud.cd[i] > 0 ? <b>{hud.cd[i]}</b> : <small>{tr(D.sk[i].name)}</small>}</PadButton>)}
      <PadButton slot="build" className={`tc-build ${at?.k ?? ''}`} label={main.text} disabled={main.off || nope} onChange={(d) => d && main.go()}><Icon n={main.ico} /><small>{main.text}</small>{main.sub && <b>{main.sub}</b>}</PadButton>
      <div className="tc-top">
        <span className="tc-coin" aria-label={tr(hud.shared ? 'Quỹ chung' : 'Xu của bạn')}><Icon n="coin" />{hud.coins}</span>
        <span className="tc-life"><Icon n="heart" />{hud.lives}</span>
        <span className="tc-wave">{hud.waves ? `${Math.max(1, hud.wave)}/${hud.waves}` : hud.wave || 1}</span>
        {hud.ph === 'build' && <button className={`tc-skip ${hud.vote ? 'on' : ''}`} onClick={() => cmd('skip')}><Icon n="horn" />{tr('Gọi sớm')} {hud.timer}</button>}
        <button aria-label={tr('Gọi đồng đội')} onClick={() => setOpen(open === 'call' ? '' : 'call')}><Icon n="call" /></button>
        {hud.send && <button className="tc-send" onClick={() => setOpen(open === 'send' ? '' : 'send')}>{tr('Thả quân')}</button>}
      </div>
      <div className="tc-me"><b>{hud.lv}</b><span><i className="hp"><u style={{ width: `${hud.hp}%` }} /></i><i className="xp"><u style={{ width: `${hud.xp}%` }} /></i></span></div>
      {tower && <div className="tc-at">
        <span><Icon n={C.TOWERS[tower.t].key} />{tr(tower.br ? (tower.br === 1 ? C.TOWERS[tower.t].a.name : C.TOWERS[tower.t].b.name) : C.TOWERS[tower.t].name)} <em>{tower.lv}</em>{!tower.own && <small>{tower.owner}</small>}</span>
        {tower.fix >= 0 && <button onClick={() => cmd('fix')}><Icon n="fix" />{tr('Sửa')} {tower.fix || ''}</button>}
        <button aria-label={tr('Tuỳ chọn tháp')} onClick={() => setOpen(open === 'more' ? '' : 'more')}>•••</button>
      </div>}
      {hud.pts > 0 && <div className="tc-pts">{[0, 1, 2].map((i) => hud.sk[i] < 4 && <button key={i} aria-label={tr('Nâng {0}', tr(D.sk[i].name))} onClick={() => cmd('rank', i)}><Icon n={D.sk[i].ico} /><em>{hud.sk[i]}</em>+</button>)}</div>}
      {hud.tal > 0 && !open && <div className="tc-tal">{(hud.tal === 4 ? D.t4 : D.t8).map((t, i) => <button key={i} onClick={() => cmd('tal', i)}><b>{tr(t.name)}</b><small>{tr(t.note)}</small></button>)}</div>}
      {hud.rice > 0 && <div className="tc-rice">{tr('Đang bưng cơm: chạy về cổng làng!')}</div>}
      {open === 'build' && at?.k === 'slot' && <Sheet title={tr('Xây tháp')} close={() => setOpen('')}>{hud.tw.map(([t, cost]) => <button key={t} aria-label={tr(C.TOWERS[t].name)} disabled={hud.coins < cost} style={{ ['--c' as string]: C.TOWERS[t].col }} onClick={() => { cmd('build', t); setOpen('') }}><Icon n={C.TOWERS[t].key} /><b>{tr(C.TOWERS[t].name)}</b><em>{cost}</em></button>)}</Sheet>}
      {open === 'build' && at?.k === 'path' && <Sheet title={tr('Đặt bẫy')} close={() => setOpen('')} cls="traps">{hud.tr.map(([t, cost]) => <button key={t} aria-label={tr(C.TRAPS[t].name)} disabled={hud.coins < cost} style={{ ['--c' as string]: C.TRAPS[t].col }} onClick={() => { cmd('trap', t); setOpen('') }}><Icon n={C.TRAPS[t].key} /><b>{tr(C.TRAPS[t].name)}</b><small>{tr(C.TRAPS[t].note)}</small><em>{cost}</em></button>)}</Sheet>}
      {open === 'more' && tower && <Sheet key={key} title={tr(C.TOWERS[tower.t].name)} close={() => setOpen('')} cls="more">
        {tower.lv === 3 ? [C.TOWERS[tower.t].a, C.TOWERS[tower.t].b].map((b, i) => <button key={i} className="br" disabled={hud.coins < tower.up} style={{ ['--c' as string]: b.col }} onClick={() => { cmd('up', i + 1); setOpen('') }}><Icon n={C.TOWERS[tower.t].key} /><b>{tr(b.name)}</b><small>{tr(b.note)}</small><em>{tower.up}</em></button>)
          : <p>{tr(tower.br ? (tower.br === 1 ? C.TOWERS[tower.t].a.note : C.TOWERS[tower.t].b.note) : C.TOWERS[tower.t].note)}</p>}
        <button onClick={() => cmd('prio')}><Icon n="aim" /><b>{tr('Ưu tiên bắn')}</b><small>{tr(C.TARGETS[tower.prio])}</small></button>
        <button className="sell" disabled={!tower.sell} onClick={() => { cmd('sell'); setOpen('') }}><Icon n="sell" /><b>{tr('Bán')}</b><small>{tower.sell ? `+${tower.sell}` : tr('Tháp của {0}', tower.owner)}</small></button>
      </Sheet>}
      {open === 'call' && <Sheet title={tr('Gọi đồng đội')} close={() => setOpen('')} cls="call">
        {C.CALLS.map((c, i) => <button key={c} onClick={() => { cmd('call', i); setOpen('') }}><b>{tr(c)}</b></button>)}
        {!hud.shared && hud.mates.map((m) => <button key={m.i} className="gift" style={{ ['--c' as string]: m.color }} disabled={hud.coins < 1} onClick={() => cmd('gift', m.i)}><b>{tr('Tặng {0} xu', Math.min(100, hud.coins))}</b><small>{m.name} · {m.coins}</small></button>)}
      </Sheet>}
      {open === 'send' && hud.send && <Sheet title={tr('Thả quân sang làng bạn')} close={() => setOpen('')}>{hud.send.map((cost, i) => { const f = C.FOES[[1, 2, 3, 7, 5, 9, 6, 11][i]], n = [8, 4, 4, 5, 3, 4, 3, 1][i]; return <button key={i} disabled={hud.coins < cost} style={{ ['--c' as string]: f.col }} onClick={() => cmd('send', i)}><b>{tr(f.name)}</b><small>×{n}</small><em>{cost}</em></button> })}</Sheet>}
      {hud.relic && <Sheet title={tr('Chọn một bảo vật · {0}', hud.relic.left)} cls="relic">{hud.relic.k.map((k) => { const R = C.RELICS[k]; return <button key={k} onClick={() => cmd('relic', hud.relic!.seq, k)}><b>{tr(R.name)}</b><small>{tr(R.note)}</small>{(hud.relic!.have[k] ?? 0) > 0 && <em>{tr('Đang có {0}', hud.relic!.have[k])}</em>}</button> })}</Sheet>}
      {hud.down > 0 && <div className="tc-down"><b>{tr('Bạn đã gục!')}</b>{hud.rev > 0 ? tr('Đang được cứu…') : tr('Gọi đồng đội tới cứu, còn {0} giây', hud.down)}</div>}
      {(hud.ph === 'won' || hud.ph === 'lost') && <div className="tc-down end"><b>{tr(hud.ph === 'won' ? 'Trận đã xong' : 'Làng thất thủ')}</b></div>}
    </PadArea>
  )
}
