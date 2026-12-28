import { useEffect, useRef, useState, type ReactNode } from 'react'
import { tr, type ControllerProps, type Text } from '@arcade/sdk'
import { PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { MOVE, PadArea, type Slots } from '@arcade/sdk/layout'
import './controller.css'
import { birdSvg } from './art'
import { BADGES, HAT_LV, HATS, ROLES, TEAM_NAME } from './kit'
import { pad } from './local'
import { MAPS, mapNo, W, H, WALL, WATER, type GameMap } from './maps'
import { TaskPanel } from './tasks'
import { CLAIMS } from './words'

const SLOTS: Slots = { move: { ...MOVE, x: 32, y: 30, s: 46 }, use: { side: 'r', x: 20, y: 22, s: 31 }, kill: { side: 'r', x: 52, y: 17, s: 26 }, report: { side: 'r', x: 18, y: 56, s: 24 }, abil: { side: 'r', x: 47, y: 47, s: 22 }, extra: { side: 'r', x: 76, y: 14, s: 20 }, sab: { side: 'r', x: 75, y: 39, s: 18 }, map: { side: 'r', x: 9, y: 82, s: 16 } }
const r2 = (v: number) => Math.round(v * 100) / 100
const Bird = ({ c, h = 0, dead, mute, ghost }: { c: string; h?: number; dead?: boolean; mute?: boolean; ghost?: boolean }) => <span className="gk-bird" dangerouslySetInnerHTML={{ __html: birdSvg(c, h, { dead, mute, ghost }) }} />
const P: Record<string, string> = {
  use: 'M7 12l4 4 7-9', kill: 'M4 20l9-9M11 9l4 4M14 10l6-6-1 7-3 2', report: 'M12 3l10 18H2zM12 10v5M12 18h.1', abil: 'M12 3l2.5 6 6.5.5-5 4.3 1.6 6.2L12 16.6 6.4 20l1.6-6.2-5-4.3 6.500-.5z', vent: 'M4 7h16M4 12h16M4 17h16', hide: 'M4 14c0 5 4 7 8 7s8-2 8-7zM7 14c0-7 10-7 10 0', call: 'M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4', sab: 'M13 2L5 14h6l-1 8 9-13h-6z', map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15', pass: 'M4 12h13M12 6l6 6-6 6', lever: 'M6 20h12M12 20L17 6M17 6h.1', hold: 'M7 12V6a2 2 0 0 1 4 0v5-7a2 2 0 0 1 4 0v7-5a2 2 0 0 1 4 0v9c0 4-3 7-7 7s-6-3-8-7c1-2 3-1 3 0',
}
const Face = ({ n, label, sub }: { n: string; label: string; sub?: ReactNode }) => <div className="pad-face"><svg className="pad-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={P[n]} /></svg><small>{label}</small>{sub !== undefined && <em>{sub}</em>}</div>

export default function GoosePad({ send, hud: h, me, players, options, caps }: ControllerProps<any>) {
  const inp = useInput({ mx: 0, my: 0, h: -1, n: 0, a: '', v: -1, w: -1, r: -1 }, send)
  const [map, setMap] = useState(false), [task, setTask] = useState<number | null>(null), [list, setList] = useState(true), [toast, setToast] = useState<Text | null>(null), seen = useRef(-1), [holding, setHolding] = useState(-1)
  pad.hud = h
  const M = MAPS[mapNo(options.map)]
  const cmd = (a: string, v = -1, w = -1, r = -1) => inp.set({ n: inp.cur.n + 1, a, v, w, r }, true)
  const who = (k: number) => players[k], hatOf = (k: number) => h?.w?.[k]?.[1] ?? 0
  useEffect(() => () => { pad.mx = pad.my = 0; pad.hud = null }, [])
  // Tin riêng mới thì hiện lên một lúc
  useEffect(() => { const l = h?.info; if (!l?.length) return; const [n, t] = l[l.length - 1]; if (n <= seen.current) return; const first = seen.current < 0 && h.ph !== 'play'; seen.current = n; if (first) return; setToast(t); const id = setTimeout(() => setToast(null), 3800); return () => clearTimeout(id) }, [h?.info?.[h.info.length - 1]?.[0]])
  useEffect(() => { if (h?.ph !== 'play') { setTask(null); setMap(false); hold(-1); inp.set({ mx: 0, my: 0 }); pad.mx = pad.my = 0 } }, [h?.ph])
  // Đội mũ đã chọn lần trước
  useEffect(() => { if (h?.ph !== 'reveal') return; try { const v = Number(localStorage.getItem('goose-hat')); if (v > 0 && HAT_LV[v] <= h.lv && v !== h.hat) cmd('hat', v) } catch { /* chế độ ẩn danh */ } }, [h?.ph])
  const hold = (v: number) => { setHolding(v); inp.set({ h: v }, true) }
  // Máy chính là trọng tài: nó huỷ việc thì tắt bảng
  const accepted = useRef(false)
  useEffect(() => { if (task === null) { accepted.current = false; return } if (h?.doing === task) accepted.current = true; else if (accepted.current) setTask(null) }, [h?.doing, task])
  useEffect(() => { if (holding >= 0 && h?.at && h.at.hold !== holding && !(h.at.pair && h.at.use === holding)) hold(-1) }, [h?.at?.hold, h?.at?.use])

  if (!h) return <div className="gk gk-wait"><p>{tr('Nhìn lên màn hình chính')}</p></div>
  const role = ROLES[h.role], mine = who(h.i), at = h.at ?? {}
  const mates: number[] = h.mates ?? []
  const teamLine = h.love >= 0 ? tr('Bạn thương {0}. Một con gục thì con kia cũng gục', who(h.love)?.name) : mates.length ? tr('Đồng bọn: {0}', mates.map((i) => who(i)?.name).join(', ')) : ''

  if (h.ph === 'reveal') {
    return <div className="gk gk-screen">
      <div className={`gk-role t${role.team}`}><Bird c={me.color} h={h.hat} /><small>{tr(TEAM_NAME[role.team])}</small><h1>{tr(role.name)}</h1><p>{tr(role.desc)}</p>{teamLine && <p className="gk-mates">{teamLine}</p>}</div>
      <div className="gk-closet"><b>{tr('Tủ mũ · cấp {0}', h.lv)}</b><div>{HATS.map((n, i) => <button key={n} className={h.hat === i ? 'on' : ''} disabled={HAT_LV[i] > h.lv} aria-label={tr(n)} onClick={() => { cmd('hat', i); try { localStorage.setItem('goose-hat', String(i)) } catch { /* chế độ ẩn danh */ } }}><Bird c={me.color} h={i} />{HAT_LV[i] > h.lv && <i>{tr('cấp {0}', HAT_LV[i])}</i>}</button>)}</div>
        <p>{[tr('Huy hiệu {0}/{1}', BADGES.filter((_, i) => h.badges & (1 << i)).length, BADGES.length), BADGES.filter((_, i) => h.badges & (1 << i)).map((b) => tr(b[0])).join(', ')].filter(Boolean).join(': ')}</p></div>
    </div>
  }
  if (h.ph === 'meet' || h.ph === 'eject') return <Meeting h={h} M={M} players={players} me={me} cmd={cmd} />
  if (h.ph === 'recap' || h.ph === 'over') return <div className="gk gk-screen"><div className={`gk-role ${h.end?.win ? 'tg' : 'td'}`}><Bird c={me.color} h={h.hat} /><h1>{tr(h.end?.win ? 'Bạn thắng!' : 'Bạn thua rồi')}</h1><p>{h.end && tr(h.end.why)}</p><p>{tr('{0}: {1} điểm', tr(role.name), h.end?.pts ?? 0)}</p><p>{tr('Xem lại cả ván trên TV')}</p></div></div>

  const spotName = (i: number) => M.spots[i]?.name ?? ''
  const tasks: [number, number, number, number, number][] = h.tk ?? []
  const ghost = !h.alive, kill = at.kill, abil = at.abil
  const useIt = () => {
    if (at.fix !== undefined) { cmd('fix'); setTask(at.fix) } else if (at.hold !== undefined) hold(holding === at.hold ? -1 : at.hold)
    else if (at.pair) hold(holding === at.use ? -1 : at.use)
    else if (at.use !== undefined) { cmd('use', at.use); setTask(at.use) } else if (at.call) cmd('call')
  }
  const useLabel = at.fix !== undefined ? 'Sửa' : at.hold !== undefined ? 'Giữ chốt' : at.pair ? (holding === at.use ? 'Đang giữ' : 'Giữ') : at.use !== undefined ? 'Làm việc' : at.call !== undefined ? 'Gọi họp' : 'Làm việc'
  const useOn = at.fix !== undefined || at.hold !== undefined || at.use !== undefined || at.call === 1
  const open = task !== null && h.alive !== undefined
  const game = task === 100 ? 'congtac' : task === 101 ? 'do' : task !== null ? M.spots[task].g : null
  return (
    <PadArea id="goose" slots={SLOTS} className={`gk ${ghost ? 'ghost' : ''}`}>
      <Stick slot="move" label={tr('Di chuyển')} onMove={(x, y) => { pad.mx = r2(x); pad.my = r2(y); inp.set({ mx: pad.mx, my: pad.my }, !x && !y) }} />
      <button className="gk-chip" aria-expanded={list} onClick={() => setList(!list)}>
        <Bird c={me.color} h={h.w?.[h.i]?.[1] ?? h.hat} ghost={ghost} /><span><b>{tr(role.name)}</b><small>{ghost ? tr('Hồn ma: làm nốt việc đi') : teamLine || tr(TEAM_NAME[role.team])}</small></span>
      </button>
      {list && <ul className="gk-tasks">{tasks.length ? tasks.map(([kind, sp, step, done], i) => <li key={i} className={done ? 'done' : ''}>{tr(spotName(sp))}<small>{tr(M.rooms.find((r) => M.spots[sp].x >= r.x && M.spots[sp].x < r.x + r.w && M.spots[sp].y >= r.y && M.spots[sp].y < r.y + r.h)?.name ?? 'Lối đi')}{kind === 1 ? ` ${step + 1}/2` : ''}{kind === 2 ? ' · ' + tr('hai con') : ''}</small></li>) : <li>{tr('Loa hỏng, quên mất việc')}</li>}</ul>}
      {h.bomb && <div className="gk-bomb">{tr('Pháo trong túi: {0}. Chuyền đi!', h.bomb)}</div>}
      {h.near > 0 && <div className={`gk-near n${h.near}`} />}
      {toast && !h.bomb && <p className="gk-toast">{tr(toast)}</p>}
      {h.vis?.[2] ? <p className="gk-toast">{tr('Bùn đầy mắt!')}</p> : null}

      {(useOn || !ghost) && <PadButton slot="use" label={tr(useLabel)} disabled={!useOn} className={`gk-main ${holding >= 0 ? 'held' : ''}`} onChange={(d) => d && useIt()}><Face n={at.call !== undefined && at.use === undefined && at.fix === undefined && at.hold === undefined ? 'call' : at.pair || at.hold !== undefined ? 'hold' : 'use'} label={tr(useLabel)} sub={holding >= 0 && holding < 100 ? tr('chờ bạn') : undefined} /></PadButton>}
      {!ghost && kill && <PadButton slot="kill" label={tr('Hạ')} className="gk-kill" disabled={kill[0] < 0 || kill[1] > 0} onChange={(d) => d && cmd('kill', kill[0])}><Face n="kill" label={kill[1] > 0 ? String(kill[1]) : kill[0] >= 0 ? who(kill[0])?.name ?? '' : tr('Hạ')} /></PadButton>}
      {!ghost && <PadButton slot="report" label={tr('Báo')} className="gk-report" disabled={!at.report} onChange={(d) => d && cmd('report')}><Face n="report" label={tr('Báo')} /></PadButton>}
      {!ghost && abil && <PadButton slot="abil" label={tr(role.act!)} disabled={!abil[0] || abil[1] > 0} className="gk-abil" onChange={(d) => d && cmd('abil', abil[3])}><Face n="abil" label={abil[1] > 0 ? String(abil[1]) : abil[4] >= 0 ? tr('Hoá trang') : tr(role.act!)} sub={abil[3] >= 0 ? who(abil[3])?.name : abil[2] >= 0 ? `×${abil[2]}` : undefined} /></PadButton>}
      {!ghost && (() => {
        // Một nút cho đường tắt, chỗ nấp, chuyền pháo, cần gạt: hiếm khi trùng nhau
        const x = h.bomb ? { n: 'pass', l: 'Chuyền', on: at.pass >= 0, f: () => cmd('pass', at.pass) } : at.vented >= 0 ? { n: 'vent', l: 'Chui lên', on: true, f: () => cmd('vent') } : at.vent ? { n: 'vent', l: M.ventName, on: true, f: () => cmd('vent') } : at.hide ? { n: 'hide', l: at.hide === 2 ? 'Chui ra' : 'Nấp', on: true, f: () => cmd('hide') } : at.lever !== undefined ? { n: 'lever', l: 'Gạt máy', on: !!at.lever, f: () => cmd('lever') } : null
        return x && <PadButton slot="extra" label={tr(x.l)} disabled={!x.on} onChange={(d) => d && x.f()}><Face n={x.n} label={tr(x.l)} /></PadButton>
      })()}
      {at.vents?.length > 0 && <div className="gk-vents">{at.vents.map((k: number) => <button key={k} onClick={() => cmd('vent', k)}>{tr('Tới {0}', tr(M.rooms.find((r) => M.vents[k].x >= r.x && M.vents[k].x < r.x + r.w && M.vents[k].y >= r.y && M.vents[k].y < r.y + r.h)?.name ?? 'Lối đi'))}</button>)}</div>}
      <PadButton slot="map" label={tr('Bản đồ')} className={h.sab ? 'gk-sabbtn' : ''} onChange={(d) => d && setMap(true)}><Face n={h.sab ? 'sab' : 'map'} label={tr(h.sab ? 'Phá' : 'Bản đồ')} /></PadButton>
      {ghost && h.ghost && <>
        <PadButton slot="extra" label={tr('Nghịch')} disabled={h.ghost[0] > 0} onChange={(d) => d && cmd('haunt')}><Face n="abil" label={h.ghost[0] > 0 ? String(h.ghost[0]) : tr('Nghịch')} /></PadButton>
        {h.ghost[1] < 0 && <div className="gk-vents bet"><span>{tr('Đoán phe thắng')}</span>{['Ngỗng', 'Vịt', 'Phe Lẻ'].map((t, i) => <button key={t} onClick={() => cmd('bet', i)}>{tr(t)}</button>)}</div>}
      </>}
      {map && <MapSheet M={M} h={h} dem={options.mode === 'dem'} tasks={tasks} close={() => setMap(false)} cmd={cmd} />}
      {open && game && game !== 'khieng' && <TaskPanel key={task!} game={game} title={task === 100 ? 'Bật lại cầu dao' : task === 101 ? 'Dò lại loa làng' : spotName(task!)} gyro={caps.gyro} done={() => { cmd('done', task!); setTask(null) }} quit={() => { cmd('quit'); setTask(null) }} />}
    </PadArea>
  )
}

/** Bản đồ nhỏ: mình ở đâu, việc ở đâu; vịt phá hoại từ đây. */
function MapSheet({ M, h, dem, tasks, close, cmd }: { M: GameMap; h: any; dem: boolean; tasks: [number, number, number, number, number][]; close(): void; cmd(a: string, v?: number, w?: number): void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const g = ref.current!.getContext('2d')!, k = 12
    g.fillStyle = M.bg === WATER ? '#1c4658' : '#2a2038'; g.fillRect(0, 0, W * k, H * k)
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const t = M.grid[j * W + i]; if (t === WALL || t === WATER) continue; g.fillStyle = t === 3 ? '#7a6248' : t === 4 ? '#5f8a4a' : '#b89a76'; g.fillRect(i * k, j * k, k + 0.5, k + 0.5) }
    g.textAlign = 'center'; g.font = '800 14px "Baloo 2", sans-serif'; g.fillStyle = '#1b1530'; for (const r of M.rooms) g.fillText(tr(r.name), (r.x + r.w / 2) * k, (r.y + r.h / 2) * k)
    const dot = (x: number, y: number, c: string, r = 7) => { g.fillStyle = c; g.strokeStyle = '#1b1530'; g.lineWidth = 3; g.beginPath(); g.arc(x * k, y * k, r, 0, 7); g.fill(); g.stroke() }
    for (const [, sp, , done] of tasks) if (!done) dot(M.spots[sp].x, M.spots[sp].y, '#ffd23e')
    dot(M.table[0], M.table[1], '#fff4dc', 6)
    if (h.sab !== undefined) M.vents.forEach((v) => dot(v.x, v.y, '#c25bff', 5))
    dot(pad.x || h.x, pad.y || h.y, '#22c36b', 10)
  })
  const [sabCd, doorCd] = h.sab ?? [0, 0], rooms = [...new Set(M.doors.map((d) => d.room))]
  return (
    <div className="gk-map" role="dialog" aria-label={tr('Bản đồ')}>
      <canvas ref={ref} width={W * 12} height={H * 12} />
      <div className="gk-side">
        <button onClick={close}>{tr('Đóng')}</button>
        {h.sab && <>
          <b>{sabCd < 0 ? tr('Đang phá') : sabCd > 0 ? tr('Chờ {0}', sabCd) : tr('Phá hoại')}</b>
          {['Cắt điện', 'Hỏng loa', 'Phá lớn'].map((t, i) => <button key={t} className="bad" disabled={sabCd !== 0 || (dem && i > 0)} onClick={() => { cmd('sab', i); close() }}>{tr(t)}</button>)}
          <b>{doorCd > 0 ? tr('Cửa: chờ {0}', doorCd) : tr('Đóng cửa')}</b>
          {rooms.map((r) => <button key={r} disabled={doorCd > 0} onClick={() => { cmd('sab', 3, r); close() }}>{tr(M.rooms[r].name)}</button>)}
        </>}
      </div>
    </div>
  )
}

/** Buổi họp: khai nhanh và bỏ phiếu. Nội dung chung hiện trên TV. */
function Meeting({ h, M, players, me, cmd }: { h: any; M: GameMap; players: ControllerProps['players']; me: ControllerProps['me']; cmd(a: string, v?: number, w?: number, r?: number): void }) {
  const m = h.meet, [pick, setPick] = useState<{ k: number; a: number } | null>(null), [guess, setGuess] = useState(-1)
  useEffect(() => { setPick(null); setGuess(-1) }, [m.sub])
  const out = (i: number) => !!h.w[i]?.[0]
  const others = players.map((p, i) => ({ p, i })).filter((e) => e.i !== h.i && !out(e.i))
  const claim = (k: number, a = -1, r = -1) => { cmd('claim', k, a, r); setPick(null) }
  const need = (k: number) => (k === 0 || k === 5 ? setPick({ k, a: -1 }) : k === 6 ? claim(6) : setPick({ k, a: -2 }))
  const notes = <ul className="gk-notes">{h.info.slice(-3).map(([n, t]: [number, Text]) => <li key={n}>{tr(t)}</li>)}</ul>
  const head = <header><b>{h.ph === 'eject' ? tr('Xem TV') : m.sub === 'talk' ? tr('Khai và cãi') : m.sub === 'vote' ? tr('Bỏ phiếu') : tr('Kiểm phiếu')}</b><span>{m.body >= 0 ? tr('Có con gục ở {0}', tr(m.room)) : tr('{0} gọi họp làng', players[m.by]?.name)}</span><em>{h.ph === 'eject' || m.sub === 'result' ? '' : m.t}</em></header>
  let body: ReactNode
  if (h.ph === 'eject' || m.sub === 'result') body = <div className="gk-center"><p>{tr(m.why)}</p></div>
  else if (!h.alive) body = <div className="gk-center"><Bird c={me.color} h={h.hat} ghost /><p>{tr('Bạn đã gục. Xem và nhớ giữ bí mật nhé')}</p>{h.ghost === undefined && notes}</div>
  else if (guess >= 0) body = <div className="gk-pick"><p>{tr('{0} là vai nào?', players[guess].name)}</p><div>{ROLES.map((r, i) => r.id !== 'ngong' && r.team !== 'd' && <button key={r.id} onClick={() => { cmd('phan', guess, i); setGuess(-1) }}>{tr(r.name)}</button>)}<button onClick={() => setGuess(-1)}>{tr('Thôi')}</button></div></div>
  else if (pick) body = <div className="gk-pick">
    <p>{tr(pick.a === -2 ? 'Nói về con nào?' : pick.k === 5 ? 'Bạn xưng vai gì?' : 'Ở đâu?')}</p>
    <div>{pick.a === -2 ? others.map(({ p, i }) => <button key={i} onClick={() => (pick.k === 1 ? setPick({ k: 1, a: i }) : claim(pick.k, i))}><Bird c={p.color} h={h.w[i][1]} />{p.name}</button>)
      : pick.k === 5 ? ROLES.map((r, i) => r.id !== 'uyen' && <button key={r.id} onClick={() => claim(5, -1, i)}>{tr(r.name)}</button>)
        : M.rooms.map((r, i) => <button key={r.name} onClick={() => claim(pick.k, pick.a, i)}>{tr(r.name)}</button>)}<button onClick={() => setPick(null)}>{tr('Thôi')}</button></div>
  </div>
  else if (m.sub === 'vote') body = <div className="gk-vote">
    {m.voted !== null ? <p className="gk-center">{m.voted < 0 ? tr('Bạn đã bỏ phiếu trắng') : tr('Bạn đã bầu đuổi {0}', players[m.voted]?.name)}</p>
      : <div>{[...others, { p: players[h.i], i: h.i }].map(({ p, i }) => <span key={i} className="gk-cell"><button onClick={() => cmd('vote', i)}><Bird c={p.color} h={h.w[i][1]} />{p.name}</button>{m.uses > 0 && i !== h.i && !h.mates?.includes(i) && <button className="bad" onClick={() => setGuess(i)}>{tr('Phán')}</button>}</span>)}<button className="skip" onClick={() => cmd('vote', -1)}>{tr('Bỏ qua')}</button></div>}
  </div>
  else body = <div className="gk-claims">
    {m.mute ? <p className="gk-center">{tr('Bạn bị khoá mỏ, buổi này không khai được')}</p> : <div>{CLAIMS.map((c, k) => <button key={c} disabled={m.claims <= 0} className={k === 2 ? 'bad' : k === 3 || k === 4 ? 'good' : ''} onClick={() => need(k)}>{tr(c, '…', '…')}</button>)}</div>}
    {notes}
  </div>
  return <div className="gk gk-meet">{head}{body}</div>
}
