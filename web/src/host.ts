import type { GameHost, GamePlayer, GameView, ScreenModule } from '@arcade/sdk'
import { clamp, msg } from '@arcade/sdk'
import { COLORS, type Member, type Net, type RoomState } from './net'
import { defaults, gameById, games, loadScreen } from './registry'

const STEP = 1 / 60
const SNAP_MS = 33
const LOAD_TIMEOUT = 12_000
const BOT_NAMES = ['Tèo', 'Bông', 'Cà Pháo', 'Mít Ướt', 'Sấm Sét', 'Ốc Tiêu', 'Ba Khía', 'Lì Xì']

/** Điều khiển phòng và chạy luật chơi. Chỉ tồn tại trên màn hình chính. */
export class HostSession {
  stage = document.createElement('div')
  st: RoomState
  private mod: ScreenModule | null = null
  private game: GameHost | null = null
  private view: GameView | null = null
  private raf = 0
  private last = 0
  private acc = 0
  private lastSnap = 0
  private lastHud = 0
  private hudCache = new Map<string, string>()
  private loadTimer = 0
  private off: () => void
  private onlineKey = ''

  constructor(private net: Net) {
    this.stage.className = 'stage'
    const g = games[0]
    this.st = { phase: 'lobby', game: g.id, options: defaults(g), bots: 3, leader: null, ready: [], players: [], result: null, round: 0, note: '' }
    net.onMsg = (from, d) => this.recv(from, d)
    this.off = net.subscribe(() => this.membersChanged())
    document.addEventListener('visibilitychange', this.hidden)
    window.addEventListener('resize', this.resize)
    this.membersChanged()
    this.push()
  }
  dispose() {
    this.off()
    this.teardown()
    document.removeEventListener('visibilitychange', this.hidden)
    window.removeEventListener('resize', this.resize)
  }
  private resize = () => this.view?.resize()
  private hidden = () => { if (document.hidden && this.st.phase === 'playing') this.patch({ phase: 'paused', note: msg('Màn hình đang bị ẩn') }) }
  private push() { this.net.pushState(this.st) }
  private patch(p: Partial<RoomState>) { this.st = { ...this.st, ...p }; this.push() }

  humans(): Member[] { return this.net.snap.members.filter((m) => m.role === 'player' && m.online) }

  private membersChanged() {
    const key = this.net.snap.status + this.net.snap.members.map((m) => m.id + m.online + m.name).join()
    if (key === this.onlineKey) return
    this.onlineKey = key
    const hs = this.humans()
    const leader = hs[0]?.id ?? null
    const inGame = this.st.phase === 'playing' || this.st.phase === 'paused'
    let players = this.st.players
    if (inGame) {
      players = players.map((p) => (p.bot ? p : { ...p, online: hs.some((h) => h.id === p.id) }))
      for (const p of players) {
        if (p.bot) continue
        this.game?.setOnline(p.id, p.online)
        this.hudCache.delete(p.id)
      }
      if (this.st.phase === 'playing' && !players.some((p) => !p.bot && p.online)) {
        this.patch({ players, leader, phase: 'paused', note: msg('Mọi điện thoại đều mất kết nối') })
        return
      }
    }
    this.patch({ leader, players })
    if (this.st.phase === 'loading') this.tryBegin()
  }

  private recv(from: string, d: any) {
    if (d?.k === 'in') { if (this.st.phase === 'playing') this.game?.input(from, d.d); return }
    if (d?.k === 'ready') {
      this.hudCache.delete(from)
      if (this.st.phase === 'loading' && d.round === this.st.round && !this.st.ready.includes(from)) {
        this.patch({ ready: [...this.st.ready, from] })
        this.tryBegin()
      }
      return
    }
    if (d?.k === 'nav' && from === this.st.leader) this.nav(d.a, d.v)
  }

  /** Lệnh từ chuột/bàn phím ở màn hình hoặc từ điện thoại của trưởng phòng. */
  nav(a: string, v?: any) {
    const s = this.st
    const g = gameById(s.game)!
    const lobby = s.phase === 'lobby' || s.phase === 'results'
    if (a === 'game' && lobby) { const n = gameById(v); if (n) this.patch({ game: n.id, options: defaults(n), phase: 'lobby', note: '', result: null }) }
    else if (a === 'option' && lobby) {
      const o = g.options.find((x) => x.id === v?.id)
      if (o?.choices.some((c) => c.value === v.value)) this.patch({ options: { ...s.options, [o.id]: v.value }, note: '' })
    } else if (a === 'bots' && lobby) this.patch({ bots: clamp(Number(v) | 0, 0, 7), note: '' })
    else if (a === 'start' && lobby) void this.start()
    else if (a === 'pause' && s.phase === 'playing') this.patch({ phase: 'paused', note: '' })
    else if (a === 'resume' && s.phase === 'paused') { this.last = 0; this.patch({ phase: 'playing', note: '' }) }
    else if (a === 'restart' && s.phase === 'paused') void this.start()
    else if (a === 'lobby' && s.phase !== 'lobby') { this.teardown(); this.patch({ phase: 'lobby', result: null, players: [], note: '' }) }
  }

  private async start() {
    const g = gameById(this.st.game)!
    const o = this.st.options
    const hs = this.humans()
    if (!hs.length) return this.patch({ note: msg('Cần ít nhất một điện thoại để bắt đầu') })
    if (hs.length > g.maxPlayers(o)) return this.patch({ note: msg('Chế độ này tối đa {0} người. Hãy đổi tuỳ chọn hiển thị.', g.maxPlayers(o)) })
    this.teardown()
    const bots = clamp(Math.max(this.st.bots, g.minPlayers - hs.length), 0, g.maxSeats(o) - hs.length)
    const players: GamePlayer[] = hs.map((m) => ({ id: m.id, slot: m.slot, name: m.name || `P${m.slot + 1}`, color: COLORS[m.slot], bot: false, online: true }))
    const free = COLORS.map((_, i) => i).filter((i) => !players.some((p) => p.slot === i))
    for (let i = 0; i < bots; i++) players.push({ id: 'bot' + i, slot: free[i], name: BOT_NAMES[i], color: COLORS[free[i]], bot: true, online: true })
    const round = this.st.round + 1
    this.patch({ phase: 'loading', players, ready: [], result: null, round, note: '' })
    this.loadTimer = window.setTimeout(() => this.tryBegin(true), LOAD_TIMEOUT)
    try {
      const mod = await loadScreen(g.id)
      if (this.st.round !== round || this.st.phase !== 'loading') return
      this.mod = mod
      this.tryBegin()
    } catch (e) {
      console.error(e)
      if (this.st.round === round) { this.teardown(); this.patch({ phase: 'lobby', note: msg('Không tải được game. Kiểm tra máy chủ rồi thử lại.') }) }
    }
  }

  private tryBegin(force = false) {
    if (this.st.phase !== 'loading' || !this.mod) return
    const waiting = this.st.players.filter((p) => !p.bot && this.humans().some((h) => h.id === p.id) && !this.st.ready.includes(p.id))
    if (waiting.length && !force) return
    clearTimeout(this.loadTimer)
    const { players, options } = this.st
    const phoneView = gameById(this.st.game)!.phoneView(options)
    try {
      this.game = this.mod.createHost({
        players, options, seed: (Math.random() * 2 ** 31) | 0,
        vibrate: (id, p) => this.net.send(id, { k: 'fx', v: p }),
        sound: (id, s) => this.net.send(id, { k: 'fx', s }),
        end: (result) => { if (this.st.phase === 'playing') this.patch({ phase: 'results', result }) },
      })
      this.view = this.mod.createView(this.stage, { players, options, mode: phoneView ? 'spectate' : 'tv' })
    } catch (e) {
      console.error(e)
      this.teardown()
      this.patch({ phase: 'lobby', note: msg('Màn hình này không chạy được đồ hoạ 3D (WebGL).') })
      return
    }
    this.last = 0
    this.patch({ phase: 'playing' })
    this.raf = requestAnimationFrame(this.frame)
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame)
    const g = this.game
    if (!g || !this.view) return
    const dt = this.last ? Math.min((now - this.last) / 1000, 0.1) : 0
    this.last = now
    if (this.st.phase === 'playing') {
      this.acc += dt
      while (this.acc >= STEP) { this.acc -= STEP; g.step(STEP) }
    }
    this.view.render(g.state, this.st.phase === 'paused' ? 0 : dt)
    if (this.st.phase !== 'playing') return
    if (now - this.lastSnap >= SNAP_MS - 4) {
      this.lastSnap = now
      const phones = gameById(this.st.game)!.phoneView(this.st.options)
      const extra = this.net.snap.members.some((m) => m.role === 'screen' && !m.host && m.online)
      if (phones || extra) this.net.send(phones ? 'all' : 'screens', { k: 'snap', tm: Math.round(now), r: this.st.round, s: g.snapshot() }, true)
    }
    if (now - this.lastHud >= 80) {
      this.lastHud = now
      for (const p of this.st.players) {
        if (p.bot || !p.online) continue
        const d = g.hud(p.id)
        const j = JSON.stringify(d)
        if (this.hudCache.get(p.id) !== j) { this.hudCache.set(p.id, j); this.net.send(p.id, { k: 'hud', d }) }
      }
    }
  }

  private teardown() {
    cancelAnimationFrame(this.raf)
    clearTimeout(this.loadTimer)
    this.view?.dispose()
    this.view = null
    this.game = null
    this.mod = null
    this.acc = 0
    this.hudCache.clear()
    this.stage.replaceChildren()
  }
}
