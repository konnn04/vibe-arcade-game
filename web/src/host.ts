import { ITEMS, shown } from './Toss'
import { played, plays } from './plays'
import type { GameHost, GameManifest, GamePlayer, GameView, Options, ScreenModule } from '@arcade/sdk'
import { clamp, getGfx, gfxBuild, msg, onGfx, Pace, setGfx } from '@arcade/sdk'
import { setSfx } from '@arcade/sdk/audio'
import { readSave, writeSave } from './progress'
import { botPets, assignLooks, changeLook } from './colors'
import { COLORS, type Member, type Net, type RoomState } from './net'
import { join, planOf, roomy, seat, shuffle, trade, type Sides } from './teams'
import { controlOption, defaults, gameById, learn, loadScreen } from './registry'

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
  private get view() { return shown.v }
  private set view(v: GameView | null) { shown.v = v }
  private tossed = new Map<string, number>()
  private raf = 0
  /** Khung hình gần nhất, và đồng hồ chạy thay khi máy vẽ không kịp. */
  private drawn = 0
  private pace = window.setInterval(() => { const now = performance.now(); if (now - this.drawn > 24) this.tick(now) }, 8)
  private countdownEnd = 0
  private last = 0
  private acc = 0
  private lastSnap = 0
  private lastHud = 0
  private shown = 0
  private cap = new Pace()
  private built = gfxBuild(getGfx())
  private remake: (() => GameView) | null = null
  private offGfx = onGfx(() => {
    this.patch({ gfx: getGfx() })
    const k = gfxBuild(getGfx()); if (k === this.built) return
    this.built = k; this.redo()
  })
  private redo = () => {
    if (!this.view || !this.remake) return
    this.view.dispose(); this.stage.replaceChildren()
    try { this.view = this.remake() } catch (e) { console.error(e); this.toMenu(msg('Màn hình này không chạy được đồ hoạ 3D (WebGL).')) }
  }
  private hudCache = new Map<string, string>()
  private loadTimer = 0
  private off: () => void
  private onlineKey = ''
  /** Cảnh nền sau menu: máy tự chơi với nhau. */
  private demo = false
  private demoTimer = 0
  private demoSlow = 0
  private opening = 0
  private picked = new Map<string, Options>()
  /** Điểm của giải đang đánh dở và lựa chọn trước khi vào giải. */
  private carry = ''
  private before: Options | null = null

  constructor(private net: Net) {
    this.stage.className = 'stage'
    this.st = { phase: 'lobby', game: null, options: {}, save: {}, bots: 3, leader: null, ready: [], players: [], result: null, round: 0, note: '', looks: {}, gfx: getGfx(), plays: plays((id) => !!gameById(id)) }
    net.onMsg = (from, d) => this.recv(from, d)
    this.off = net.subscribe(() => this.membersChanged())
    document.addEventListener('visibilitychange', this.hidden)
    window.addEventListener('resize', this.resize)
    window.addEventListener('gl-back', this.redo)
    this.membersChanged()
    this.push()
  }
  dispose() {
    clearInterval(this.pace)
    this.offGfx()
    this.off()
    this.teardown()
    document.removeEventListener('visibilitychange', this.hidden)
    window.removeEventListener('resize', this.resize)
    window.removeEventListener('gl-back', this.redo)
  }
  private resize = () => this.view?.resize()
  private hidden = () => { if (document.hidden && this.st.phase === 'playing') this.patch({ phase: 'paused', note: msg('Màn hình đang bị ẩn') }) }
  private push() { this.net.pushState(this.st) }
  private sides: Sides = {}
  private patch(p: Partial<RoomState>) {
    this.st = { ...this.st, ...p }
    if (this.st.phase === 'menu') {
      const plan = planOf(gameById(this.st.game), this.st.options)
      if (plan) { this.sides = seat(this.humans().map((m) => m.id), plan, this.sides); this.st.sides = this.sides } else this.st.sides = this.st.asks = undefined
    } else this.st.asks = undefined
    if (this.st.phase !== 'paused') this.st.countdown = undefined
    this.push()
  }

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
    this.patch({ leader, players, looks: assignLooks(this.net.snap.members.filter((m) => m.role === 'player'), this.st.looks) })
    if (this.st.phase === 'loading') this.tryBegin()
    if (this.st.phase === 'menu') this.maybeGo()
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
    if (d?.k === 'control' && this.st.phase === 'menu' && this.st.game) {
      const g = gameById(this.st.game)!, option = controlOption(g, this.st.options)
      const choice = option?.choices.find((c) => c.value === d.v && c.value !== option.individual)
      if (d.game === g.id && choice && !choice.locked?.(this.st.save) && this.humans().some((p) => p.id === from)) {
        this.patch({ controls: { ...this.st.controls, [from]: choice.value } })
      }
      return
    }
    if (d?.k === 'look') { const looks = ['loading', 'playing', 'paused'].includes(this.st.phase) ? null : changeLook(this.st.looks, from, d.v); if (looks) this.patch({ looks }); return }
    if (d?.k === 'side') return this.side(from, d)
    if (d?.k === 'want' && this.st.phase === 'lobby' && this.humans().some((m) => m.id === from)) {
      const { [from]: _, ...wants } = this.st.wants ?? {}
      return this.patch({ wants: gameById(d.v) ? { ...wants, [from]: d.v } : wants })
    }
    if (d?.k === 'toss') return this.toss(from, d.to, d.v)
    if (d?.k === 'rsvp' && this.st.phase === 'menu') {
      const on = (this.st.rsvp ?? []).filter((x) => x !== from)
      this.patch({ rsvp: d.v ? [...on, from] : on })
      return this.maybeGo()
    }
    if (d?.k === 'nav' && from === this.st.leader) {
      if (d.a === 'start' && this.st.phase === 'menu' && !this.st.rsvp?.includes(from)) this.patch({ rsvp: [...(this.st.rsvp ?? []), from] })
      this.nav(d.a, d.v)
    }
  }

  /** Xếp đội: ai cũng tự đổi được đội mình; đổi chỗ với người khác thì phải được đồng ý. from rỗng là màn hình chính. */
  side(from: string, d: any) {
    const s = this.st, plan = planOf(gameById(s.game), s.options), now = s.sides
    if (s.phase !== 'menu' || !plan || !now) return
    const asks = { ...s.asks }, set = (n: Sides | null, ...who: string[]) => {
      if (!n) return
      for (const [to, by] of Object.entries(asks)) if (who.includes(to) || who.includes(by)) delete asks[to]
      this.sides = n; this.patch({ asks, note: '' })
    }
    if (d.do === 'mix') { if (!from || from === s.leader) set(shuffle(now, plan), ...Object.keys(now)) }
    else if (d.do === 'move') { if (!from) set(typeof d.to === 'string' ? trade(now, d.id, d.to) : join(now, plan, d.id, d.t), d.id, d.to) }
    else if (d.do === 'join') set(join(now, plan, from, d.t), from)
    else if (d.do === 'swap') { if (typeof d.to === 'string' && trade(now, from, d.to)) { for (const k in asks) if (asks[k] === from) delete asks[k]; asks[d.to] = from; this.patch({ asks }) } }
    else if (d.do === 'yes' && asks[from]) set(trade(now, from, asks[from]), from, asks[from])
    else if (d.do === 'no') { delete asks[from]; this.patch({ asks }) }
  }
  /** Trưởng phòng đã bấm Bắt đầu và ai cũng sẵn sàng thì vào trận. */
  private maybeGo() { const r = this.st.rsvp ?? []; if (this.st.go && this.humans().length && this.humans().every((m) => r.includes(m.id))) void this.start() }
  /** Lệnh từ chuột/bàn phím ở màn hình hoặc từ điện thoại của trưởng phòng. */
  /** Ném gạch, tặng hoa giữa ván. Mỗi người hai giây một món; máy bị ném thì đôi khi ném trả. */
  private toss(a: string, b: unknown, k: unknown) {
    const s = this.st, now = Date.now(), has = (id: unknown) => s.players.find((p) => p.id === id)
    if (s.phase !== 'playing' || !gameById(s.game)?.toss || typeof k !== 'string' || !Object.hasOwn(ITEMS, k) || a === b || !has(a) || !has(b) || now - (this.tossed.get(a) ?? 0) < 2000) return
    this.tossed.set(a, now); const old = s.toss ?? []
    this.patch({ toss: [...old.slice(-5), { n: (old[old.length - 1]?.n ?? 0) + 1, a, b: b as string, k }] })
    const back = has(b)!; if (back.bot && !has(a)!.bot && Math.random() < 0.6) { const r = s.round; setTimeout(() => { if (this.st.round === r) this.toss(back.id, a, ITEMS[k].bad ? ['gach', 'dep', 'cachua'][Math.floor(Math.random() * 3)] : 'tim') }, 1500) }
  }
  nav(a: string, v?: any) {
    const s = this.st
    const g = gameById(s.game)
    if (a === 'gfx') setGfx(v)
    else if (a === 'peek' && s.phase === 'lobby') { this.patch({ peek: gameById(v) ? v : '' }) }
    else if (a === 'aim' && s.phase === 'lobby') { if (gameById(v)) this.patch({ aim: v }) }
    else if (a === 'unwant' && s.phase === 'lobby') this.patch({ wants: Object.fromEntries(Object.entries(s.wants ?? {}).filter(([, id]) => id !== v)) })
    else if (a === 'game' && s.phase === 'lobby') { const n = gameById(v); if (n) void this.open(n) }
    else if (a === 'refresh' && s.phase === 'menu' && g?.boot) {
      const option = g.options.find(o => o.id === v && o.add?.remove)
      if (option) void learn(g.id)?.then(() => {
        if (this.st.phase !== 'menu' || this.st.game !== g.id) return
        const options = { ...this.st.options }
        if (!option.choices.some(c => c.value === options[option.id])) {
          options[option.id] = option.default
          this.picked.set(g.id, options)
          this.playDemo(350)
        }
        this.patch({ options, catalog: (this.st.catalog ?? 0) + 1 })
      })
    }
    else if (a === 'option' && s.phase === 'menu') {
      const o = g!.options.find((x) => x.id === v?.id)
      const c = o?.choices.find((x) => x.value === v.value)
      // Bài nhạc vừa được thêm từ điện thoại: nạp danh sách rồi chọn lại
      if (o?.add && !c && !v.again) { void learn(g!.id)?.then(() => this.nav('option', { ...v, again: true })); return }
      if (!o || !c || c.locked?.(s.save) || s.options[o.id] === c.value) return
      this.patch({ options: { ...s.options, [o.id]: c.value }, note: '', sure: false })
      this.picked.set(g!.id, this.st.options)
      if (o.scene) this.playDemo(350)
    } else if (a === 'bots' && s.phase === 'menu') this.patch({ bots: clamp(Number(v) | 0, 0, 7), note: '' })
    else if (a === 'start' && s.phase === 'menu' && v !== 'now' && this.humans().length > 0) {
      if (!s.sure && g!.check?.(s.options, this.humans().length + s.bots)?.tone === 'bad') return this.patch({ sure: true, note: msg('Bộ bài đang lệch nhiều. Muốn chơi thật thì bấm Bắt đầu lần nữa.') })
      // Còn người chưa sẵn sàng thì gọi họ bằng rung, chờ đủ mới vào
      this.patch({ go: true, note: '' }); this.maybeGo()
      if (this.st.phase === 'menu') for (const m of this.humans()) if (!this.st.rsvp?.includes(m.id)) this.net.send(m.id, { k: 'fx', v: [120, 80, 120] })
    }
    else if (a === 'start' && (s.phase === 'menu' || s.phase === 'results')) void this.start()
    else if (a === 'next' && s.phase === 'results' && s.result?.next) {
      this.carry = s.result.carry ?? ''
      if (this.carry) this.before ??= s.options
      this.patch({ options: { ...s.options, ...s.result.next } })
      if (!this.carry) { this.picked.set(g!.id, this.st.options); this.before = null }
      void this.start()
    }
    else if (a === 'menu' && ['playing', 'paused', 'results'].includes(s.phase)) this.toMenu()
    else if (a === 'pause' && s.phase === 'playing') this.patch({ phase: 'paused', note: '' })
    else if (a === 'resume' && s.phase === 'paused' && !s.countdown) {
      if (s.game === 'dance') {
        this.countdownEnd = performance.now() + 3000
        this.patch({ countdown: 3, note: '' })
      } else { this.last = 0; this.patch({ phase: 'playing', note: '' }) }
    }
    else if (a === 'restart' && s.phase === 'paused') void this.start()
    else if (a === 'lobby' && s.phase !== 'lobby') { this.teardown(); this.opening++; this.carry = ''; this.before = null; this.patch({ phase: 'lobby', game: null, result: null, players: [], note: '', plays: plays((id) => !!gameById(id)) }) }
  }

  private async open(g: GameManifest) {
    const id = ++this.opening
    const save = readSave(g.id)
    this.patch({ phase: 'opening', game: g.id, controls: {}, options: { ...(this.picked.get(g.id) ?? defaults(g)), ...g.resume?.(save) }, save, note: '', result: null, peek: '', aim: '', wants: {} })
    try {
      // Giữ màn hình chờ đủ lâu để đọc được, kể cả khi game đã có sẵn trong bộ nhớ.
      await Promise.all([loadScreen(g.id), new Promise((r) => setTimeout(r, 900))])
      if (id === this.opening && this.st.phase === 'opening') this.toMenu()
    } catch (e) {
      console.error(e)
      if (id === this.opening) this.patch({ phase: 'lobby', game: null, note: msg('Không tải được game. Kiểm tra máy chủ rồi thử lại.') })
    }
  }
  private toMenu(note: RoomState['note'] = '') {
    this.teardown()
    this.patch({ phase: 'menu', result: null, players: [], note, rsvp: [], go: false, sure: false, ...(this.before && { options: this.before }) })
    this.carry = ''; this.before = null
    this.playDemo(0)
  }
  private playDemo(wait: number) {
    clearTimeout(this.demoTimer)
    this.demoTimer = window.setTimeout(async () => {
      const g = gameById(this.st.game)
      // Máy yếu không dựng ván nền sau menu: dựng hai cảnh liền nhau dễ làm TV hết bộ nhớ
      if (this.st.phase !== 'menu' || !g || this.demoSlow > 3 || getGfx().lite) return
      const mod = await loadScreen(g.id).catch(() => null)
      if (!mod || this.st.phase !== 'menu' || this.st.game !== g.id) return
      this.teardown()
      const { options } = this.st
      const cast = g.cast?.(options)
      const pets = botPets([])
      const players = Array.from({ length: cast ? cast.length + 1 : Math.min(4, g.maxSeats(options)) }, (_, i): GamePlayer => ({ id: 'bot' + i, slot: pets[i], name: (i && cast?.[i - 1]) || BOT_NAMES[i], color: COLORS[i], bot: true, online: true }))
      try {
        this.demo = true
        setSfx(false)
        this.game = mod.createHost({ players, options, seed: (Math.random() * 2 ** 31) | 0, vibrate() {}, sound() {}, setSave() {}, end: () => this.playDemo(2500) })
        this.view = (this.remake = () => mod.createView(this.stage, { players, options, mode: 'spectate' }))()
        this.stage.classList.add('demo')
        this.last = 0
        this.raf = requestAnimationFrame(this.frame)
      } catch (e) { console.warn('menu backdrop off', e); this.demoSlow = 9; this.teardown() }
    }, wait)
  }

  private async start() {
    const g = gameById(this.st.game)!
    const o = this.st.options
    clearTimeout(this.demoTimer)
    const hs = this.humans()
    if (!hs.length) return this.patch({ note: msg('Cần ít nhất một điện thoại để bắt đầu') })
    if (hs.length > g.maxPlayers(o)) return this.patch({ note: msg('Chế độ này tối đa {0} người. Hãy đổi tuỳ chọn hiển thị.', g.maxPlayers(o)) })
    this.teardown()
    const cast = g.cast?.(o)
    const bots = clamp(cast ? cast.length : Math.max(this.st.bots, g.minPlayers - hs.length), 0, g.maxSeats(o) - hs.length)
    const option = controlOption(g, o)
    const players: GamePlayer[] = hs.map((m) => { const l = this.st.looks[m.id]; return { id: m.id, slot: l.p, name: m.name || `P${m.slot + 1}`, color: COLORS[l.c], bot: false, online: true } })
    if (option) for (const p of players) p.control = this.st.controls?.[p.id] ?? option.default
    const all = COLORS.map((_, i) => i), hue = all.filter((i) => !players.some((p) => p.color === COLORS[i]))
    const pets = botPets(players.map((p) => p.slot))
    for (let i = 0; i < bots; i++) players.push({ id: 'bot' + i, slot: pets[i], name: cast?.[i] ?? BOT_NAMES[i], color: COLORS[hue[i]], bot: true, online: true })
    const plan = planOf(g, o)
    if (plan) {
      const sides = seat(hs.map((m) => m.id), plan, this.sides)
      for (const p of players) p.team = sides[p.id] ??= roomy(sides, plan)
      if (plan.both) for (let t = 0; t < plan.n; t++) if (!players.some((p) => p.team === t)) return this.toMenu(msg('Mỗi đội cần ít nhất một người. Hãy xếp lại đội hoặc thêm máy.'))
    }
    const round = this.st.round + 1
    played(g.id)
    this.patch({ phase: 'loading', players, ready: [], result: null, round, note: '' })
    this.loadTimer = window.setTimeout(() => this.tryBegin(true), LOAD_TIMEOUT)
    try {
      const mod = await loadScreen(g.id)
      if (this.st.round !== round || this.st.phase !== 'loading') return
      this.mod = mod
      this.tryBegin()
    } catch (e) {
      console.error(e)
      if (this.st.round === round) { this.teardown(); this.toMenu(msg('Không tải được game. Kiểm tra máy chủ rồi thử lại.')) }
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
        players, options, carry: this.carry, seed: (Math.random() * 2 ** 31) | 0,
        vibrate: (id, p) => this.net.send(id, { k: 'fx', v: p }),
        sound: (id, s) => this.net.send(id, { k: 'fx', s }),
        setSave: (k, v, best) => { const old = this.st.save[k]; if (old !== undefined && ((best === 'max' && old >= v) || (best === 'min' && old <= v))) return; const save = { ...this.st.save, [k]: v }; writeSave(this.st.game!, save); this.patch({ save }) },
        end: (result) => { if (this.st.phase === 'playing') this.patch({ phase: 'results', result }) },
      })
      const mod = this.mod
      this.view = (this.remake = () => mod.createView(this.stage, { players, options, mode: phoneView ? 'spectate' : 'tv' }))()
    } catch (e) {
      console.error(e)
      this.demoSlow = 9
      this.toMenu(msg('Màn hình này không chạy được đồ hoạ 3D (WebGL).'))
      return
    }
    this.last = 0
    this.patch({ phase: 'playing' })
    this.raf = requestAnimationFrame(this.frame)
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame)
    this.drawn = performance.now()
    if (!this.game || !this.view) return
    const dt = this.shown ? Math.min((now - this.shown) / 1000, 0.1) : 0
    this.shown = now
    // Máy yếu thì bỏ cảnh nền để menu vẫn mượt.
    if (this.demo && dt) { this.demoSlow = Math.max(0, this.demoSlow + (dt > 0.05 ? dt : -dt)); if (this.demoSlow > 3) return this.teardown() }
    this.tick(now)
    // Hết trận ngay trong nhịp này thì cảnh có thể đã đổi
    const d = this.cap.go(now, dt)
    if (d >= 0 && this.game && this.view) this.view.render(this.game.state, this.st.phase === 'paused' ? 0 : d)
    Pace.cost += (performance.now() - this.drawn - Pace.cost) * 0.1
  }
  /** Luật chơi và nhịp gửi hình không phụ thuộc máy vẽ nhanh hay chậm, để điện thoại vẫn mượt khi laptop yếu. */
  private tick(now: number) {
    const g = this.game
    if (!g) return
    if (this.st.countdown) {
      const left = Math.ceil((this.countdownEnd - now) / 1000)
      if (document.hidden || !this.st.players.some(p => !p.bot && p.online)) this.patch({ countdown: undefined })
      else if (left <= 0) { this.last = 0; this.patch({ phase: 'playing' }) }
      else if (this.st.countdown !== left) this.patch({ countdown: left })
      return
    }
    const dt = this.last ? Math.min(Math.max(now - this.last, 0) / 1000, g.catchUp ?? 0.1) : 0
    this.last = this.last ? Math.max(now, this.last) : now
    if (this.st.phase === 'playing' || this.demo) {
      this.acc += dt
      while (this.acc >= STEP) { this.acc -= STEP; g.step(STEP) }
    }
    if (this.st.phase !== 'playing') return
    if (now - this.lastSnap >= SNAP_MS - 4) {
      this.lastSnap = now
      const phones = gameById(this.st.game)!.phoneView(this.st.options)
      const extra = this.net.snap.members.some((m) => m.role === 'screen' && !m.host && m.online)
      if (phones || extra) this.net.cast({ k: 'snap', tm: Math.round(now), r: this.st.round, s: g.snapshot() }, phones)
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
    clearTimeout(this.demoTimer)
    this.view?.dispose()
    this.view = null
    this.remake = null
    this.game = null
    this.mod = null
    this.demo = false
    setSfx(true)
    this.stage.classList.remove('demo')
    this.acc = 0
    this.hudCache.clear()
    this.stage.replaceChildren()
  }
}
