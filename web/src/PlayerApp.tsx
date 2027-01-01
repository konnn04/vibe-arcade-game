import { TossButton } from './Toss'
import { AudioButton } from './AudioButton'
import { useEffect, useRef, useState, useSyncExternalStore, type ComponentType } from 'react'
import { getLang, setLang, tr, type Caps, type ControllerProps } from '@arcade/sdk'
import { getMuted, sfx, subscribeAudio, unlockAudio } from '@arcade/sdk/audio'
import { buzz, FullButton, LangButton } from '@arcade/sdk/controls'
import { LayoutEdit } from '@arcade/sdk/layout'
import { COLORS, getInfo, getRooms, Net, type RoomState } from './net'
import { LookPicker, PetPic } from './Look'
import { FpsMeter, GfxButton } from './GfxPanel'
import { Ico } from './Ico'
import { controlOption, gameById, known, learn, loadPad, loadScreen } from './registry'
import { Feedback, Version } from './Feedback'
import { useScreenWakeLock } from './wakeLock'
import { RemoteStage } from './RemoteStage'
import { Clip, GuideButton, OptionRows } from './Settings'
import { TeamBoard } from './TeamBoard'
import { AfterMatch, ERRORS, GameList, PauseMenu, Ranking, ReadyList } from './ui'

const q = new URLSearchParams(location.search)
export const isPhone = () => q.has('dev') || (navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches)
const load = (k: string) => { try { return localStorage.getItem('pad-' + k) ?? '' } catch { return '' } }
const save = (k: string, v: string) => { try { localStorage.setItem('pad-' + k, v) } catch { /* chế độ ẩn danh */ } }

// Chuyển từ http sang https là đổi origin, nên mang danh tính theo phần # (không gửi lên mạng).
if (location.hash.length > 1) {
  const h = new URLSearchParams(location.hash.slice(1))
  if (h.get('n')) save('name', h.get('n')!)
  if (h.get('t')) save('token-' + q.get('room'), h.get('t')!)
  if (h.get('l') === 'vi' || h.get('l') === 'en') setLang(h.get('l') as 'vi' | 'en')
  history.replaceState(null, '', location.pathname + location.search)
}

/** Link vào lại phòng này bằng https, giữ nguyên tên và chỗ ngồi. Đang ở https rồi thì rỗng. */
function useSecure(room: string) {
  const [port, set] = useState(0)
  useEffect(() => { if (!window.isSecureContext) getInfo().then((i) => set(i.httpsPort ?? 0)).catch(() => {}) }, [])
  return (name: string) => (port ? `https://${location.hostname}:${port}/?room=${room}${q.has('dev') ? '&dev=1' : ''}#${new URLSearchParams({ l: getLang(), n: name, t: load('token-' + room) })}` : '')
}
/** Chờ một mẫu cảm biến thật, vì nhiều máy có API nhưng không có con quay. */
function probeGyro(ms = 900): Promise<boolean> {
  return new Promise((res) => {
    const done = (v: boolean) => { removeEventListener('deviceorientation', h); clearTimeout(t); res(v) }
    const h = (e: DeviceOrientationEvent) => { if (e.beta !== null && e.gamma !== null) done(true) }
    const t = setTimeout(() => done(false), ms)
    addEventListener('deviceorientation', h)
  })
}
async function askGyro(): Promise<boolean> {
  if (!window.isSecureContext || typeof DeviceOrientationEvent === 'undefined') return false
  const D = DeviceOrientationEvent as any
  if (D.requestPermission) { try { if ((await D.requestPermission()) !== 'granted') return false } catch { return false } }
  return probeGyro()
}

export function PlayerApp({ back }: { back(): void }) {
  const [room, setRoom] = useState((q.get('room') ?? '').toUpperCase())
  const [net, setNet] = useState<Net | null>(null)
  const [caps, setCaps] = useState<Caps | null>(null)
  if (!isPhone()) return (
    <main className="landing"><h1>{tr('Cần điện thoại')}</h1><p className="lead">{tr('Tay cầm chỉ chạy trên điện thoại cảm ứng. Hãy dùng máy này làm màn hình rồi quét mã QR bằng điện thoại.')}</p><button className="big" onClick={back}>{tr('Chọn lại')}</button></main>
  )
  if (!room) return <PickRoom back={back} pick={setRoom} />
  if (!net || !caps) return <Join room={room} back={() => { setRoom(''); if (q.has('room')) back() }} go={(n, c) => { setCaps(c); setNet(n) }} />
  return <Pad net={net} caps={caps} exit={(all) => { net.stop(); setNet(null); if (all) setRoom('') }} />
}

function PickRoom({ back, pick }: { back(): void; pick(c: string): void }) {
  const [rooms, setRooms] = useState<{ code: string; players: number }[]>([])
  const [code, setCode] = useState('')
  useEffect(() => { const f = () => getRooms().then(setRooms).catch(() => {}); f(); const t = setInterval(f, 2000); return () => clearInterval(t) }, [])
  return (
    <main className="landing">
      <button className="back" onClick={back}>{tr('← Quay lại')}</button>
      <h1>{tr('Vào phòng')}</h1>
      <form onSubmit={(e) => { e.preventDefault(); if (code.length === 4) pick(code) }}>
        <label htmlFor="code">{tr('Mã 4 chữ trên màn hình')}</label>
        <input id="code" className="codebox" value={code} maxLength={4} autoCapitalize="characters" autoComplete="off" onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} />
        <button className="big" disabled={code.length !== 4}>{tr('Vào')}</button>
      </form>
      {rooms.length > 0 && <div className="roomlist">{rooms.map((r) => <button key={r.code} onClick={() => pick(r.code)}><b>{r.code}</b><span>{tr('{0} người chơi', r.players)}</span></button>)}</div>}
    </main>
  )
}

function Join({ room, back, go }: { room: string; back(): void; go(n: Net, c: Caps): void }) {
  const muted = useSyncExternalStore(subscribeAudio, getMuted)
  const [name, setName] = useState(load('name'))
  const [busy, setBusy] = useState(false)
  const https = useSecure(room)(name)
  const secure = window.isSecureContext
  const touch = navigator.maxTouchPoints > 0
  const vib = 'vibrate' in navigator
  const join = async () => {
    setBusy(true)
    const nm = name.trim()
    save('name', nm)
    unlockAudio()
    sfx('pickup')
    buzz(60)
    // Xin quyền cảm biến trước: iOS đòi phải nằm ngay trong cú chạm.
    const gyro = await askGyro()
    if (!q.has('dev')) await document.documentElement.requestFullscreen?.().catch(() => {})
    const caps = { touch, gyro, vibrate: vib, audio: true }
    go(new Net({ role: 'player', room, name: nm, caps }, load('token-' + room)), caps)
  }
  const Row = ({ ok, label, text }: { ok: boolean | null; label: string; text: string }) => <li className={ok === null ? 'ask' : ok ? 'ok' : 'no'}><b>{tr(label)}</b><span>{tr(text)}</span></li>
  return (
    <main className="landing join-form">
      <button className="back" onClick={back}>{tr('← Quay lại')}</button>
      <h1>{tr('Phòng {0}', room)}</h1>
      <form onSubmit={(e) => { e.preventDefault(); void join() }}>
        <label htmlFor="nm">{tr('Tên của bạn')}</label>
        <input id="nm" value={name} maxLength={14} placeholder={tr('Ví dụ: Tí')} autoComplete="off" onChange={(e) => setName(e.target.value)} />
        <ul className="caps" aria-label={tr('Kiểm tra thiết bị')}>
          <Row ok={touch} label="Cảm ứng" text={touch ? 'Dùng được' : 'Không có'} />
          <Row ok={vib} label="Rung" text={vib ? 'Dùng được' : 'Trình duyệt này không hỗ trợ'} />
          <Row ok={!(muted.music && muted.effects)} label="Loa tay cầm" text={muted.music && muted.effects ? 'Tắt' : muted.music ? 'Hiệu ứng âm thanh' : muted.effects ? 'Nhạc nền' : 'Bật'} />
          <Row ok={secure ? null : false} label="Nghiêng máy" text={secure ? 'Kiểm tra khi vào phòng' : 'Cần mở bằng kết nối bảo mật'} />
        </ul>
        <button className="big" disabled={busy}>{!busy && <Ico n="start" />}{tr(busy ? 'Đang kiểm tra…' : 'Vào chơi')}</button>
      </form>
      <div className="veil-ic"><AudioButton /><LangButton /></div>
      {https && <details className="tilt"><summary>{tr('Tôi muốn lái bằng cách nghiêng máy')}</summary>
        <p>{tr('Trình duyệt sẽ báo kết nối không riêng tư, vì chứng chỉ do chính máy chủ trong nhà bạn tạo ra. Chọn “Nâng cao”, rồi “Tiếp tục truy cập”.')}</p>
        <a className="button" href={https}>{tr('Mở kết nối bảo mật')}</a></details>}
    </main>
  )
}

function Pad({ net, caps, exit }: { net: Net; caps: Caps; exit(all: boolean): void }) {
  useScreenWakeLock()
  const s = useSyncExternalStore(net.subscribe, net.get)
  const st = s.state
  const [hud, setHud] = useState<any>(null)
  const [menu, setMenu] = useState(false)
  const [edit, setEdit] = useState(false)
  const [look, setLook] = useState(() => !load('look') && !q.has('dev'))
  const wished = useRef(false)
  useEffect(() => { if (s.me) save('token-' + s.room, net.token) }, [s.me])
  useEffect(() => {
    net.onMsg = (_f, d) => {
      if (d?.k === 'hud') setHud(d.d)
      if (d?.k === 'fx') { if (d.v) buzz(d.v); if (d.s) sfx(d.s, 0.8) }
    }
  }, [net])
  const mine = s.me ? st?.looks?.[s.me.id] : undefined
  const wear = (v: unknown) => net.send('host', { k: 'look', v })
  // Lần đầu vào phòng thì xin lại con thú và màu đã dùng lần trước
  useEffect(() => { if (!mine) return; if (wished.current) { save('look', JSON.stringify(mine)); return } wished.current = true; try { const w = JSON.parse(load('look')); wear({ p: w.p }); wear({ c: w.c }) } catch { /* chưa từng chọn */ } }, [mine?.p, mine?.c])
  useEffect(() => { setHud(null) }, [st?.round])
  useEffect(() => { setMenu(false) }, [st?.phase])
  useEffect(() => { if (st?.phase !== 'menu' && st?.phase !== 'paused') setEdit(false) }, [st?.phase, st?.game])
  // Nạp trước tay cầm ngay khi phòng mở game, để bấm Bắt đầu là vào nhanh.
  useEffect(() => { if (st?.game && (st.phase === 'opening' || st.phase === 'menu')) { loadPad(st.game).catch(() => {}); if (gameById(st.game)?.phoneView(st.options)) loadScreen(st.game).catch(() => {}) } }, [st?.game, st?.phase, st?.options])
  // Bấm nút nào trên điện thoại cũng có tiếng; nút trong trận thì để game tự lo. Mở lại loa luôn, vì máy hay tắt tiếng khi khoá màn hình.
  useEffect(() => { const h = (e: Event) => { const t = (e.target as Element | null)?.closest?.('button, a, summary, select, label'); if (!t || (t.closest('.controller') && !t.closest('.veil'))) return; unlockAudio(); sfx('click', 0.9) }; document.addEventListener('click', h, true); return () => document.removeEventListener('click', h, true) }, [])
  useEffect(() => { const h = (e: Event) => e.preventDefault(); addEventListener('contextmenu', h); return () => removeEventListener('contextmenu', h) }, [])

  if (s.status === 'failed') return <main className="landing"><h1>{tr('Đã ngắt kết nối')}</h1><p className="lead">{tr(ERRORS[s.error ?? ''] ?? 'Có lỗi xảy ra.')}</p><button className="big" onClick={() => exit(s.error === 'no_room')}>{tr(s.error === 'no_room' ? 'Nhập mã khác' : 'Vào lại')}</button></main>

  const nav = (a: string, v?: unknown) => { if (a !== 'aim') buzz(10); net.send('host', { k: 'nav', a, v }) }
  const meIn = st?.players.find((p) => p.id === s.me?.id)
  const secure = useSecure(s.room)(load('name'))
  const leader = !!s.me && st?.leader === s.me.id
  const hostOn = s.members.some((m) => m.host && m.online)
  const g = gameById(st?.game ?? null)
  const color = COLORS[mine?.c ?? s.me?.slot ?? 0]
  const active = !!st && !!meIn && ['loading', 'playing', 'paused'].includes(st.phase)
  const gfxBtn = <GfxButton tv={leader && st?.gfx ? { g: st.gfx, set: (v) => net.send('host', { k: 'nav', a: 'gfx', v }) } : undefined} />
  let body
  if (!st || !s.me) body = <main className="landing"><div className="spin" /><h1>{tr('Đang vào phòng')}</h1></main>
  else if (active && g) body = <Controller net={net} st={st} hud={hud} caps={caps} me={meIn!} secure={secure} />
  else {
    const quit = () => { net.leave(); exit(true) }
    const top = <header className="ph-top" style={{ background: color }}>{mine && <button className="ph-pet" aria-label={tr('Đổi nhân vật')} onClick={() => setLook(true)}><PetPic look={mine} /></button>}<b>{s.members.find((m) => m.id === s.me!.id)?.name || `P${s.me.slot + 1}`}</b><span>{s.room}<small> · {s.ping} ms{caps.gyro ? ' · ' + tr('có nghiêng') : ''}</small></span><AudioButton />{gfxBtn}<FullButton /><LangButton /><button className="ph-x" aria-label={tr('Rời phòng')} onClick={quit}>×</button></header>
    const individual = g && controlOption(g, st.options)
    const controls = individual && <div className="ph-control">
      <b>{tr('Kiểu nút của bạn')}</b>
      <div>{individual.choices.filter((c) => c.value !== individual.individual).map((c) =>
        <button key={c.value} disabled={c.locked?.(st.save)} aria-pressed={(st.controls?.[s.me!.id] ?? individual.default) === c.value}
          onClick={() => { buzz(10); net.send('host', { k: 'control', game: g.id, v: c.value }) }}>{tr(c.label)}</button>)}</div>
    </div>
    const ready = !!st.rsvp?.includes(s.me.id)
    const fix = g?.pad && <button className="k-pad" onClick={() => setEdit(true)}><Ico n="pad" />{tr('Chỉnh nút')}</button>
    const how = g && <ul className="howto">{g.howto.map((h) => <li key={h}>{tr(h)}</li>)}</ul>
    const camera = g?.cam?.(st.options) && secure && <p className="ph-cam"><span>{tr('Ván này chơi bằng cam. Mở kết nối bảo mật trước để được bật cam.')}</span><a className="button" href={secure}>{tr('Mở kết nối bảo mật')}</a></p>
    const note = st.note && <p className="note">{tr(st.note)}</p>
    if (st.phase === 'results' && meIn) body = <main className="ph two">{top}<div className="ph-foot"><h1>{st.result && tr(st.result.title)}</h1>{leader ? <>{note}<AfterMatch st={st} nav={nav} /></> : <p>{tr('Chờ trưởng phòng chọn ván tiếp theo.')}</p>}</div><div className="ph-body"><Ranking st={st} me={s.me.id} /></div></main>
    else if (st.phase === 'menu' && g) body = <main className="ph two">{top}<div className="ph-foot"><h1>{tr(g.title)}</h1>{controls}{camera}{note}<ReadyList st={st} members={s.members} />{leader ? <div className="acts"><button className="big" onClick={() => nav('start', st.go ? 'now' : undefined)}><Ico n="start" />{tr(st.go ? 'Vào luôn' : 'Bắt đầu')}</button><button className="k-swap" onClick={() => nav('lobby')}><Ico n="swap" />{tr('Đổi game')}</button><GuideButton id={g.id} />{fix}</div> : <><div className="acts"><button className={'big' + (ready ? ' is-set' : '')} aria-pressed={ready} onClick={() => { buzz(15); net.send('host', { k: 'rsvp', v: !ready }) }}><Ico n={ready ? 'ok' : 'start'} />{tr(ready ? 'Đã sẵn sàng' : 'Sẵn sàng')}</button><GuideButton id={g.id} />{fix}</div></>}</div><div className="ph-body"><TeamBoard st={st} members={s.members} me={s.me.id} leader={leader} send={(d) => { buzz(10); net.send('host', d) }} /><OptionRows st={st} nav={leader ? nav : undefined} />{how}</div></main>
    else if (st.phase === 'lobby' || (!g && leader)) body = <main className="ph">{top}<div className="ph-body"><h2>{tr('Chọn game')}</h2>{note}{!leader && <p className="ph-hint">{tr('Trưởng phòng mở game. Bạn thích game nào thì gửi yêu cầu.')}</p>}<GameList st={st} members={s.members} nav={nav} want={leader ? undefined : { mine: st.wants?.[s.me.id], send: (v) => { buzz(15); net.send('host', { k: 'want', v }) } }} /></div></main>
    else body = <main className="ph">{top}<div className="ph-body mid">{st.phase === 'opening' && g ? <><h1>{tr(g.title)}</h1><Clip id={g.id} /><p className="opening"><span className="spin" />{tr('Đang mở game…')}</p></> : <p className="lead">{tr(!g ? 'Trưởng phòng đang chọn game.' : 'Trận đang diễn ra. Bạn sẽ vào chơi ở ván sau.')}</p>}</div></main>
  }
  return (
    <div className="padroot" style={{ ['--me' as any]: color }}>
      {body}
      {active && <Version />}
      {active && <FpsMeter />}
      {st && meIn && (active || st.phase === 'results') && <Feedback key={st.round} net={net} st={st} />}
      {active && st!.phase === 'playing' && <button className="menu-btn" aria-label={tr('Tạm dừng')} onClick={() => (leader ? nav('pause') : setMenu(true))}><i /><i /></button>}
      {active && st!.phase === 'playing' && <PadFull />}
      {active && st!.phase === 'playing' && g?.toss && <TossButton st={st!} me={s.me!.id} send={(d) => net.send('host', d)} />}
      {menu && <div className="veil"><div className="veil-in"><h1>{tr('Tuỳ chọn')}</h1><p className="lead">{tr('Chỉ trưởng phòng mới tạm dừng được trận.')}</p><div className="veil-ic"><AudioButton />{gfxBtn}<FullButton /></div><div className="acts"><button className="big" onClick={() => setMenu(false)}><Ico n="play" />{tr('Chơi tiếp')}</button>{g && <GuideButton id={g.id} />}{g?.pad && <button className="k-pad" onClick={() => { setMenu(false); setEdit(true) }}><Ico n="pad" />{tr('Chỉnh nút')}</button>}<button className="k-exit" onClick={() => { net.leave(); exit(true) }}><Ico n="exit" />{tr('Rời phòng')}</button></div></div></div>}
      {active && st?.countdown && <div className="resume-count" role="status">{st.countdown}</div>}
      {active && st!.phase === 'paused' && !st!.countdown && <div className="veil"><div className="veil-in"><h1>{tr('Tạm dừng')}</h1><div className="veil-ic"><AudioButton />{gfxBtn}<FullButton /></div>{st!.note && <p className="lead">{tr(st!.note)}</p>}
        {leader ? <PauseMenu nav={nav} id={g?.id} /> : <><p className="lead">{tr('Chờ trưởng phòng bấm chơi tiếp.')}</p>{g && <GuideButton id={g.id} />}</>}{g?.pad && <button className="k-pad" onClick={() => setEdit(true)}><Ico n="pad" />{tr('Chỉnh nút')}</button>}</div></div>}
      {look && !active && st && s.me && mine && <LookPicker looks={st.looks} id={s.me.id} members={s.members} pick={(v) => { buzz(10); wished.current = true; wear(v) }} done={() => { save('look', JSON.stringify(mine)); setLook(false) }} />}
      {edit && g && s.me && <EditPad id={g.id} st={st!} caps={caps} me={meIn ?? { id: s.me.id, slot: s.me.slot, name: '', color, bot: false, online: true }} done={() => setEdit(false)} />}
      {(s.status !== 'online' || (st && !hostOn)) && <div className="veil"><div className="veil-in"><div className="spin" /><h1>{tr(s.status !== 'online' ? 'Đang kết nối lại' : 'Chờ màn hình')}</h1><p className="lead">{tr(s.status !== 'online' ? 'Giữ nguyên trang này, bạn vẫn còn chỗ trong trận.' : 'Màn hình chính vừa mất kết nối.')}</p></div></div>}
    </div>
  )
}

/** Lỡ thoát toàn màn hình giữa trận thì có nút phóng lại ngay cạnh nút dừng; đang toàn màn hình thì ẩn cho thoáng. */
function PadFull() {
  const [on, set] = useState(!!document.fullscreenElement)
  useEffect(() => { const f = () => set(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f) }, [])
  if (on || !document.documentElement.requestFullscreen) return null
  return <div className="pad-full"><FullButton /></div>
}

/** Tay cầm chạy không để dời nút, không gửi gì cho trận. */
function EditPad({ id, st, caps, me, done }: { id: string; st: RoomState; caps: Caps; me: RoomState['players'][number]; done(): void }) {
  const [C, setC] = useState<ComponentType<ControllerProps> | null>(null)
  const wrongWay = useWrongWay('landscape')
  useEffect(() => { let dead = false; loadPad(id).then((m) => { if (!dead) setC(() => m.default) }).catch(done); return () => { dead = true } }, [id])
  return <div className="controller edit">{C && <LayoutEdit value={done}><C send={() => {}} hud={null} me={me} players={st.players} options={st.options} caps={{ ...caps, gyro: false }} /></LayoutEdit>}
    {wrongWay && <div className="veil solid"><div className="veil-in"><div className="turn landscape" /><h1>{tr('Xoay ngang điện thoại')}</h1><button onClick={done}>{tr('Xong')}</button></div></div>}</div>
}

function Controller({ net, st, hud, caps, me, secure }: { net: Net; st: RoomState; hud: any; caps: Caps; secure: string; me: RoomState['players'][number] }) {
  const g = gameById(st.game)!
  const [C, setC] = useState<ComponentType<ControllerProps> | null>(null)
  const [err, setErr] = useState(false)
  const [fallback, setFallback] = useState(false)
  const phoneView = !fallback && g.phoneView(st.options)
  const [viewOk, setViewOk] = useState(!phoneView)
  const status = useSyncExternalStore(net.subscribe, net.get).status
  const way = g.way?.(st.options, me) ?? g.orientation, wrongWay = useWrongWay(way)
  useEffect(() => {
    let dead = false
    loadPad(g.id).then((m) => { if (!dead) setC(() => m.default) }).catch((e) => { console.error(e); setErr(true) })
    ;(screen.orientation as any)?.lock?.(way).catch(() => {})
    return () => { dead = true }
  }, [g.id, way])
  // Gửi lại sau mỗi lần nối mạng để màn hình chính gửi lại trạng thái tay cầm.
  useEffect(() => { if (C && viewOk && status === 'online') net.send('host', { k: 'ready', round: st.round }) }, [C, viewOk, st.round, status])
  const [seen, setSeen] = useState(0), ok = known(g, st.options)
  useEffect(() => { if (!ok) void learn(g.id)?.then(() => setSeen((n) => n + 1)) }, [ok, seen > 0, g.id])
  const send = useRef((d: unknown) => net.send('host', { k: 'in', d }, false)).current
  return (
    <div className={`controller ${phoneView ? 'pad-glass' : ''}`}>
      {phoneView && <RemoteStage net={net} st={st} mode="phone" focus={me.id} onError={g.id === 'golf' ? () => setFallback(true) : undefined} onReady={() => setViewOk(true)} />}
      {C && (ok || seen > 0) && <C send={send} paused={st.phase === 'paused'} hud={hud} me={me} players={st.players} options={fallback ? { ...st.options, view: 'tv' } : st.options} caps={caps} secure={secure} />}
      {(st.phase === 'loading' || !C) && <div className="veil solid" style={{ background: g.accent }}><div className="veil-in"><h1>{tr(g.title)}</h1>{err ? <><p className="lead">{tr('Tải tay cầm thất bại.')}</p><button className="big" onClick={() => location.reload()}>{tr('Tải lại')}</button></> : <><ul className="howto">{g.howto.map((h) => <li key={h}>{tr(h)}</li>)}</ul><p className="lead">{tr(C && viewOk ? 'Đang chờ người khác…' : 'Đang tải tay cầm…')}</p></>}</div></div>}
      {wrongWay && <div className="veil solid"><div className="veil-in"><div className={`turn ${way}`} /><h1>{tr(way === 'landscape' ? 'Xoay ngang điện thoại' : 'Dựng dọc điện thoại')}</h1></div></div>}
    </div>
  )
}
function useWrongWay(o: 'landscape' | 'portrait') {
  const calc = () => (o === 'landscape' ? innerHeight > innerWidth : innerWidth > innerHeight * 1.1)
  const [w, set] = useState(calc)
  useEffect(() => { const f = () => set(calc()); f(); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [o])
  return w
}
