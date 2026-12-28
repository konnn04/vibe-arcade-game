import { useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { msg, tr, type ControllerProps, type Text } from '@arcade/sdk'
import { sfx } from '@arcade/sdk/audio'
import { PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { LayoutEdit, MOVE, PadArea, type Slots } from '@arcade/sdk/layout'
import { Notice } from '@arcade/sdk/notice'
import './common.css'
import './controller.css'
import { ICON } from './art'
import { nextTask, pathLen, roomName, taskGoal, urgent, type Goal } from './guide'
import { HAT_LV, MODES, ROLES, TEAM_NAME, type Mode } from './kit'
import { pad } from './local'
import { MAPS, mapNo } from './maps'
import { Meeting } from './meeting'
import { MapView } from './minimap'
import { Bird, CutScene, Ic, MapSheet, ResultCard, Reveal, RoleCard, Sheet, useTips, type Man } from './panels'
import { TaskPanel } from './tasks'
import { Grid } from './world'

/** Nút nào ở yên chỗ nấy suốt trận: việc ở góc, ra tay bên trái nó, tài riêng và báo xác phía trên. */
const SLOTS: Slots = { move: { ...MOVE, x: 32, y: 30, s: 46 }, use: { side: 'r', x: 19, y: 21, s: 33 }, kill: { side: 'r', x: 51, y: 17, s: 26 }, abil: { side: 'r', x: 46, y: 46, s: 26 }, report: { side: 'r', x: 17, y: 51, s: 25 }, extra: { side: 'r', x: 78, y: 15, s: 23 }, sab: { side: 'r', x: 73, y: 41, s: 21 } }
const r2 = (v: number) => Math.round(v * 100) / 100
/** Chỉ dùng khi dời nút: hiện đủ mọi nút để kéo. */
const DEMO = { ph: 'play', i: 0, role: 1, alive: true, love: -1, info: [], x: 23, y: 16, w: [], prog: 0.4, left: -1, tk: [[0, 0, 0, 0, -1]], sab: [0, 0], at: { use: 0, kill: [-1, 0, 20], report: 0, abil: [1, 0, -1, -1, -1, 20], vent: 1 } }

interface Act { slot: string; icon: string; label: string; cls?: string; /** Nút dùng được ngay. */ on: boolean; /** Vì sao chưa dùng được, hiện khi bấm. */ why?: string; cd?: number; max?: number; face?: Man | null; press(): void; /** Vòng đang làm: [khoá, giây]. */ run?: [number, number] | null; text?: ReactNode; aria: string }
function ActButton(a: Act) {
  const cd = a.cd ?? 0
  return (
    <PadButton slot={a.slot} label={a.aria} className={`gk-act ${a.cls ?? ''} ${a.on || a.run ? '' : 'is-off'} ${cd > 0 ? 'cool' : ''}`} onChange={(d) => { if (!d) return; if (a.on) a.press(); else if (a.why) { sfx('empty', 0.4); pad.notice?.toast(a.why, { icon: ICON.warn, ms: 2200 }) } }}>
      <div className="gk-f">
        <svg className="ring" viewBox="0 0 100 100" aria-hidden="true">{cd > 0 && <circle cx="50" cy="50" r="46" pathLength="100" strokeDasharray={`${100 - Math.min(100, (cd / Math.max(1, a.max ?? cd)) * 100)} 100`} />}{a.run && <circle key={a.run[0]} className="run" cx="50" cy="50" r="46" pathLength="100" style={{ animationDuration: a.run[1] + 's' }} />}</svg>
        {cd > 0 ? <strong>{cd}</strong> : a.face ? <Bird m={a.face} /> : <Ic n={a.icon} />}
        {a.text}<span className="tag">{a.label}</span>
      </div>
    </PadButton>
  )
}

export default function GoosePad({ send, hud, me, players, options, caps }: ControllerProps<any>) {
  const inp = useInput({ mx: 0, my: 0, h: -1, n: 0, a: '', v: -1, w: -1, r: -1 }, send), edit = useContext(LayoutEdit), h: any = edit ? DEMO : hud
  const map = mapNo(options.map), M = MAPS[map], mode = ((MODES as string[]).includes(options.mode) ? options.mode : 'co') as Mode
  const men: Man[] = players.map((p, i) => ({ name: p.name, color: p.color, hat: h?.w?.[i]?.[1] ?? 0, out: h?.w?.[i]?.[0] ?? 0 }))
  const cmd = (a: string, v = -1, w = -1, r = -1) => inp.set({ n: inp.cur.n + 1, a, v, w, r }, true)
  const [sheet, setSheet] = useState<'' | 'viec' | 'pha' | 'vai'>(''), [task, setTask] = useState<number | null>(null), [holding, setHolding] = useState(-1), [cut, setCut] = useState<any>(null), [card, setCard] = useState<any>(null)
  pad.hud = h
  const hold = (v: number) => { setHolding(v); inp.set({ h: v }, true) }

  // Mỗi màn có khung riêng nên bộ thông báo đi theo khung đang có mặt
  const box = useCallback((e: HTMLDivElement | null) => { pad.notice?.dispose(); pad.notice = e && new Notice(e, true) }, [])
  useEffect(() => () => { pad.mx = pad.my = 0; pad.hud = null; pad.goal = null; pad.path = [] }, [])
  // Tin riêng, thẻ kết quả, màn gục: mỗi thứ hiện đúng một lần; vào lại giữa trận thì bỏ qua chuyện cũ
  const seen = useRef(-1), newest = Math.max(0, h?.info?.at(-1)?.[0] ?? 0, h?.card?.n ?? 0, h?.cut?.n ?? 0)
  useEffect(() => {
    if (!h || edit) return
    const from = seen.current; seen.current = Math.max(from, newest)
    if (from < 0) return
    for (const [n, t, quiet] of h.info as [number, Text, number][]) if (n > from && !quiet) { pad.notice?.toast(t, { tone: 'gold', icon: ICON.chat, ms: 4200 }); sfx('pickup', 0.35) }
    if (h.card && h.card.n > from) setCard(h.card)
    if (h.cut && h.cut.n > from) {
      if (h.cut.how === 'did') { pad.notice?.big(msg(mode === 'lay' ? 'Đã lây cho {0}!' : 'Đã hạ {0}!', men[h.cut.who]?.name ?? ''), mode === 'lay' ? 'Tản ra tìm con tiếp theo' : mode === 'dem' ? 'Săn tiếp nào' : 'Chạy khỏi đây trước khi có con tới', { tone: 'bad', icon: ICON.kill, ms: 1800 }) } else { setTask(null); setSheet(''); setCard(null); setCut(h.cut) }
    }
  }, [newest, !h])
  useEffect(() => {
    if (h?.ph !== 'play') { setTask(null); setSheet(''); hold(-1); inp.set({ mx: 0, my: 0 }); pad.mx = pad.my = 0 }
    if (h?.ph === 'recap') sfx(h.end?.win ? 'win' : 'lose', 0.7)
    // Đội mũ đã chọn lần trước
    if (h?.ph === 'reveal') try { const v = Number(localStorage.getItem('goose-hat')); if (v > 0 && HAT_LV[v] <= h.lv && v !== h.hat) cmd('hat', v) } catch { /* chế độ ẩn danh */ }
  }, [h?.ph])
  // Máy chính là trọng tài: nó huỷ việc thì tắt bảng
  const accepted = useRef(false)
  useEffect(() => { if (task === null) { accepted.current = false; return } if (h?.doing === task) accepted.current = true; else if (accepted.current) setTask(null) }, [h?.doing, task])
  useEffect(() => { if (holding >= 0 && h?.at && h.at.hold !== holding && !(h.at.pair && h.at.use === holding)) hold(-1) }, [h?.at?.hold, h?.at?.use])

  // ---- Xong việc thì mừng một cái
  const tk: number[][] = h?.tk ?? [], doneN = tk.filter((t) => t[3]).length, steps = tk.reduce((n, t) => n + t[2] + t[3], 0), was = useRef<[number, number] | null>(null)
  useEffect(() => {
    if (!tk.length) return
    const p = was.current; was.current = [doneN, steps]
    if (!p || h.ph !== 'play') return
    if (doneN > p[0]) { if (doneN === tk.length) { pad.notice?.big('Xong hết việc của bạn!', ROLES[h.role].team === 'g' ? 'Giờ đi cùng bạn và để ý con nào lảng vảng' : 'Cứ đi loanh quanh như đang bận nhé', { tone: 'gold', icon: ICON.star, ms: 2400 }); sfx('win', 0.35) } else { pad.notice?.toast(msg('Xong việc! {0}/{1}', doneN, tk.length), { tone: 'good', icon: ICON.ok }); sfx('item', 0.45) } } else if (steps > p[1]) { pad.notice?.toast('Xong nửa đầu, đi tiếp tới chỗ thứ hai', { tone: 'good', icon: ICON.task }); sfx('item', 0.4) }
  }, [doneN, steps, tk.length])

  // ---- Dẫn đường: chuyện khẩn trước, rồi việc mình chọn, rồi việc gần nhất
  const G = useMemo(() => new Grid(M), [M]), [mine, setMine] = useState(-1), auto = useRef(-1)
  const taskKey = tk.map((t) => t.join()).join('|') + (h?.sp ?? '')
  useEffect(() => { if (mine >= 0 && (!tk[mine] || tk[mine][3])) setMine(-1); if (h?.x !== undefined) auto.current = nextTask(M, h, (x, y) => (h.alive ? pathLen(h.x, h.y, G.path(h.x, h.y, x, y)) : Math.hypot(x - h.x, y - h.y))) }, [taskKey])
  const playing = h?.ph === 'play' && h.x !== undefined
  let goal: Goal | null = playing ? urgent(M, h, h.x, h.y) : null
  if (playing && !goal) { goal = (mine >= 0 && taskGoal(M, h, mine)) || taskGoal(M, h, auto.current); if (!goal && tk.length) { const i = tk.findIndex((t) => !t[3]); if (i >= 0) goal = taskGoal(M, h, i) } }
  pad.goal = goal
  const [far, setFar] = useState(-1)
  useEffect(() => { const t = setInterval(() => setFar(pad.goal && pad.dist >= 0 ? Math.round(pad.dist) : -1), 250); return () => clearInterval(t) }, [])

  const at = h?.at ?? {}, role = ROLES[h?.role ?? 0], ghost = !!h && !h.alive, kill = at.kill, abil = at.abil, duck = role.team === 'd', vented = at.vented >= 0
  const tips = useTips([
    ['di', playing && !ghost, 'Kéo cần trái để đi, theo vệt vàng tới chỗ làm việc'],
    ['viec', playing && !ghost && at.use !== undefined, 'Tới nơi rồi! Bấm nút xanh to ở góc phải để làm việc này'],
    ['ban', playing && !ghost, 'Bản đồ nhỏ ở góc phải. Chạm vào để xem bản đồ lớn và chọn việc khác'],
    ['vai', playing && !ghost, 'Quên vai của mình? Chạm vào tên vai ở góc trái để đọc lại'],
    ['xac', playing && at.report !== undefined, duck ? 'Có con gục ở đây. Bạn cũng được báo, nhiều khi báo trước lại đỡ bị nghi' : 'Có con gục! Bấm Báo để gọi cả làng về họp'],
    ['ha', playing && kill?.[0] >= 0 && kill[1] <= 0, mode === 'lay' ? 'Bấm Lây để con trong vòng đỏ nhiễm cúm' : 'Con trong vòng đỏ đang đủ gần. Nhìn quanh không có ai rồi hãy bấm Hạ'],
    ['tai', playing && abil?.[0] === 1 && abil[1] <= 0, 'Tài riêng dùng được rồi. Bấm nút tím và đứng gần con trong vòng tím cho tới khi vòng chạy đầy'],
    ['tat', playing && !!at.vent, 'Đây là đường tắt. Chui xuống rồi chọn nơi muốn trồi lên, đừng để con nào thấy'],
    ['nap', playing && at.hide === 1, 'Bụi này nấp được. Con khác phải tới sát bên mới thấy bạn'],
    ['pha', playing && duck && h.sab?.[0] === 0, 'Bấm Phá để cắt điện, làm hỏng loa hoặc khoá cửa. Ngỗng sẽ bỏ việc đi sửa'],
    ['hop', playing && at.call === 1, 'Đứng cạnh bàn này thì gõ kẻng gọi họp được, mỗi con chỉ một lần cả ván'],
    ['ma', playing && ghost && !cut, 'Hồn ma bay xuyên tường. Cứ làm nốt việc, vẫn tính cho phe của bạn'],
  ])

  if (!h) return <div className="gk gk-wait"><p>{tr('Nhìn lên màn hình chính')}</p></div>
  const self: Man = { ...(men[h.i] ?? { name: me.name, out: 0 }), color: me.color, hat: h.w?.[h.i]?.[1] ?? h.hat ?? 0 }, mates: number[] = h.mates ?? []
  const team = h.love >= 0 ? tr('Bạn thương {0}. Một con gục thì con kia cũng gục', men[h.love]?.name) : mates.length ? tr('Đồng bọn: {0}', mates.map((i) => men[i]?.name).join(', ')) : ''
  const over = <>{cut && <CutScene key={cut.n} cut={cut} me={self} foe={cut.who >= 0 ? men[cut.who] : null} h={h} mode={mode} cmd={cmd} close={() => setCut(null)} />}<div ref={box} className="gk-notice" /></>

  if (h.ph === 'reveal') return <div className="gk"><Reveal h={h} mode={mode} m={self} team={team} cmd={cmd} />{over}</div>
  if ((h.ph === 'meet' || h.ph === 'eject') && h.meet) return <div className="gk"><Meeting h={h} map={map} men={men} cmd={cmd} />{over}</div>
  if (h.ph === 'recap' || h.ph === 'over') { const e = h.end; return <div className="gk"><div className={`gk-screen gk-end ${e?.win ? 'win' : ''}`}>
    <div className="gk-end-l"><Bird m={self} /><h1>{tr(e?.win ? 'Bạn thắng!' : 'Bạn thua rồi')}</h1><p>{e && tr(e.why)}</p><p className="gold">{tr('{0}: {1} điểm', tr(role.name), e?.pts ?? 0)}</p><p>{tr('Xem lại cả ván trên TV')}</p></div>
    <ul>{men.map((p, i) => e?.roles && <li key={i} className={e.names.includes(i) ? 'win' : ''}><Bird m={p} /><span><b>{p.name}</b><small className={'t' + ROLES[e.roles[i]].team}>{tr(ROLES[e.roles[i]].name)}</small></span></li>)}</ul></div>{over}</div> }

  // ---- Nút to theo chỗ đang đứng
  const spot = (i: number) => M.spots[i]?.name ?? '', partner = at.pair ? M.pairs.find((p) => p.includes(at.use))?.find((x) => x !== at.use) : undefined
  const use = at.fix !== undefined ? { i: 'use', l: at.fix === 100 ? 'Bật lại cầu dao' : 'Dò lại loa làng', c: 'red', f: () => { cmd('fix'); setTask(at.fix) } }
    : at.hold !== undefined ? { i: 'hold', l: holding === at.hold ? 'Đang giữ chốt' : 'Giữ chốt', c: 'red', f: () => hold(holding === at.hold ? -1 : at.hold) }
      : at.pair ? { i: 'hold', l: holding === at.use ? 'Đang giữ, chờ bạn' : spot(at.use), c: '', f: () => hold(holding === at.use ? -1 : at.use) }
        : at.use !== undefined ? { i: 'use', l: spot(at.use), c: '', f: () => { cmd('use', at.use); setTask(at.use) } }
          : at.call !== undefined && !ghost ? { i: 'call', l: 'Gọi họp', c: '', f: () => cmd('call') } : null
  const useOn = !!use && !(use.i === 'call' && !at.call), low = (t: string) => tr(t).toLowerCase()
  const why = !use ? (goal ? 'Tới chỗ có dấu vàng rồi bấm nút này' : 'Ở đây không có việc gì để làm') : h.sb?.[0] === 'nguy' ? 'Đang nguy cấp, cứu làng trước rồi mới họp được' : 'Chưa gọi họp được: đợi thêm một chút, hoặc bạn đã gọi rồi'
  const killW = mode === 'lay' ? 'Lây' : 'Hạ', need = abil && (role.aim ? tr('Lại gần một con để {0}', low(role.act!)) : role.id === 'thoong' ? tr('Có chỗ hỏng thì mới dùng được') : tr('Tới chỗ có con gục mới dùng được'))
  const x = h.bomb ? { n: 'pass', l: 'Chuyền pháo', on: at.pass >= 0, w: 'Lại gần một con để chuyền pháo', f: () => cmd('pass', at.pass), m: at.pass >= 0 ? men[at.pass] : null, t: at.pass >= 0 ? tr('Chuyền {0}', men[at.pass]?.name) : '' }
    : vented ? { n: 'up', l: 'Chui lên', on: true, f: () => cmd('vent') } : at.vent ? { n: 'vent', l: M.ventName, on: true, f: () => cmd('vent') } : at.hide ? { n: 'hide', l: at.hide === 2 ? 'Chui ra' : 'Nấp', on: true, f: () => cmd('hide') } : at.lever !== undefined ? { n: 'lever', l: 'Gạt máy', on: !!at.lever, w: 'Máy vò chè còn nóng, đợi một lát', f: () => cmd('lever') } : null
  const cast = h.cast, sb = h.sb
  const hint = h.bomb ? '' : h.vis?.[3] ? tr('Choáng rồi, đợi một chút') : h.vis?.[2] ? tr('Bùn đầy mắt! Chỉ thấy được sát bên') : cast ? tr('Đứng gần {0} tới khi vòng đầy', men[cast[1]]?.name) : vented ? tr('Đang ở dưới đường tắt. Chọn nơi trồi lên') : h.vis?.[0] ? tr('Đang nấp. Đứng yên thì khó ai thấy') : holding >= 0 && holding < 100 ? (at.wait ? tr('Giữ yên, sắp xong rồi') : tr('Cần một con nữa ở {0}', partner !== undefined ? tr(roomName(M, M.spots[partner].x, M.spots[partner].y)) : ''))
    : holding >= 100 ? tr('Giữ yên! Cần một con nữa giữ chốt kia') : h.near > 1 ? tr('Thợ săn ở rất gần, chạy hoặc nấp đi!') : h.vis?.[1] >= 0 ? tr('Bạn đang giả làm {0}', men[h.vis[1]]?.name) : h.arrow !== undefined ? (h.arrow === null ? tr('Mất dấu một lúc') : tr('Mũi tên cam chỉ con bạn đang lần dấu')) : kill && kill[1] <= 0 && kill[0] < 0 ? tr('Lại gần một con để {0}', low(killW)) : abil && abil[1] <= 0 && !abil[0] && abil[2] !== 0 && role.aim ? need : ''
  const game = task === 100 ? 'congtac' : task === 101 ? 'do' : task !== null ? M.spots[task]?.g : null
  const track = sb && !duck && !ghost ? { t: tr(sb[0] === 'nguy' ? M.crisisName : sb[0] === 'den' ? 'Mất điện! Bật lại cầu dao' : 'Loa hỏng! Dò lại sóng'), c: sb[1] } : null
  return (
    <div className="gk">
      <PadArea id="goose2" slots={SLOTS} className={ghost ? 'ghost' : ''}>
        <Stick slot="move" label={tr('Di chuyển')} onMove={(mx, my) => { pad.mx = r2(mx); pad.my = r2(my); inp.set({ mx: pad.mx, my: pad.my }, !mx && !my) }} />
        <div className="gk-left">
          <button className={`gk-chip t${role.team}`} aria-label={tr('Xem lại vai của bạn')} onClick={() => setSheet('vai')}><Bird m={self} ghost={ghost} /><span><b>{tr(role.name)}</b><small>{ghost ? tr('Hồn ma') : tr(TEAM_NAME[role.team])}</small></span></button>
          <button className={`gk-goal ${track ? 'red' : ''}`} aria-label={tr('Xem mọi việc')} onClick={() => setSheet('viec')}>
            <Ic n={track ? 'warn' : !goal ? 'ok' : goal.kind === 2 ? 'hold' : 'task'} />
            <span><b>{track ? track.t : goal ? tr(goal.name) : tr(tk.length ? 'Xong hết việc!' : 'Quên mất việc rồi')}</b>
              <small>{goal ? (holding >= 100 ? tr('Giữ yên, chờ con thứ hai') : far >= 0 && far <= 1 ? tr('Tới nơi rồi, bấm nút {0}', tr(track ? 'đỏ' : 'xanh')) : `${tr(goal.room)}${far >= 0 ? ` · ${far} m` : ''}${goal.kind === 2 ? ' · ' + tr('cần hai con') : ''}`) : tr(tk.length ? 'Để ý con nào lảng vảng' : duck ? 'Loa hỏng, cứ đi loanh quanh' : 'Loa làng đang hỏng')}</small></span>
            <em>{track ? (track.c >= 0 ? track.c : '') : tk.length ? `${doneN}/${tk.length}` : ''}</em>
          </button>
        </div>
        <button className="gk-mini" aria-label={tr('Mở bản đồ lớn')} onClick={() => setSheet('viec')}>
          <MapView map={map} mode={mode} goal={goal} /><small>{tr(h.x !== undefined ? roomName(M, h.x, h.y) : '')}</small>
          <span className="gk-bar"><i style={{ width: `${Math.max(0, h.prog ?? 0) * 100}%` }} /><b>{h.left >= 0 ? tr('Còn {0} giây', h.left) : h.prog < 0 ? tr('Loa hỏng') : tr('Việc làng {0}%', Math.round((h.prog ?? 0) * 100))}</b></span>
        </button>
        {h.near > 0 && <div className={`gk-near n${h.near}`} />}
        {h.bomb && <div className="gk-bomb"><Ic n="phaotep" /><b>{h.bomb}</b><span>{tr('Pháo trong túi! Chuyền cho con khác mau')}</span></div>}
        {card ? <ResultCard card={card} who={men[card.who] ?? self} close={() => setCard(null)} /> : (!edit && !h.bomb && !vented && !cut && tips) || (hint && <p className="gk-hint">{hint}</p>)}

        {vented ? <>{(at.vents ?? []).slice(0, 4).map((k: number, n: number) => <ActButton key={k} slot={['use', 'kill', 'abil', 'report'][n]} icon="vent" cls="gk-hole" on aria={tr('Tới {0}', tr(roomName(M, M.vents[k].x, M.vents[k].y)))} label={tr(roomName(M, M.vents[k].x, M.vents[k].y))} press={() => { cmd('vent', k); sfx('swish', 0.3) }} />)}</> : <>
          <ActButton slot="use" cls={`gk-main ${use?.c ?? ''} ${holding >= 0 ? 'held' : ''}`} icon={use?.i ?? 'use'} on={useOn} why={why} aria={tr(use?.l ?? 'Làm việc')} label="" text={<span className="in">{tr(use?.l ?? 'Làm việc')}</span>} run={at.pair && at.wait && holding >= 0 ? [holding, 2.5] : null} press={() => use!.f()} />
          {!ghost && kill && <ActButton slot="kill" cls="gk-kill" icon="kill" face={kill[1] <= 0 && kill[0] >= 0 ? men[kill[0]] : null} cd={kill[1]} max={kill[2]} on={kill[0] >= 0 && kill[1] <= 0} why={kill[1] > 0 ? tr('Phải chờ thêm {0} giây', kill[1]) : tr('Lại gần một con để {0}', low(killW))} aria={tr(killW)} label={kill[1] <= 0 && kill[0] >= 0 ? `${tr(killW)} ${men[kill[0]]?.name ?? ''}` : tr(killW)} press={() => cmd('kill', kill[0])} />}
          {!ghost && at.report !== undefined && <ActButton slot="report" cls="gk-report" icon="report" on aria={tr('Báo')} label={edit ? tr('Báo') : tr('Báo {0}', men[at.report]?.name ?? '')} press={() => cmd('report')} />}
          {!ghost && abil && <ActButton slot="abil" cls="gk-abil" icon={role.id} face={abil[1] <= 0 ? men[cast ? cast[1] : abil[4] >= 0 ? abil[4] : abil[3]] : null} cd={cast ? 0 : abil[1]} max={abil[5]} on={!!abil[0] && abil[1] <= 0 && abil[2] !== 0 && !cast} run={cast ? [cast[0], cast[2]] : null}
            why={abil[2] === 0 ? 'Bạn đã dùng hết lượt của tài này' : abil[1] > 0 ? tr('Phải chờ thêm {0} giây', abil[1]) : need} aria={tr(role.act!)} label={abil[4] >= 0 ? tr('Giả {0}', men[abil[4]]?.name) : `${tr(role.act!)}${abil[1] <= 0 && (cast || abil[3] >= 0) ? ' ' + (men[cast ? cast[1] : abil[3]]?.name ?? '') : ''}${abil[2] >= 0 ? ` ×${abil[2]}` : ''}`} press={() => { cmd('abil', abil[3]); sfx('click', 0.4) }} />}
        </>}
        {!ghost && x && <ActButton slot="extra" cls={h.bomb ? 'gk-kill' : ''} icon={x.n} face={(x as any).m} on={x.on} why={(x as any).w} aria={tr(x.l)} label={(x as any).t || tr(x.l)} press={x.f} />}
        {ghost && h.ghost && <ActButton slot="extra" cls="gk-abil" icon="ghost" cd={h.ghost[0]} max={20} on={h.ghost[0] <= 0 && !!h.w[h.i][0]} why={h.w[h.i][0] ? tr('Phải chờ thêm {0} giây', h.ghost[0]) : 'Cả làng chưa biết bạn gục. Đợi có con báo xác rồi hãy nghịch'} aria={tr('Nghịch')} label={tr('Nghịch')} press={() => { cmd('haunt'); pad.notice?.toast('Bạn vừa trêu cả làng, nhìn TV mà xem', { icon: ICON.ghost }) }} />}
        {h.sab && !vented && <ActButton slot="sab" cls="gk-sab" icon="sab" cd={Math.max(0, h.sab[0])} max={28} on aria={tr('Phá')} label={tr('Phá')} press={() => setSheet('pha')} />}
      </PadArea>
      {(sheet === 'viec' || sheet === 'pha') && <MapSheet map={map} mode={mode} h={h} goal={goal} tab={sheet} pick={(i) => { setMine(i); sfx('click') }} close={() => setSheet('')} cmd={cmd} />}
      {sheet === 'vai' && <Sheet className="gk-mine" title={tr('Vai bí mật của bạn')} close={() => setSheet('')}><RoleCard role={h.role} mode={mode} m={self} team={team} ghost={ghost} />{ghost && <p className="gold">{tr('Bạn là hồn ma: làm nốt việc, bấm Nghịch để trêu, đừng mách ai')}</p>}</Sheet>}
      {task !== null && game && game !== 'khieng' && <TaskPanel key={task} game={game} title={task === 100 ? 'Bật lại cầu dao' : task === 101 ? 'Dò lại loa làng' : spot(task)} gyro={caps.gyro} done={() => { cmd('done', task); setTask(null) }} quit={() => { cmd('quit'); setTask(null) }} />}
      {over}
    </div>
  )
}
