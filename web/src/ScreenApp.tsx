import { AudioButton } from './AudioButton'
import { FpsMeter, GfxButton } from './GfxPanel'
import { useScreenWakeLock } from './wakeLock'
import { Version } from './Feedback'
import { Progress } from './ProgressFiles'
import QRCode from 'qrcode'
import { FullButton, LangButton, toggleFull } from '@arcade/sdk/controls'
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { setGfx, tr } from '@arcade/sdk'
import { duckMusic, playMusic, sfx, unlockAudio } from '@arcade/sdk/audio'
import { HostSession } from './host'
import { COLORS, getInfo, getRooms, Net, type Info, type RoomState } from './net'
import { gameById } from './registry'
import { RemoteStage } from './RemoteStage'
import { GuideButton, OptionRows } from './Settings'
import { TossLayer } from './Toss'
import { PetPic } from './Look'
import { TeamBoard } from './TeamBoard'
import { UpdateNote } from './UpdateNote'
import { Confetti, Crt, LoadBar, Marquee, Podium, Rays, Wipe } from './Arcade'
import { Ico } from './Ico'
import { AfterMatch, ERRORS, GameList, PauseMenu, readyText } from './ui'

const store = (k: string, v?: string) => { if (v !== undefined) sessionStorage.setItem('scr-' + k, v); return sessionStorage.getItem('scr-' + k) ?? '' }

export function ScreenApp({ back }: { back(): void }) {
  const [code, setCode] = useState<string | null>(store('room') || null)
  const [rooms, setRooms] = useState<{ code: string; players: number; screens: number }[]>([])
  useEffect(() => {
    if (code !== null) return
    const f = () => getRooms().then(setRooms).catch(() => {})
    f()
    const t = setInterval(f, 2000)
    return () => clearInterval(t)
  }, [code])
  const quit = () => { store('room', ''); store('token', ''); setCode(null) }
  if (code !== null) return <ScreenRoom key={code} code={code} quit={quit} />
  return (
    <main className="landing">
      <button className="back" onClick={back}>{tr('← Quay lại')}</button>
      <h1>{tr('Màn hình')}</h1>
      <button className="big" onClick={() => { unlockAudio(); setCode('') }}>{tr('Mở phòng mới')}</button>
      <Progress />
      <AudioButton />
      {rooms.length > 0 && <>
        <p className="lead">{tr('Hoặc làm màn hình thứ hai cho phòng đang mở')}</p>
        <div className="roomlist">
          {rooms.map((r) => <button key={r.code} disabled={r.screens >= 2} onClick={() => { unlockAudio(); setCode(r.code) }}><b>{r.code}</b><span>{tr('{0} người chơi', r.players)}{r.screens >= 2 ? ', ' + tr('đủ 2 màn hình') : ''}</span></button>)}
        </div>
      </>}
    </main>
  )
}

function ScreenRoom({ code, quit }: { code: string; quit(): void }) {
  const [net, setNet] = useState<Net | null>(null)
  useEffect(() => {
    const n = new Net({ role: 'screen', room: code }, store('token'))
    setNet(n)
    return () => n.stop()
  }, [])
  return net && <ScreenLive net={net} quit={quit} />
}

function ScreenLive({ net, quit }: { net: Net; quit(): void }) {
  const s = useSyncExternalStore(net.subscribe, net.get)
  const isHost = !!s.members.find((m) => m.id === s.me?.id)?.host
  const [host, setHost] = useState<HostSession | null>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => { if (s.me) { store('room', s.room); store('token', net.token) } }, [s.me, s.room])
  useEffect(() => {
    if (!isHost) return
    const h = new HostSession(net)
    setHost(h)
    if (import.meta.env.DEV || new URLSearchParams(location.search).has('dev')) Object.assign(window, { __host: h, __gfx: setGfx })
    return () => { h.dispose(); setHost(null) }
  }, [isHost])
  useEffect(() => { if (host && box.current) box.current.replaceChildren(host.stage) }, [host])
  useScreenWakeLock()
  useEffect(() => {
    addEventListener('pointerdown', unlockAudio)
    addEventListener('keydown', unlockAudio)
    return () => { removeEventListener('pointerdown', unlockAudio); removeEventListener('keydown', unlockAudio) }
  }, [])

  const st = s.state
  const phase = st?.phase ?? 'lobby'
  useEffect(() => {
    if (phase === 'lobby') playMusic('lobby')
    if (phase === 'results') { playMusic(null); sfx('win') }
    if (phase === 'loading' || phase === 'opening') playMusic(null)
    duckMusic(phase === 'paused')
  }, [phase])
  useEffect(() => () => playMusic(null), [])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && host) host.nav({ paused: 'resume', playing: 'pause', menu: 'lobby' }[host.st.phase as string] ?? '')
      if (e.key === 'f') toggleFull()
    }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [host])

  if (s.status === 'failed') return <main className="landing"><h1>{tr('Không mở được phòng')}</h1><p className="lead">{tr(ERRORS[s.error ?? ''] ?? 'Có lỗi xảy ra.')}</p><button className="big" onClick={quit}>{tr('Quay lại')}</button></main>
  const nav = (a: string, v?: unknown) => { unlockAudio(); sfx('click'); host?.nav(a, v) }
  const g = gameById(st?.game ?? null)
  const inGame = !!st && ['playing', 'paused', 'results'].includes(phase)

  return (
    <div className="screen">
      {inGame && <Version />}
      <FpsMeter />
      {isHost ? <div className="stage-box" ref={box} /> : inGame && st && <div className="stage-box"><RemoteStage net={net} st={st} mode={g!.phoneView(st.options) ? 'spectate' : 'tv'} /></div>}
      {phase === 'lobby' && st && <Lobby net={net} canEdit={isHost} nav={nav} quit={() => { net.leave(); quit() }} />}
      {phase === 'menu' && st && g && <GameMenu net={net} st={st} canEdit={isHost} nav={nav} side={(d) => { unlockAudio(); sfx('click'); host?.side('', d) }} />}
      {phase === 'opening' && g && <div className="loading" style={{ background: g.accent }}><Rays /><Marquee><h1>{tr(g.title)}</h1></Marquee><div className="ld-row"><Crt id={g.id} /><ul className="howto">{g.howto.map((h) => <li key={h}>{tr(h)}</li>)}</ul></div><LoadBar n={0} of={1} /></div>}
      {phase === 'loading' && st && g && (
        <div className="loading" style={{ background: g.accent }}>
          <Rays /><Marquee><h1>{tr(g.title)}</h1></Marquee>
          <ul className="howto">{g.howto.map((h) => <li key={h}>{tr(h)}</li>)}</ul>
          <div className="chips">{st.players.filter((p) => !p.bot).map((p) => <span key={p.id} className={st.ready.includes(p.id) ? 'ok' : ''}>{st.looks?.[p.id] ? <PetPic look={st.looks[p.id]} /> : <em style={{ background: p.color }} />}{p.name} {st.ready.includes(p.id) ? tr('sẵn sàng') : tr('đang tải…')}</span>)}</div>
          <LoadBar n={st.ready.length} of={st.players.filter((p) => !p.bot).length} />
        </div>
      )}
      {st?.countdown && <div className="resume-count" role="status">{st.countdown}</div>}
      {phase === 'paused' && st && !st.countdown && <Veil><Marquee><h1>{tr('Tạm dừng')}</h1></Marquee>{st.note && <p className="lead">{tr(st.note)}</p>}
        {isHost && <PauseMenu nav={nav} id={g?.id} />}</Veil>}
      {phase === 'results' && st && <Veil><Confetti /><Marquee><h1>{st.result && tr(st.result.title)}</h1></Marquee><Podium st={st} />
        {isHost && <AfterMatch st={st} nav={nav} />}{st.note && <p className="note">{tr(st.note)}</p>}</Veil>}
      {inGame && st && gameById(st.game)?.toss && <TossLayer key={st.round} st={st} />}
      {inGame && <div className="lost">{st?.players.filter((p) => !p.online).map((p) => <span key={p.id} style={{ ['--c' as any]: p.color }} role="status">{st.looks[p.id] ? <PetPic look={st.looks[p.id]} /> : <i />}<Ico n="offline" /><b>{tr('{0} mất kết nối, máy đang chơi thay', p.name)}</b></span>)}</div>}
      {s.status !== 'online' && <Veil><div className="spin" /><h1>{tr(s.status === 'connecting' ? 'Đang kết nối' : 'Đang kết nối lại')}</h1><p className="lead">{tr('Kiểm tra máy chủ {0} còn đang mở không.', document.title)}</p></Veil>}
      <Wipe k={phase === 'paused' || (phase === 'results' && inGame) ? 'playing' : phase} />
      <div className="corner">
        <LangButton />
        <AudioButton />
        <GfxButton />
        <FullButton />
      </div>
    </div>
  )
}
const Veil = ({ children }: { children: React.ReactNode }) => <div className="veil"><div className="veil-in">{children}</div></div>

function Lobby({ net, canEdit, nav, quit }: { net: Net; canEdit: boolean; nav(a: string, v?: unknown): void; quit(): void }) {
  const s = useSyncExternalStore(net.subscribe, net.get)
  const st = s.state!
  const [info, setInfo] = useState<Info | null>(null)
  const [ipIx, setIp] = useState(0)
  useEffect(() => { const f = () => getInfo().then(setInfo).catch(() => {}); f(); const t = setInterval(f, 10_000); return () => clearInterval(t) }, [])
  const ip = info?.ips[ipIx % Math.max(info.ips.length, 1)]
  const base = ip ? `${ip}:${info!.httpPort}` : location.host
  const url = `${ip ? 'http://' + base : location.origin}/?room=${s.room}`
  const [qr, setQr] = useState('')
  useEffect(() => { QRCode.toString(url, { type: 'svg', margin: 1, color: { dark: '#1b1530', light: '#fff4dc' } }).then(setQr) }, [url])
  const players = useMemo(() => s.members.filter((m) => m.role === 'player'), [s.members])
  const leader = players.find((p) => p.id === st.leader)
  return (
    <div className="lobby">
      <Rays />
      <aside className="join">
        <Marquee><h2>{tr('Quét để vào chơi')}</h2></Marquee>
        <div className="qr" dangerouslySetInnerHTML={{ __html: qr }} />
        <p className="addr">{base}</p>
        <p className="code" aria-label={tr('Mã phòng')}>{s.room}</p>
        <div className="coins" aria-hidden><i /><i /></div>
        <p className="hint">{info?.public ? tr('Mạng nào cũng vào được. Người mới phải nhập mật khẩu trước.') : tr('Điện thoại phải dùng chung mạng Wi-Fi với máy này.')}</p>
        {info && info.ips.length > 1 && <button onClick={() => setIp(ipIx + 1)}>{tr('Không vào được? Thử địa chỉ khác')}</button>}
        <UpdateNote />
      </aside>
      <section className="choose">
        <GameList tv nav={nav} disabled={!canEdit} st={st} members={s.members} />
        <div className="startrow">
          <p className={st.note ? 'note' : ''}>{st.note ? tr(st.note) : leader ? tr('{0} có thể chọn game bằng điện thoại', leader.name || `P${leader.slot + 1}`) : tr('Đang chờ điện thoại đầu tiên')}</p>
          <button className="quiet" onClick={quit}>{tr('Đóng phòng')}</button>
        </div>
      </section>
      <Slots net={net} canEdit={canEdit} />
    </div>
  )
}
/** Menu riêng của game, phủ lên cảnh máy tự chơi. */
function GameMenu({ net, st, canEdit, nav, side }: { net: Net; st: RoomState; canEdit: boolean; side(d: object): void; nav(a: string, v?: unknown): void }) {
  const s = useSyncExternalStore(net.subscribe, net.get)
  const g = gameById(st.game)!
  const any = s.members.some((m) => m.role === 'player' && m.online)
  return (
    <div className={canEdit ? 'gmenu' : 'gmenu flat'} style={{ ['--accent' as any]: g.accent }}>
      <section>
        <button className="quiet" disabled={!canEdit} onClick={() => nav('lobby')}><Ico n="swap" />{tr('Đổi game')}</button>
        <Marquee><h1>{tr(g.title)}</h1></Marquee>
        <OptionRows st={st} nav={canEdit ? nav : undefined} />
        <div className="startrow"><button className="big" disabled={!canEdit || !any} onClick={() => nav('start', st.go ? 'now' : undefined)}><Ico n="start" />{tr(st.go ? 'Vào luôn' : 'Bắt đầu')}</button><GuideButton id={g.id} /><p className={st.note ? 'note' : ''}>{st.note ? tr(st.note) : any ? readyText(st, s.members) : tr('Đang chờ điện thoại đầu tiên')}</p></div>
      </section>
      {st.sides ? <TeamBoard st={st} members={s.members} host={canEdit} send={side} /> : <ul className="howto gm-how">{g.howto.map((x) => <li key={x}>{tr(x)}</li>)}</ul>}
      <p className="gm-room">{tr('Mã phòng')} <b>{s.room}</b></p>
      <Slots net={net} canEdit={canEdit} />
    </div>
  )
}
function Slots({ net, canEdit }: { net: Net; canEdit: boolean }) {
  const s = useSyncExternalStore(net.subscribe, net.get)
  const players = s.members.filter((m) => m.role === 'player')
  return (
      <ul className="slots">
        {COLORS.map((c, i) => {
          const p = players.find((m) => m.slot === i)
          const look = p && s.state?.looks?.[p.id], set = s.state?.phase === 'menu' && p?.online && s.state.rsvp?.includes(p.id)
          return <li key={i} className={p ? (p.online ? 'in' : 'off') + (set ? ' set' : '') : ''} style={{ ['--c' as any]: look ? COLORS[look.c] : c }}>
            {look ? <PetPic look={look} /> : <i>{i + 1}</i>}<b>{p ? p.name || `P${i + 1}` : tr('Mời vào')}</b>
            {p && <small className={p.online && s.state?.phase === 'menu' ? 'no' : ''}>{set ? tr('Sẵn sàng') : p.online && s.state?.phase === 'menu' ? tr('Chưa sẵn sàng') : tr(!p.online ? 'mất kết nối' : p.caps?.gyro ? 'có nghiêng' : 'cảm ứng')}</small>}
            {p && canEdit && <button aria-label={tr('Mời {0} ra', p.name || `P${i + 1}`)} onClick={() => net.kickPlayer(p.id)}>×</button>}
          </li>
        })}
      </ul>
  )
}
