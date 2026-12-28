import { useEffect, useMemo, useRef, useState } from 'react'
import { tr, type ControllerProps } from '@arcade/sdk'
import { AimButton, buzz, PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { MOVE, PadArea, type Slots } from '@arcade/sdk/layout'
import './controller.css'
import { CHARMS, GARDEN, PETS, QUESTS, SETS, STATUES, VARIANT_COST } from './data'
import { makeFloor } from './gen'
import { FUSE_COST, GI, GUNS, RARE, RARE_NAME, STARTERS } from './guns'
import { svg } from './icons'
import { kindOf } from './label'
import { local } from './local'
import { mini } from './map'
import { css, gunCss, petCss } from './pic'
import type { Hud } from './sim'

type H = NonNullable<Hud> & Record<string, any>
const LAY: Slots = { move: MOVE, fire: { side: 'r', x: 29, y: 29, s: 38 }, skill: { side: 'r', x: 60, y: 22, s: 25 }, roll: { side: 'r', x: 56, y: 50, s: 22 }, swap: { side: 'r', x: 13, y: 60, s: 23 }, use: { side: 'r', x: 38, y: 65, s: 23 } }
const r2 = (v: number) => Math.round(v * 100) / 100
const I = ({ n }: { n: string }) => <i className="dc-i" dangerouslySetInnerHTML={{ __html: svg(n) }} />
const Pet = ({ k, c }: { k: number; c: string }) => <i className="dc-pet" style={css(petCss(k, c))} />
const Pic = ({ g }: { g: number }) => <i className="dc-gun" style={{ ...css(gunCss(g)), ['--q' as any]: RARE[GUNS[g].q] }} />
const Bar = ({ k, v, m }: { k: string; v: number; m: number }) => <p className={'dc-bar ' + k}><u style={{ width: `${m ? Math.min(100, (v / m) * 100) : 0}%` }} /><s>{v}/{m}</s></p>

export default function DungeonPad({ send, hud, me, players }: ControllerProps<Hud>) {
  const h = hud as H | null, inp = useInput({ mx: 0, my: 0, ax: 0, ay: 0, f: false, s: 0, w: 0, u: 0, r: 0, c: '' }, send), seq = useRef(0), [tab, setTab] = useState('pet')
  const cmd = (s: string) => { buzz(14); inp.set({ c: `${++seq.current}:${s}` }, true) }, tap = (k: 's' | 'w' | 'u' | 'r') => (d: boolean) => { if (!d) return; if (k === 'r') local.r++; inp.set({ [k]: inp.cur[k] + 1 }, true) }
  useEffect(() => () => { local.mx = local.my = local.ax = local.ay = 0; local.f = false }, [])
  // Trúng đòn thì rung tay
  const last = useRef(0), tot = h?.hp === undefined ? 0 : h.hp + h.ar; useEffect(() => { if (tot < last.current) buzz(h?.hp <= 2 ? [40, 40, 60] : 35); last.current = tot }, [tot])
  const fl = h?.map?.fl, F = useMemo(() => (fl ? makeFloor(fl) : null), [fl?.seed, fl?.ch])
  if (h?.camp) return <Camp h={h} color={me.color} tab={tab} setTab={setTab} cmd={cmd} />
  const cols = players.map((p) => p.color), play = !!h && h.ph === 'play', use = h?.use, cur = h?.g?.[h.cur], sk = h && h.k !== undefined ? PETS[h.k].sk[h.v] : null
  return (
    <PadArea id="dungeon" slots={LAY} className="dc" style={{ ['--c' as any]: me.color }}>
      <Stick slot="move" label={tr('Di chuyển')} onMove={(x, y) => { local.mx = r2(x); local.my = r2(y); inp.set({ mx: local.mx, my: local.my }, !x && !y) }} />
      <AimButton slot="fire" icon="aim" className="dc-fire" label={tr('Bắn')} onAim={(x, y, d) => { const was = inp.cur.f; local.f = d; local.ax = x; local.ay = y; inp.set({ ax: r2(x), ay: r2(y), f: d }, was !== d) }} />
      <PadButton slot="skill" className={`dc-skill ${h && !h.cd ? 'on' : ''}`} label={sk ? tr(sk.name) : ''} onChange={tap('s')}>{sk && <I n={sk.ico} />}{!!h?.cd && <b>{h.cd}</b>}{!!h && h.ch > 1 && <em>{h.ch}</em>}</PadButton>
      <PadButton slot="roll" className="dc-sm" label={tr('Lăn né')} onChange={tap('r')}><I n="roll" /></PadButton>
      <PadButton slot="swap" className="dc-sm dc-swap" label={tr('Đổi vũ khí')} disabled={!h?.g || h.g.length < 2} onChange={tap('w')}>{h?.g && h.g.length > 1 ? <Pic g={h.g[1 - h.cur][0]} /> : <I n="swap" />}</PadButton>
      <PadButton slot="use" className={`dc-sm dc-use ${use ? 'on' : ''}`} label={tr('Nhặt')} disabled={!use} onChange={tap('u')}><I n="hand" /></PadButton>
      {h && h.hp !== undefined && <div className="dc-me"><div><I n="heart" /><Bar k="hp" v={h.hp} m={h.mh} /></div><div><I n="shield" /><Bar k="ar" v={h.ar} m={h.ma} /></div><div><I n="battery" /><Bar k="en" v={h.en} m={h.me} /></div>
        <span><I n="coin" />{h.coin}{cur && <><Pic g={cur[0]} /><q style={{ color: RARE[GUNS[cur[0]].q] }}>{tr(GUNS[cur[0]].name)}{cur[1] > 0 && ' +' + cur[1]}</q></>}</span></div>}
      {h && F && h.map && <div className="dc-map"><div dangerouslySetInnerHTML={{ __html: mini(F, h.map.rm, h.map.at, cols, h.i) }} /><small>{h.of ? tr('Tầng {0}/{1}', h.no, h.of) : tr('Tầng {0}', h.no)}{h.lives > 0 && ` · ${tr('{0} nến', h.lives)}`}</small></div>}
      {h && h.god >= 0 && play && <div className="dc-god" style={{ color: STATUES[h.god]?.col }}><I n="star" />{tr(STATUES[h.god]?.name ?? '')}</div>}
      {play && use && !h.forge && <div className={`dc-tip ${use.cmp ? 'gun' : ''}`}>{use.cmp && <Pic g={use.cmp[0]} />}<b style={use.cmp && { color: RARE[GUNS[use.cmp[0]].q] }}>{tr(use.t)}{use.cmp && use.cmp[1] > 0 && ` +${use.cmp[1]}`}</b>{use.cmp && <><i>{[RARE_NAME[GUNS[use.cmp[0]].q], ...kindOf(use.cmp[0])].map((t) => tr(t)).join(' · ')}{` · ${tr(GUNS[use.cmp[0]].e ? '{0} pin mỗi phát' : 'không tốn pin', GUNS[use.cmp[0]].e)}`}</i><span>{tr(GUNS[use.cmp[0]].note)}</span><span className={use.cmp[2] >= use.cmp[3] ? 'up' : 'dn'}>{tr('Sát thương mỗi giây {0}, đang cầm {1}', Math.round(use.cmp[2]), Math.round(use.cmp[3]))}</span></>}{use.c > 0 && <em className={h.coin < use.c ? 'dn' : ''}><I n="coin" />{use.c}</em>}</div>}
      {play && h.forge && <div className="dc-forge"><I n="anvil" />{h.g.map((s: number[], i: number) => <button key={i} disabled={!h.forge.up[i] || h.coin < h.forge.up[i]} onClick={() => cmd('up:' + i)}><Pic g={s[0]} /><b>{h.forge.up[i] ? tr('Nâng +{0}', s[1] + 1) : tr('Hết bậc')}</b>{h.forge.up[i] > 0 && <small>{h.forge.up[i]} {tr('xu')}</small>}</button>)}{h.forge.fuse >= 0 && <button className="fu" disabled={h.coin < FUSE_COST} onClick={() => cmd('fuse:')}><Pic g={h.forge.fuse} /><b>{tr('Ghép hai món')}</b><small>{FUSE_COST} {tr('xu')}</small></button>}</div>}
      {play && !h.st && h.dn?.length > 0 && <div className="dc-help">{tr('{0} đang gục, tới cứu!', h.dn.map((i: number) => tr(players[i]?.name ?? '')).join(', '))}</div>}
      {h?.st === 1 && <div className="dc-down"><b>{tr('Bạn gục rồi!')}</b><span>{tr('Chờ đồng đội tới đứng cạnh để cứu')}</span><i><u style={{ width: `${h.rev > 0 ? h.rev * 100 : (h.bleed / 18) * 100}%`, background: h.rev > 0 ? '#6ae08a' : undefined }} /></i></div>}
      {h?.st === 2 && <div className="dc-down"><b>{tr('Ngất rồi')}</b><span>{tr('Dọn xong phòng là bạn đứng dậy')}</span></div>}
      {h?.pick && <div className="dc-pick"><header><h2>{tr('Chọn bùa')}</h2><time>{h.pick.left}</time></header><div>{h.pick.l.length ? h.pick.l.map((id: keyof typeof CHARMS) => { const c = CHARMS[id], s = SETS[c.set], n = h.charms.filter((o: keyof typeof CHARMS) => CHARMS[o].set === c.set).length; return <button key={id} style={{ ['--s' as any]: s.col }} onClick={() => cmd(`pick:${id}:${h.pick.seq}`)}><I n={c.ico} /><b>{tr(c.name)}</b><span>{tr(c.note)}</span><small>{tr(s.name)} {Math.min(3, n)}/3</small></button> }) : <p>{tr('Chờ mọi người chọn xong')}</p>}</div>{h.pick.rr && h.pick.l.length > 0 && <footer><button disabled={h.coin < 20} onClick={() => cmd('rr:')}>{tr('Đổi ba lá khác, 20 xu')}</button><span><I n="coin" />{h.coin}</span></footer>}</div>}
      {h?.ph === 'over' && <div className="dc-down"><b>{tr(h.win ? 'Thoát khỏi hầm ngục!' : 'Cả đội gục mất rồi')}</b></div>}
    </PadArea>
  )
}

/** Nhà Bông: chọn thú, vũ khí mang theo, chăm vườn, xem nhiệm vụ. Hạt sen dùng chung cho cả phòng. */
function Camp({ h, color, tab, setTab, cmd }: { h: H; color: string; tab: string; setTab(s: string): void; cmd(s: string): void }) {
  const c = h.camp, P = PETS[c.k], [look, setLook] = useState<{ k: string; n: number } | null>(null), seed = (n: number) => <small className="dc-cost"><I n="leaf" />{n}</small>
  const go = (k: string, n: number, open: boolean) => { if (open || (look?.k === k && look.n === n)) { cmd(`${k}:${n}`); setLook(null) } else { buzz(10); setLook({ k, n }) } }, on = (k: string, n: number) => look?.k === k && look.n === n
  return (
    <div className="pad dc dc-camp" style={{ ['--c' as any]: color }}>
      <header>{[['pet', 'Thú'], ['gun', 'Vũ khí'], ['home', 'Vườn'], ['quest', 'Việc']].map(([k, n]) => <button key={k} aria-pressed={tab === k} onClick={() => { setTab(k); setLook(null) }}>{tr(n)}</button>)}<span><I n="leaf" />{c.s}</span><button className={`go ${c.ok ? 'ok' : ''}`} onClick={() => cmd('ok:')}>{tr(c.ok ? 'Đã sẵn sàng' : 'Sẵn sàng')} {c.left}</button></header>
      {tab === 'pet' && <main className="pets"><div>{PETS.map((p, k) => <button key={k} aria-pressed={c.k === k} className={`${c.pets[k] ? '' : 'no'} ${on('pet', k) ? 'ask' : ''}`} onClick={() => go('pet', k, !!c.pets[k])}><Pet k={k} c={color} /><b>{tr(p.name)}</b>{!c.pets[k] && seed(p.cost)}</button>)}</div>
        <aside><h3>{tr((look?.k === 'pet' ? PETS[look.n] : P).name)}</h3><p>{tr((look?.k === 'pet' ? PETS[look.n] : P).note)}</p>{(look?.k === 'pet' ? PETS[look.n] : P).sk.map((s, v) => <button key={v} disabled={look?.k === 'pet'} aria-pressed={c.v === v && look?.k !== 'pet'} className={on('var', v) ? 'ask' : ''} onClick={() => go('var', v, !v || !!c.vars[c.k])}><I n={s.ico} /><span><b>{tr(s.name)}</b><small>{tr(s.note)}</small></span>{v === 1 && !c.vars[c.k] && look?.k !== 'pet' && seed(VARIANT_COST)}</button>)}{look?.k === 'pet' && <em>{tr('Bấm lần nữa để mở')}</em>}</aside></main>}
      {tab === 'gun' && <main className="guns"><div>{STARTERS.map(([id, cost], k) => <button key={id} aria-pressed={c.g === k} className={`${c.guns[k] ? '' : 'no'} ${on('gun', k) ? 'ask' : ''}`} onClick={() => go('gun', k, !!c.guns[k])}><Pic g={GI[id]} />{!c.guns[k] && seed(cost)}</button>)}</div><aside><h3>{tr(GUNS[GI[STARTERS[look?.k === 'gun' ? look.n : c.g][0]]].name)}</h3><p>{tr(GUNS[GI[STARTERS[look?.k === 'gun' ? look.n : c.g][0]]].note)}</p>{look?.k === 'gun' && <em>{tr('Bấm lần nữa để mở')}</em>}</aside></main>}
      {tab === 'home' && <main className="home">{GARDEN.map((g, i) => { const lv = c.up[i], n = g.cost[lv]; return <button key={g.id} disabled={n === undefined || c.s < n} onClick={() => cmd('up:' + i)}><I n={g.ico} /><b>{tr(g.name)}</b><span>{tr(g.note)}</span><i>{[0, 1, 2].map((q) => <u key={q} className={q < lv ? 'on' : ''} />)}</i>{n !== undefined && seed(n)}</button> })}</main>}
      {tab === 'quest' && <main className="quest">{QUESTS.map((q, i) => <div key={q.id} className={c.q[i] >= q.n ? 'done' : ''}><b>{tr(q.name)}</b><i><u style={{ width: `${Math.min(1, c.q[i] / q.n) * 100}%` }} /></i><small>{Math.min(q.n, c.q[i])}/{q.n}</small>{seed(q.pay)}</div>)}</main>}
    </div>
  )
}
