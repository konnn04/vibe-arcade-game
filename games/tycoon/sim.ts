import { EventLog, msg, rng, type GameEvent, type GameHost, type HostCtx, type Text } from '@arcade/sdk'
import { board, FAIRS, FEE, LEVEL, NEWS, ROLES, WARDS, type Fair, type Role, type Tile } from './board'
export interface Deal { from: number; to: number; give: number[]; get: number[]; cash: number }
export interface TyGame {
  phase: 'draft' | 'roll' | 'dice' | 'nudge' | 'move' | 'buy' | 'auction' | 'card' | 'ferry' | 'fair' | 'debt' | 'deal' | 'end' | 'stop' | 'over'
  t: number; time: number; full: number; turn: number; round: number; pos: number[]; cash: number[]; role: (Role | '')[]; pick: Role[][]; stuck: number[]; keep: string[][]; out: number[]
  own: number[]; lvl: number[]; mort: number[]; dice: [number, number]; dbl: number; mv: { i: number; from: number; n: number; t: number; d: number } | null; tile: number; card: number
  auc: { tile: number; bid: number; by: number; pass: number[] } | null; deal: Deal | null; debt: { amt: number; to: number } | null; fair: { k: Fair; w: number }; lamp: number; note: Text; ev: GameEvent[]; r: number; win: number; paid: number[]; got: number[]
}
const { floor, max, min, round: rd, ceil } = Math
export const START = 1500, SALARY = 200, BAIL = 50, FERRY = 40
export class TycoonSim implements GameHost<TyGame> {
  state: TyGame; B: Tile[]; private ev = new EventLog(); private r: () => number; private bot = new Set<string>(); private seen = new Map<string, number>(); private limit: number; private rounds: number; private lvl: number; private wait = 1; private ferried = false; private deck: number[] = []; private after: TyGame['phase'] = 'roll'; private tried = 0; private N: number
  constructor(private ctx: HostCtx) {
    const o = ctx.options, P = ctx.players.length; this.N = P; this.r = rng(ctx.seed); this.B = board(o.map); this.limit = Number(o.time ?? 30); this.rounds = Number(o.rounds ?? 15); this.lvl = { easy: 0, mid: 1, hard: 2 }[o.level as string] ?? 1; ctx.players.forEach((p) => p.bot && this.bot.add(p.id))
    const Z = () => ctx.players.map(() => 0), R = Object.keys(ROLES) as Role[], T = this.B.map(() => 0), roles = o.roles !== 'off'
    this.state = { phase: roles ? 'draft' : 'roll', t: 0, time: roles ? 20 : this.limit, full: 20, turn: floor(this.r() * P), round: 1, pos: Z(), cash: Z().map(() => START), role: ctx.players.map(() => ''), pick: ctx.players.map(() => (roles ? this.mix(R).slice(0, 3) : [])), stuck: Z(), keep: ctx.players.map(() => []), out: Z(), own: T.map(() => -1), lvl: [...T], mort: [...T], dice: [1, 1], dbl: 0, mv: null, tile: -1, card: -1, auc: null, deal: null, debt: null, fair: { k: 'hot', w: floor(this.r() * 8) }, lamp: -1, note: roles ? 'Chọn nghề của bạn' : 'Đi chợ thôi!', ev: this.ev.list, r: 0, win: -1, paid: Z(), got: Z() }
    if (!this.B.some((t) => t.ward === this.state.fair.w)) this.state.fair.w = 0
  }
  private mix<T>(l: T[]) { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = floor(this.r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
  private nm(i: number) { return this.ctx.players[i].name }
  private auto(i: number) { return this.bot.has(this.ctx.players[i].id) }
  private buzz(i: number, v: number | number[]) { if (!this.auto(i)) this.ctx.vibrate(this.ctx.players[i].id, v) }
  private go(p: TyGame['phase'], time = this.limit) { const s = this.state; s.phase = p; s.time = s.full = time; s.t = 0; s.r++; this.wait = 0.55 + this.r() * 0.5 }
  setOnline(id: string, on: boolean) { if (on) this.bot.delete(id); else this.bot.add(id); this.seen.delete(id) }

  // ---- Giá trị
  ward(w: number) { return this.B.map((_, i) => i).filter((i) => this.B[i].ward === w) }
  whole(i: number, w: number) { return w >= 0 && w < 8 && this.ward(w).every((t) => this.state.own[t] === i) }
  price(i: number, t: number) { return rd(this.B[t].price * (this.state.role[i] === 'buon' ? 0.85 : 1)) }
  cost(i: number, t: number) { return rd((this.B[t].price * 0.5 * (this.state.role[i] === 'tho' ? 0.75 : 1) * (this.state.fair.k === 'wood' ? 0.7 : 1)) / 5) * 5 }
  loan(i: number, t: number) { return rd(this.B[t].price * (this.state.role[i] === 'bat' ? 0.7 : 0.5)) }
  redeem(i: number, t: number) { return rd(this.B[t].price * (this.state.role[i] === 'bat' ? 0.7 : 0.55)) }
  fee(t: number, guest = -1) {
    const s = this.state, o = s.own[t], b = this.B[t]; if (o < 0 || s.mort[t] || o === guest) return 0
    if (b.kind === 'dock') return s.role[guest] === 'do' ? 0 : 25 * 2 ** (this.ward(8).filter((k) => s.own[k] === o && !s.mort[k]).length - 1)
    let f = b.price * FEE[s.lvl[t]]; if (!s.lvl[t] && this.whole(o, b.ward)) f *= 2; if (s.fair.k === 'hot' && s.fair.w === b.ward) f *= 2; if (s.fair.k === 'rain') f *= 0.7; if (s.lamp === t) f *= 2; if (s.role[o] === 'rao') f *= 1.2; return max(5, rd(f / 5) * 5)
  }
  canBuild(i: number, t: number) { const s = this.state, b = this.B[t]; if (b.kind !== 'shop' || s.own[t] !== i || s.lvl[t] > 3 || s.cash[i] < this.cost(i, t)) return false; const g = this.ward(b.ward); if (g.some((k) => s.own[k] === i && s.mort[k])) return false; return s.lvl[t] < 2 || (this.whole(i, b.ward) && g.every((k) => s.lvl[k] >= s.lvl[t])) }
  canSell(i: number, t: number) { const s = this.state; return s.own[t] === i && s.lvl[t] > 0 && this.ward(this.B[t].ward).every((k) => s.lvl[k] <= s.lvl[t] || s.own[k] !== i) }
  canLoan(i: number, t: number) { const s = this.state; return s.own[t] === i && !s.mort[t] && !s.lvl[t] }
  worth(i: number) { const s = this.state; return s.cash[i] + this.B.reduce((a, b, t) => a + (s.own[t] === i ? (s.mort[t] ? b.price * 0.45 : b.price) + s.lvl[t] * b.price * 0.5 : 0), 0) }
  private raise(i: number) { const s = this.state; return s.cash[i] + this.B.reduce((a, b, t) => a + (s.own[t] === i ? (s.mort[t] ? 0 : this.loan(i, t)) + s.lvl[t] * rd(b.price * 0.25) : 0), 0) }
  private alive() { return this.state.out.map((_, i) => i).filter((i) => !this.state.out[i]) }

  hud(id: string) {
    const s = this.state, i = this.ctx.players.findIndex((p) => p.id === id), mine = s.turn === i, man = mine && ['roll', 'end', 'debt'].includes(s.phase), T = this.B.map((_, t) => t).filter((t) => s.own[t] === i)
    return {
      phase: s.phase, mine, turn: this.nm(s.turn), time: ceil(s.time), round: s.round, rounds: this.rounds, cash: s.cash, out: s.out, role: s.role[i], pick: s.role[i] ? [] : s.pick[i], stuck: s.stuck[i], keep: s.keep[i], own: s.own, lvl: s.lvl, mort: s.mort, dice: s.dice, dbl: s.dbl, r: s.r, pos: s.pos[i], win: s.win, worth: rd(this.worth(i)),
      tile: s.tile, price: s.phase === 'buy' && mine ? this.price(i, s.tile) : 0, auc: s.auc, card: s.phase === 'card' ? s.card : -1, debt: mine ? s.debt : null, deal: s.phase === 'deal' && (s.deal!.to === i || mine) ? s.deal : null, fair: s.fair, note: s.note, sum: mine ? s.dice[0] + s.dice[1] : 0,
      my: T.map((t) => ({ t, fee: this.fee(t), up: man && s.phase !== 'debt' && this.canBuild(i, t) ? this.cost(i, t) : 0, sell: man && this.canSell(i, t) ? rd(this.B[t].price * 0.25) : 0, loan: man && this.canLoan(i, t) ? this.loan(i, t) : 0, back: man && s.phase !== 'debt' && s.mort[t] && s.cash[i] >= this.redeem(i, t) ? this.redeem(i, t) : 0, lamp: s.lamp === t })),
    }
  }
  snapshot(): TyGame { const s = this.state, q = (v: number) => rd(v * 100) / 100; return { ...s, t: q(s.t), time: q(s.time), pos: [...s.pos], cash: [...s.cash], role: [...s.role], stuck: [...s.stuck], out: [...s.out], own: [...s.own], lvl: [...s.lvl], mort: [...s.mort], keep: s.keep.map((k) => [...k]), mv: s.mv && { ...s.mv, t: q(s.mv.t) }, auc: s.auc && { ...s.auc, pass: [...s.auc.pass] }, ev: [...s.ev] } }

  input(id: string, d: any) {
    const s = this.state, i = this.ctx.players.findIndex((p) => p.id === id), last = this.seen.get(id) ?? 0; if (i < 0 || !d?.n) return; if (d.n <= last) { if (d.n < last) this.seen.set(id, d.n); return } this.seen.set(id, d.n)
    if (d.a === 'role') return this.role(i, d.c)
    if (d.a === 'bid') return this.bid(i, Number(d.v)); if (d.a === 'pass') return this.pass(i)
    if (d.a === 'reply') { if (s.phase === 'deal' && s.deal!.to === i && d.r === s.r) this.reply(!!d.v); return }
    if (s.turn !== i || d.r !== s.r) return
    this.act(i, d)
  }
  private act(i: number, d: any): boolean {
    const s = this.state, v = Number(d.v), man = s.phase === 'roll' || s.phase === 'end', T = Number.isInteger(v) && v >= 0 && v < this.B.length, keepTime = () => { s.r++; s.time = max(s.time, 8); return true }
    if (d.a === 'roll' && s.phase === 'roll') { this.roll(v === 1 ? 1 : 2); return true }
    if (d.a === 'bail' && s.phase === 'roll' && s.stuck[i]) { const k = s.keep[i].indexOf('pass'); if (k >= 0) s.keep[i].splice(k, 1); else if (s.cash[i] >= BAIL) this.money(i, -BAIL); else return false; s.stuck[i] = 0; s.note = msg('{0} đã qua được cầu', this.nm(i)); return keepTime() }
    if (d.a === 'nudge' && s.phase === 'nudge') { this.walk(i, max(1, s.dice[0] + s.dice[1] + max(-1, min(1, v || 0)))); return true }
    if (d.a === 'buy' && s.phase === 'buy') { this.money(i, -this.price(i, s.tile)); this.take(i, s.tile); this.leave(); return true }
    if (d.a === 'skip') { if (s.phase === 'buy') { this.auction(s.tile); return true } if (s.phase === 'ferry' || s.phase === 'fair') { this.finish(); return true } if (s.phase === 'end') { this.next(); return true } return false }
    if (d.a === 'sail' && s.phase === 'ferry' && T && this.B[v].kind === 'dock' && v !== s.pos[i]) { this.ferried = true; this.money(i, -this.sail(i)); this.ev.push('sail', { a: i, b: v }); this.walk(i, (v - s.pos[i] + this.B.length) % this.B.length, true); return true }
    if (d.a === 'lamp' && s.phase === 'fair' && T && s.own[v] === i && this.B[v].kind === 'shop') { s.lamp = v; s.note = msg('Lồng đèn sân đình treo ở {0}', msg(this.B[v].name)); this.ev.push('lamp', { a: i, b: v }); this.finish(); return true }
    if (d.a === 'up' && man && T && this.canBuild(i, v)) { this.money(i, -this.cost(i, v)); s.lvl[v]++; s.note = msg('{0} nâng {1} lên {2}', this.nm(i), msg(this.B[v].name), msg(LEVEL[s.lvl[v]])); this.ev.push('build', { a: i, b: v }); return keepTime() }
    if (d.a === 'back' && man && T && s.own[v] === i && s.mort[v] && s.cash[i] >= this.redeem(i, v)) { this.money(i, -this.redeem(i, v)); s.mort[v] = 0; this.ev.push('redeem', { a: i, b: v }); return keepTime() }
    if ((d.a === 'sell' && (man || s.phase === 'debt') && T && this.canSell(i, v)) || (d.a === 'loan' && (man || s.phase === 'debt') && T && this.canLoan(i, v))) { if (d.a === 'sell') { s.lvl[v]--; this.money(i, rd(this.B[v].price * 0.25)) } else { this.money(i, this.loan(i, v)); s.mort[v] = 1 } this.ev.push('sell', { a: i, b: v }); keepTime(); if (s.phase === 'debt' && s.cash[i] >= s.debt!.amt) this.settle(); return true }
    if (d.a === 'giveup' && s.phase === 'debt') { this.bust(i); return true }
    if (d.a === 'deal' && man && this.tried < 3) { const q: Deal = { from: i, to: Number(d.to), give: list(d.c), get: list(d.col), cash: rd(v) || 0 }; if (!this.fits(q)) return false; this.tried++; this.after = s.phase; s.deal = q; s.note = msg('{0} rủ {1} đổi đất', this.nm(i), this.nm(q.to)); this.go('deal', min(this.limit, 25)); this.wait = 1.6; this.buzz(q.to, [60, 40, 60]); this.ev.push('deal', { a: i, b: q.to }); return true }
    return false
  }
  private role(i: number, c: Role) { const s = this.state; if (s.phase !== 'draft' || s.role[i] || !s.pick[i].includes(c)) return; s.role[i] = c; this.ev.push('role', { a: i }) }
  private money(i: number, v: number) { const s = this.state; if (!v) return; s.cash[i] += v; this.ev.push('cash', { a: i, b: v }) }
  private take(i: number, t: number) { const s = this.state; s.own[t] = i; s.note = msg('{0} mua {1}', this.nm(i), msg(this.B[t].name)); this.ev.push('buy', { a: i, b: t }); if (this.whole(i, this.B[t].ward)) { s.note = msg('{0} giữ trọn {1}!', this.nm(i), msg(WARDS[this.B[t].ward].name)); this.ev.push('ward', { a: i, b: this.B[t].ward }) } }
  private sail(i: number) { return this.state.role[i] === 'do' || this.state.fair.k === 'calm' ? 0 : FERRY }

  // ---- Lượt đi
  private roll(k: number) {
    const s = this.state, i = s.turn, a = 1 + floor(this.r() * 6), b = k === 2 || s.stuck[i] ? 1 + floor(this.r() * 6) : 0; s.dice = [a, b]; if (a === b) s.dbl++; else s.dbl = 0; this.ev.push('roll', { a: i, b: a + b }); this.go('dice', 0); s.t = 0.95
  }
  private rolled() {
    const s = this.state, i = s.turn, dbl = s.dice[0] === s.dice[1]
    if (s.stuck[i]) { if (dbl) { s.stuck[i] = 0; s.dbl = 0; s.note = msg('{0} đổ đôi, qua được cầu!', this.nm(i)) } else if (++s.stuck[i] > 3) { s.stuck[i] = 0; s.note = msg('{0} trả tiền kéo xe qua cầu', this.nm(i)); this.money(i, -min(BAIL, s.cash[i])) } else { s.note = msg('{0} vẫn kẹt cầu', this.nm(i)); return this.finish() } }
    else if (s.dbl >= 3) { s.dbl = 0; s.note = msg('{0} chạy ẩu ba lần đôi, kẹt cầu', this.nm(i)); return this.jam(i) }
    if (s.role[i] === 'xe') return this.go('nudge', min(10, this.limit)); this.walk(i, s.dice[0] + s.dice[1])
  }
  private walk(i: number, n: number, boat = false) { const s = this.state; s.mv = { i, from: s.pos[i], n, t: 0, d: boat ? 1.5 : max(0.3, 0.17 * Math.abs(n)) }; this.go('move', 0) }
  private jam(i: number) { const s = this.state; if (s.role[i] === 'gac') { s.note = msg('{0} là Gác Chợ, đi thẳng qua cầu', this.nm(i)); return this.finish() } s.pos[i] = this.B.findIndex((t) => t.kind === 'jam'); s.stuck[i] = 1; s.dbl = 0; s.note = msg('{0} bị kẹt cầu', this.nm(i)); this.ev.push('jam', { a: i }); this.buzz(i, 300); this.finish() }
  private land(i: number, pass: boolean) {
    const s = this.state, t = s.pos[i], b = this.B[t]; s.tile = t; if (pass) { const v = SALARY * (s.fair.k === 'feast' ? 2 : 1); this.money(i, v); s.note = msg('{0} qua Cổng Chợ, nhận {1}', this.nm(i), v); this.ev.push('gate', { a: i }) }
    if (b.kind === 'shop' || b.kind === 'dock') {
      if (s.own[t] < 0) { if (s.cash[i] >= this.price(i, t)) return this.go('buy'); return this.auction(t) }
      const f = this.fee(t, i); if (!f) { s.note = s.own[t] === i ? msg('{0} ghé sạp nhà mình', this.nm(i)) : msg('{0} ghé {1}, không mất tiền', this.nm(i), msg(b.name)); return this.leave() }
      const k = s.keep[i].indexOf('free'); if (k >= 0 && f >= 40) { s.keep[i].splice(k, 1); s.note = msg('{0} đưa phiếu khách quý, khỏi trả {1}', this.nm(i), f); return this.leave() }
      s.note = msg('{0} trả {1} cho {2}', this.nm(i), f, this.nm(s.own[t])); return this.pay(i, s.own[t], f)
    }
    if (b.kind === 'news') { if (!this.deck.length) this.deck = this.mix(NEWS.map((_, k) => k)); s.card = this.deck.pop()!; this.ev.push('card', { a: i, b: s.card }); this.go('card', 0); s.t = 3; return }
    if (b.kind === 'tax') { if (s.role[i] === 'gac') { s.note = msg('{0} là Gác Chợ, khỏi nộp thuế', this.nm(i)); return this.finish() } const v = max(50, rd(s.cash[i] / 100) * 10); s.note = msg('{0} nộp thuế chợ {1}', this.nm(i), v); return this.pay(i, -1, v) }
    if (b.kind === 'jam') return this.jam(i)
    if (b.kind === 'tea') { this.money(i, 50); s.note = msg('{0} uống nước, nhặt được 50', this.nm(i)) }
    if (b.kind === 'fair' && this.B.some((q, k) => q.kind === 'shop' && s.own[k] === i)) return this.go('fair', min(20, this.limit))
    this.finish()
  }
  private news() {
    const s = this.state, i = s.turn, [title, , f] = NEWS[s.card], half = s.role[i] === 'boi' ? 0.5 : 1; s.note = msg('{0}: {1}', this.nm(i), msg(title)); s.card = -1
    if (f.m) { if (f.m > 0) this.money(i, f.m); else return this.pay(i, -1, -f.m * half) }
    if (f.each) { const o = this.alive().filter((j) => j !== i); if (f.each > 0) for (const j of o) { const v = min(f.each, s.cash[j]); this.money(j, -v); this.money(i, v) } else for (const j of o) { const v = min(rd(-f.each * half), s.cash[i]); this.money(i, -v); this.money(j, v) } }
    if (f.per) { const v = rd(this.B.reduce((a, _, t) => a + (s.own[t] === i ? s.lvl[t] : 0), 0) * f.per * half); if (v) return this.pay(i, -1, v) }
    if (f.keep) s.keep[i].push(f.keep)
    if (f.poor) this.money(i, this.alive().every((j) => s.cash[j] >= s.cash[i]) ? f.poor : 30)
    if (f.up) { const g = this.B.map((_, t) => t).filter((t) => { const c = s.cash[i]; s.cash[i] = 1e6; const ok = this.canBuild(i, t); s.cash[i] = c; return ok }).sort((a, b) => this.B[b].price - this.B[a].price)[0]; if (g !== undefined) { s.lvl[g]++; this.ev.push('build', { a: i, b: g }) } else this.money(i, 80) }
    if (f.go !== undefined) return this.walk(i, (this.B.length - s.pos[i]) % this.B.length); if (f.back) return this.walk(i, -f.back); if (f.jam) return this.jam(i)
    if (f.dock) { let n = 1; while (this.B[(s.pos[i] + n) % this.B.length].kind !== 'dock') n++; return this.walk(i, n) }
    this.finish()
  }
  private pay(i: number, to: number, amt: number) { const s = this.state; amt = rd(amt); s.debt = { amt, to }; if (s.cash[i] >= amt) return this.settle(); if (this.raise(i) < amt) return this.bust(i); s.note = msg('{0} thiếu {1}, phải xoay tiền', this.nm(i), amt - s.cash[i]); this.buzz(i, [100, 60, 100]); this.ev.push('debt', { a: i }); this.go('debt', max(30, this.limit)) }
  private settle() { const s = this.state, i = s.turn, { amt, to } = s.debt!; s.debt = null; this.money(i, -amt); s.paid[i] += amt; if (to >= 0) { this.money(to, amt); s.got[to] += amt; this.ev.push('pay', { a: i, b: to, x: amt }); if (amt >= 200) this.buzz(i, 200) } this.leave() }
  private bust(i: number) {
    const s = this.state, to = s.debt?.to ?? -1; s.debt = null; s.out[i] = this.alive().length; s.note = msg('{0} sập tiệm!', this.nm(i)); this.ev.push('bust', { a: i }); this.buzz(i, 500); if (to >= 0) this.money(to, s.cash[i]); s.cash[i] = 0
    this.B.forEach((_, t) => { if (s.own[t] !== i) return; s.lvl[t] = 0; if (to >= 0) s.own[t] = to; else { s.own[t] = -1; s.mort[t] = 0 } if (s.lamp === t) s.lamp = -1 }); s.dbl = 0; this.go('stop', 0); s.t = 2.2
  }
  /** Rời ô vừa ghé: ở bến đò thì được đi đò một lần. */
  private leave() { const s = this.state, i = s.turn; if (s.tile >= 0 && this.B[s.tile].kind === 'dock' && s.pos[i] === s.tile && !this.ferried && !s.stuck[i] && s.cash[i] >= this.sail(i)) return this.go('ferry', min(15, this.limit)); this.finish() }
  private finish() { const s = this.state, i = s.turn, can = this.B.some((_, t) => this.canBuild(i, t)); this.go('end', this.auto(i) ? this.limit : s.dbl && !s.stuck[i] ? 1.4 : can ? min(20, this.limit) : 7) }
  private next() {
    const s = this.state, i = s.turn; this.ferried = false; this.tried = 0; s.tile = -1; s.card = -1; if (this.alive().length < 2) return this.close()
    if (s.dbl && !s.out[i] && !s.stuck[i]) { s.note = msg('{0} đổ đôi, đi tiếp!', this.nm(i)); return this.go('roll') }
    s.dbl = 0; do { s.turn = (s.turn + 1) % this.N; if (s.turn === 0) { s.round++; if (this.rounds && s.round > this.rounds) { s.round = this.rounds; return this.close() } if (s.round % 3 === 1) this.market() } } while (s.out[s.turn])
    this.ev.push('turn', { a: s.turn }); this.buzz(s.turn, 50); this.go('roll')
  }
  private market() { const s = this.state, K = (Object.keys(FAIRS) as Fair[]).filter((k) => k !== s.fair.k || k === 'hot'), k = K[floor(this.r() * K.length)], W = [...new Set(this.B.map((t) => t.ward).filter((w) => w >= 0 && w < 8))]; s.fair = { k, w: W[floor(this.r() * W.length)] }; s.note = k === 'hot' ? msg('{0} đang đắt khách!', msg(WARDS[s.fair.w].name)) : msg('Phiên chợ mới: {0}', msg(FAIRS[k][0])); this.ev.push('market', { b: k }); if (k === 'fee') for (const i of this.alive()) this.money(i, -min(s.cash[i], 10 * this.B.reduce((a, _, t) => a + (s.own[t] === i ? s.lvl[t] : 0), 0))) }
  private close() {
    const s = this.state, P = this.ctx.players, o = P.map((_, i) => i).sort((a, b) => (s.out[a] || 0) - (s.out[b] || 0) || this.worth(b) - this.worth(a)); s.win = o[0]; s.note = msg('{0} phát tài!', this.nm(o[0])); this.go('stop', 0); s.t = 3.5; this.ev.push('win', { a: o[0] }); this.rank = o
  }
  private rank: number[] = []

  // ---- Đấu giá và đổi đất
  private auction(t: number) { const s = this.state; s.auc = { tile: t, bid: 0, by: -1, pass: s.out.map((o) => (o ? 1 : 0)) }; s.note = msg('Đấu giá {0}', msg(this.B[t].name)); this.ev.push('auction', { b: t }); this.go('auction', 9); this.alive().forEach((i) => this.buzz(i, 60)) }
  private bid(i: number, v: number) { const s = this.state, a = s.auc; if (s.phase !== 'auction' || !a || a.pass[i] || a.by === i || ![10, 50, 100].includes(v)) return; const n = a.bid + v; if (n > s.cash[i]) return; a.bid = n; a.by = i; s.time = max(s.time, 5); this.ev.push('bid', { a: i, b: n }); this.wait = 0.5 + this.r() * 0.7 }
  private pass(i: number) { const s = this.state, a = s.auc; if (s.phase !== 'auction' || !a || a.by === i) return; a.pass[i] = 1 }
  private sold() { const s = this.state, a = s.auc!; s.auc = null; if (a.by >= 0) { this.money(a.by, -a.bid); this.take(a.by, a.tile) } else s.note = msg('Không ai mua {0}', msg(this.B[a.tile].name)); this.leave() }
  fits(q: Deal) { const s = this.state, ok = (i: number, l: number[]) => l.length <= 6 && new Set(l).size === l.length && l.every((t) => s.own[t] === i && this.ward(this.B[t].ward).every((k) => !s.lvl[k] || s.own[k] !== i)); return q.to !== q.from && q.to >= 0 && q.to < this.N && !s.out[q.to] && ok(q.from, q.give) && ok(q.to, q.get) && q.give.length + q.get.length > 0 && (q.cash >= 0 ? s.cash[q.from] >= q.cash : s.cash[q.to] >= -q.cash) }
  private reply(yes: boolean) { const s = this.state, q = s.deal!; s.deal = null; if (yes && this.fits(q)) { q.give.forEach((t) => (s.own[t] = q.to)); q.get.forEach((t) => (s.own[t] = q.from)); this.money(q.from, -q.cash); this.money(q.to, q.cash); s.note = msg('{0} và {1} đã đổi đất', this.nm(q.from), this.nm(q.to)); this.ev.push('swap', { a: q.from, b: q.to }) } else s.note = msg('{0} không đồng ý', this.nm(q.to)); this.go(this.after); s.time = max(8, min(this.limit, 20)); s.full = s.time }
  /** Giá trị một nhóm đất với người i nếu người đó giữ đúng danh sách này. */
  private value(i: number, own: (t: number) => boolean) { let v = 0; for (let w = 0; w < 9; w++) { const g = this.ward(w), k = g.filter(own); if (!g.length) continue; const base = k.reduce((a, t) => a + this.B[t].price * (this.state.mort[t] ? 0.5 : 1), 0); v += base * (w === 8 ? 0.7 + k.length * 0.2 : k.length === g.length ? 2.1 : k.length === g.length - 1 && k.length ? 1.2 : 1) } void i; return v }
  private judge(i: number, q: Deal) { const s = this.state, me = q.from === i, mine = me ? q.give : q.get, his = me ? q.get : q.give, j = me ? q.to : q.from, own = (k: number) => (t: number) => s.own[t] === k, gain = this.value(i, (t) => (own(i)(t) && !mine.includes(t)) || his.includes(t)) - this.value(i, own(i)) + (me ? -q.cash : q.cash), foe = this.value(j, (t) => (own(j)(t) && !his.includes(t)) || mine.includes(t)) - this.value(j, own(j)) + (me ? q.cash : -q.cash); return gain - max(0, foe) * [0, 0.25, 0.45][this.lvl] }
  private offer(i: number): Deal | null { const s = this.state; let best: Deal | null = null, bv = 20; for (let w = 0; w < 8; w++) { const g = this.ward(w), miss = g.filter((t) => s.own[t] !== i); if (miss.length !== 1 || g.length < 2 || s.own[miss[0]] < 0) continue; const j = s.own[miss[0]], give = [[] as number[], ...this.B.map((_, t) => t).filter((t) => s.own[t] === i && !g.includes(t)).map((t) => [t])]; for (const l of give) for (const c of [0, 100, 200, 350, 500]) { const q = { from: i, to: j, give: l, get: miss, cash: c }; if (s.cash[i] - c < 80 || !this.fits(q)) continue; const v = this.judge(i, q); if (this.judge(j, q) > 10 && v > bv) { bv = v; best = q } } } return best }

  // ---- Máy
  private need(i: number) { const s = this.state; let m = 0; for (let t = 0; t < this.B.length; t++) if (s.own[t] >= 0 && s.own[t] !== i) m = max(m, this.fee(t, i)); return [40, 90, 130][this.lvl] + m * [0.1, 0.3, 0.45][this.lvl] }
  private cap(i: number, t: number) { const s = this.state, g = this.ward(this.B[t].ward), k = g.filter((q) => s.own[q] === i).length, block = g.some((q) => s.own[q] >= 0 && s.own[q] !== i && g.filter((z) => s.own[z] === s.own[q]).length === g.length - 1); return min(s.cash[i] - this.need(i) * 0.6, this.B[t].price * ([0.7, 0.85, 0.9][this.lvl] + (k === g.length - 1 && k ? 0.9 : k ? 0.25 : 0) + (block && this.lvl ? 0.4 : 0))) }
  private think(i: number) {
    const s = this.state, A = (a: string, v?: number) => this.act(i, { a, v }), left = s.cash[i] - this.need(i), mine = this.B.map((_, t) => t).filter((t) => s.own[t] === i)
    switch (s.phase) {
      case 'roll': case 'end': {
        const up = mine.filter((t) => this.canBuild(i, t) && this.cost(i, t) <= left).sort((a, b) => (FEE[s.lvl[b] + 1] - FEE[s.lvl[b]]) * this.B[b].price / this.cost(i, b) - (FEE[s.lvl[a] + 1] - FEE[s.lvl[a]]) * this.B[a].price / this.cost(i, a)); if (up.length && (this.lvl || this.r() < 0.5)) { A('up', up[0]); this.wait = 0.45; return }
        const bk = mine.find((t) => s.mort[t] && this.redeem(i, t) < left - 100); if (bk !== undefined) { A('back', bk); this.wait = 0.4; return }
        if (s.phase === 'end') return A('skip'); if (!this.tried && this.lvl && this.r() < 0.5) { const q = this.offer(i); this.tried = max(1, this.tried); if (q) { this.act(i, { a: 'deal', to: q.to, c: q.give, col: q.get, v: q.cash }); return } }
        if (s.stuck[i] && (s.keep[i].includes('pass') || (left > 200 && s.own.includes(-1)))) A('bail'); return A('roll', this.lvl === 2 && s.own.every((o) => o >= 0) && this.risk(i, 1) < this.risk(i, 2) ? 1 : 2)
      }
      case 'nudge': { const p = (k: number) => { const t = (s.pos[i] + max(1, s.dice[0] + s.dice[1] + k)) % this.B.length, b = this.B[t]; return s.own[t] < 0 && b.price ? (left > b.price ? b.price * 0.6 : -10) : b.kind === 'jam' ? -90 : b.kind === 'tax' ? -80 : b.kind === 'gate' ? 60 : b.kind === 'tea' ? 50 : b.kind === 'fair' ? 60 : -this.fee(t, i) }; return A('nudge', [0, 1, -1].sort((a, b) => p(b) - p(a))[0]) }
      case 'buy': return A(this.price(i, s.tile) <= max(left * 1.15, 0) || (this.cap(i, s.tile) >= this.price(i, s.tile)) ? 'buy' : 'skip')
      case 'ferry': { const o = this.B.map((_, t) => t).filter((t) => this.B[t].kind === 'dock' && t !== s.pos[i]), f = o.find((t) => s.own[t] < 0 && left > 260); return f !== undefined ? A('sail', f) : A('skip') }
      case 'fair': return A('lamp', mine.filter((t) => this.B[t].kind === 'shop').sort((a, b) => this.fee(b) - this.fee(a))[0])
      case 'debt': return this.sellOne(i)
    }
  }
  private risk(i: number, k: number) { let m = 0, w = 0; for (let a = 1; a <= 6; a++) for (let b = k === 1 ? 0 : 1; b <= (k === 1 ? 0 : 6); b++) { m += this.fee((this.state.pos[i] + a + b) % this.B.length, i); w++ } return m / w }
  private sellOne(i: number) { const s = this.state, m = this.B.map((_, t) => t).filter((t) => s.own[t] === i), a = m.filter((t) => this.canLoan(i, t)).sort((x, y) => Number(this.whole(i, this.B[x].ward)) - Number(this.whole(i, this.B[y].ward)) || this.B[x].price - this.B[y].price)[0], b = m.filter((t) => this.canSell(i, t)).sort((x, y) => this.B[x].price - this.B[y].price)[0]; if (a !== undefined) this.act(i, { a: 'loan', v: a }); else if (b !== undefined) this.act(i, { a: 'sell', v: b }); else this.bust(i); this.wait = 0.35 }

  step(dt: number) {
    const s = this.state, i = s.turn; if (s.phase === 'over') return; this.wait -= dt
    switch (s.phase) {
      case 'draft': s.time -= dt; if (this.wait <= 0) { this.wait = 0.35; const b = s.role.findIndex((r, k) => !r && this.auto(k)); if (b >= 0) this.role(b, s.pick[b][floor(this.r() * 3)]) } if (s.time <= 0) s.role.forEach((r, k) => !r && this.role(k, s.pick[k][0])); if (s.role.every(Boolean)) { this.ev.push('turn', { a: i }); s.note = 'Đi chợ thôi!'; this.go('roll') } return
      case 'dice': s.t -= dt; if (s.t <= 0) this.rolled(); return
      case 'card': s.t -= dt; if (s.t <= 0) this.news(); return
      case 'stop': s.t -= dt; if (s.t > 0) return; if (s.win < 0) return this.next(); s.phase = 'over'; { const P = this.ctx.players; this.ctx.end({ title: msg('{0} phát tài!', this.nm(s.win)), rows: this.rank.map((k, q) => ({ id: P[k].id, name: P[k].name, color: P[k].color, rank: q + 1, detail: s.out[k] ? msg('sập tiệm') : msg('gia tài {0}, thu {1}, trả {2}', rd(this.worth(k)), s.got[k], s.paid[k]) })) }) } return
      case 'move': { const m = s.mv!; m.t += dt; if (m.t < m.d) return; const L = this.B.length, e = m.from + m.n; s.mv = null; s.pos[i] = ((e % L) + L) % L; this.land(i, m.n > 0 && e >= L); return }
      case 'auction': { const a = s.auc!; s.time -= dt; const live = this.alive().filter((k) => !a.pass[k] && k !== a.by); if (this.wait <= 0) { this.wait = 0.45 + this.r() * 0.6; const c = this.mix(live.filter((k) => this.auto(k))); for (const k of c) { const room = this.cap(k, a.tile) - a.bid; if (room < 10) { a.pass[k] = 1; continue } this.bid(k, room > 160 ? 100 : room > 70 ? 50 : 10); break } } if (s.time <= 0 || (!live.length && (a.by >= 0 || this.alive().every((k) => a.pass[k])))) this.sold(); return }
      case 'deal': s.time -= dt; if (this.auto(s.deal!.to) ? this.wait <= 0 : s.time <= 0) this.reply(this.auto(s.deal!.to) && this.judge(s.deal!.to, s.deal!) > 0); return
    }
    s.time -= dt; if (this.auto(i)) { if (this.wait <= 0) this.think(i); return }
    if (s.time > 0) return
    if (s.phase === 'roll') this.roll(2); else if (s.phase === 'nudge') this.act(i, { a: 'nudge', v: 0 }); else if (s.phase === 'debt') this.sellOne(i); else this.act(i, { a: 'skip' })
  }
}
const list = (l: unknown) => (Array.isArray(l) ? l.map(Number).filter(Number.isInteger).slice(0, 6) : [])
