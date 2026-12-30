import { msg, type GameHost, type HostCtx } from '@arcade/sdk'
import { createPublicView, DEFAULT_BOT_POLICY } from './core/bots'
import { MAPS } from './core/content'
import { canBuildOnProperty, fullSets } from './core/economy'
import { DEFAULT_RULES_OPTIONS, GameEngine, RULESET_REGISTRY } from './core/engine'
import { estimateDuration, introTime, PACE } from './core/pacing'
import { SeededRandomSource } from './core/rng'
import type { BotDifficulty, GameAction, GameActionType, GameDomainEvent, GameState, SeatIndex } from './core/types'
import { SPEED_RATE, type Speed } from './play/speed'
import { currentActor } from './play/turn'

/** Một nước đi đã xong: chuyện gì xảy ra và bàn cờ sau đó. */
export interface Step { v: number; e: readonly GameDomainEvent[]; s: GameState }
/** Màn hình nhận bàn cờ cùng vài nước gần nhất, rồi tự diễn lại từng nước. */
export interface TyState { v: number; base: GameState | null; q: Step[]; /** Ô người chơi đang ngắm trên điện thoại. */ look: string | null }
/** Điện thoại chỉ thấy kết quả khi TV đã diễn xong. */
export interface TyHud { s: GameState; idle: boolean; /** Số giây trước khi máy làm giúp. */ limit: number; me: string }

const LEVEL: Record<string, BotDifficulty> = { easy: 'EASY', mid: 'NORMAL', hard: 'HARD' }
const TYPES: ReadonlySet<string> = new Set<GameActionType>(['ROLL_DICE', 'BUY_PROPERTY', 'DECLINE_PROPERTY', 'PLACE_BID', 'PASS_AUCTION', 'BUILD_HOUSE', 'BUILD_HOTEL', 'SELL_BUILDING', 'SELL_PROPERTY', 'MORTGAGE_PROPERTY', 'UNMORTGAGE_PROPERTY', 'PAY_JAIL_BAIL', 'USE_JAIL_CARD', 'ATTEMPT_JAIL_DOUBLES', 'ACKNOWLEDGE_CARD', 'SELECT_FESTIVAL_CITY', 'SELECT_AIRPORT_DESTINATION', 'PROPOSE_TRADE', 'RESPOND_TRADE', 'PAY_DEBT', 'DECLARE_BANKRUPTCY', 'END_TURN'])
/** Bỏ phần điện thoại và TV không cần, và không để lộ thứ tự thẻ sắp rút. */
const slim = (s: GameState): GameState => ({ ...s, ledger: [], recentEvents: [], processedCommandIds: [], decks: {} as GameState['decks'] })
const ids = (x: unknown) => (Array.isArray(x) ? [...new Set(x.filter((i): i is string => typeof i === 'string'))].slice(0, 40) : [])
const cash = (x: unknown) => (Number.isFinite(x) ? Math.max(0, Math.floor(x as number)) : 0)

export class TycoonSim implements GameHost<TyState> {
  state: TyState
  readonly engine: GameEngine
  private readonly rate: number
  private readonly limit: number
  private busy: number
  private shown: GameState
  private idle = false
  /** Thời gian đã chờ người đang tới lượt. */
  private waited = 0
  private hold = false
  /** Người này để hết giờ, máy làm nốt lượt giúp. */
  private lazy = ''
  private again = false
  private called = ''
  private seq = 0
  private seen: Record<string, number> = {}
  private clock = 0
  private log: { at: number; step: Step }[] = []
  private baseAt = -9
  private over = -1

  constructor(private ctx: HostCtx) {
    const o = ctx.options, map = MAPS[o.map] ?? MAPS['32'], rules = o.rules === 'classic' ? 'classic' : 'festival'
    this.rate = SPEED_RATE[(o.speed as Speed) ?? 'normal'] ?? 1; this.limit = Number(o.time) || 30
    this.engine = new GameEngine({
      roomCode: 'ARCADE', initialSeed: ctx.seed,
      config: { locationPackId: map.id, rulesetId: rules, boardSkinId: o.skin || 'diamond_isometric', playerCount: ctx.players.length, language: 'vi', rulesOptions: { ...DEFAULT_RULES_OPTIONS, startingMoney: Number(o.money) || 1500, auctionOnDecline: o.auction !== 'off', turnLimit: Number(o.rounds) || 35 } },
      players: ctx.players.map((p, i) => ({ id: p.id, seatIndex: i as SeatIndex, name: p.name, tokenId: `${p.slot % 12}${p.color}`, isBot: p.bot, botDifficulty: LEVEL[o.level] ?? 'NORMAL' })),
    }, map, RULESET_REGISTRY[rules], new SeededRandomSource(ctx.seed))
    this.shown = slim(this.engine.getState())
    this.state = { v: this.shown.stateVersion, base: this.shown, q: [], look: null }
    this.busy = introTime(ctx.players.length) / 1000 / this.rate + 1.4
  }
  private get actor() { return currentActor(this.engine.getState()) }
  private person(id: string) { return this.ctx.players.find((p) => p.id === id) }

  private commit(events: readonly GameDomainEvent[], before: GameState) {
    const s = slim(this.engine.getState()), map = this.engine.location
    this.state.v = s.stateVersion; this.state.base = s; this.baseAt = this.clock; this.state.look = null
    this.log.push({ at: this.clock, step: { v: s.stateVersion, e: events, s } }); this.state.q = this.log.map((l) => l.step)
    const sets = s.players.reduce((n, p) => n + Math.max(0, fullSets(s, map, p.id).length - fullSets(before, map, p.id).length), 0)
    this.busy = Math.max(0, this.busy) + (estimateDuration(events) + sets * PACE.set) / 1000 / this.rate + (events.length ? 0.12 : 0)
    this.idle = false; this.waited = 0; this.hold = false
    if (s.activePlayerId !== before.activePlayerId) this.lazy = ''
    if (s.phase === 'GAME_OVER') this.over = this.busy + 7
  }
  private do(id: string, a: Omit<GameAction, 'commandId'> | GameAction): boolean {
    const before = this.engine.getState(), r = this.engine.dispatch(id, { ...a, commandId: `h${++this.seq}` } as GameAction)
    if (r.ok) this.commit(r.transition.events, before)
    return r.ok
  }
  private robot(id: string) {
    const s = this.engine.getState(), legal = this.engine.getLegalActions(id); if (!legal.length) return
    if (this.do(id, DEFAULT_BOT_POLICY.chooseAction(createPublicView(s, id), this.engine.location, legal, s.players.find((p) => p.id === id)?.botDifficulty ?? 'NORMAL'))) return
    // Máy chọn nước không hợp lệ thì đi nước an toàn, ván không được đứng lại.
    const d = s.pendingDecision
    for (const type of ['END_TURN', 'PASS_AUCTION', 'DECLINE_PROPERTY', 'ACKNOWLEDGE_CARD', 'ROLL_DICE', 'ATTEMPT_JAIL_DOUBLES', 'DECLARE_BANKRUPTCY'] as const) if (legal.includes(type) && this.do(id, (type === 'DECLINE_PROPERTY' ? { type, tileId: d?.type === 'BUY_OR_DECLINE' ? d.tileId : '' } : { type }) as GameAction)) return
  }
  /** Ô đang đứng còn xây thêm được không, để hỏi trước khi hết lượt. */
  private upgrade(s: GameState, id: string) {
    const map = this.engine.location, me = s.players.find((p) => p.id === id)!, t = map.tiles[me.positionIndex], p = s.properties[t.id]
    if (t.type !== 'PROPERTY' || p.ownerId !== id) return false
    const c = canBuildOnProperty(s, map, id, t.id, p.houses === 4 ? 'HOTEL' : 'HOUSE'); return c.allowed && me.money >= c.cost
  }
  /** Bao lâu thì máy làm giúp. */
  private patience(s: GameState, id: string) {
    if (s.phase === 'END_TURN') return this.hold ? this.limit : this.upgrade(s, id) ? 15 : s.extraTurnGranted ? 1.6 : 4
    if (s.pendingDecision?.type === 'CARD_ACKNOWLEDGE') return 8
    if (s.phase === 'DEBT') return Math.max(45, this.limit)
    return s.phase === 'AUCTION' ? Math.min(15, this.limit) : this.limit
  }
  step(dt: number) {
    this.clock += dt
    if (this.log.length && this.clock - this.log[0].at > 1.2) { this.log = this.log.filter((l) => this.clock - l.at <= 1.2); this.state.q = this.log.map((l) => l.step) }
    if (this.over >= 0) { this.over -= dt; if (this.over < 0) this.finish(); return }
    if ((this.busy -= dt) > 0) return
    const s = this.engine.getState(), id = this.actor, p = s.players.find((x) => x.id === id)!
    if (!this.idle) {
      this.idle = true; this.waited = 0; this.shown = slim(s)
      const fresh = s.phase === 'PRE_ROLL', k = `${id}${s.phase}${s.turnNumber}${s.pendingDecision?.type ?? ''}${s.activeAuction?.currentBid ?? ''}`
      // Tới lượt thì rung hai nhịp, việc phải chọn trong lượt thì rung một nhịp.
      if (!p.isBot && this.called !== k && s.phase !== 'END_TURN') { this.called = k; this.ctx.vibrate(id, fresh ? [110, 70, 160] : 70) }
    }
    this.waited += dt
    if (this.again) { this.again = false; if (s.phase === 'PRE_ROLL' && !p.inJail && !p.isBot) { this.do(id, { type: 'ROLL_DICE' } as GameAction); return } }
    if (p.isBot || this.lazy === id) {
      const d = s.pendingDecision?.type, think = s.phase === 'AUCTION' ? PACE.thinkAuction : s.phase === 'END_TURN' ? 250 : d === 'CARD_ACKNOWLEDGE' ? 120 : d ? 1150 : PACE.think
      if (this.waited >= think / 1000 / this.rate) this.robot(id)
    } else if (this.waited >= this.patience(s, id)) {
      if (s.phase === 'END_TURN') this.end(id)
      else { this.lazy = id; this.robot(id) }
    }
  }
  /** Hết lượt; đổ đôi thì tung tiếp luôn. */
  private end(id: string) { const more = this.engine.getState().extraTurnGranted; if (this.do(id, { type: 'END_TURN' } as GameAction) && more) this.again = true }
  input(id: string, d: any) {
    if (!d || !Number.isFinite(d.n) || this.seen[id] === d.n) return
    this.seen[id] = d.n
    if (!this.idle || this.over >= 0 || id !== this.actor) return
    this.lazy = ''
    if (d.a === 'hold') { this.hold = true; this.waited = 0 } else if (d.a === 'free') { this.hold = false; this.waited = 0 } else if (d.a === 'look') { this.state.look = typeof d.v === 'string' ? d.v : null; this.waited = Math.min(this.waited, this.limit * 0.6) }
    if (d.a !== 'act' || !d.v || !TYPES.has(d.v.type)) return
    const v = d.v
    if (v.type === 'END_TURN' && this.engine.getState().phase === 'END_TURN') return this.end(id)
    this.do(id, { type: v.type, tileId: String(v.tileId ?? ''), amount: cash(v.amount), accept: v.accept === true, tradeId: this.engine.getState().activeTrade?.id, toPlayerId: String(v.toPlayerId ?? ''), offeredMoney: cash(v.offeredMoney), requestedMoney: cash(v.requestedMoney), offeredTileIds: ids(v.offeredTileIds), requestedTileIds: ids(v.requestedTileIds) } as unknown as GameAction)
  }
  hud(id: string): TyHud { const mine = this.idle && this.actor === id; return { s: this.shown, idle: this.idle, limit: mine ? this.patience(this.engine.getState(), id) : 0, me: id } }
  /** Bàn cờ đầy đủ chỉ gửi khi vừa đổi hoặc mỗi giây một lần, màn hình phụ tự giữ bản cũ. */
  snapshot(): TyState { const full = this.clock - this.baseAt < 0.4 || this.clock % 1 < 0.08; return { ...this.state, base: full ? this.state.base : null, q: [...this.state.q] } }
  setOnline(id: string, on: boolean) { const p = this.person(id); if (!p || p.bot || this.over >= 0) return; const before = this.engine.getState(); this.engine.setPlayerConnectionStatus(id, on ? 'CONNECTED' : 'BOT_TAKEOVER'); const idle = this.idle; this.commit([], before); this.idle = idle; this.shown = idle ? slim(this.engine.getState()) : this.shown }
  private finish() {
    const rank = this.engine.getRankings()
    this.ctx.end({ title: msg('{0} là tỷ phú!', rank[0].name), rows: rank.map((r) => { const p = this.person(r.playerId)!; return { id: p.id, name: p.name, color: p.color, rank: r.rank, detail: r.isBankrupt ? msg('phá sản') : msg('tài sản {0}K, {1} ô đất', r.netWorth, r.propertyCount) } }) })
  }
}
