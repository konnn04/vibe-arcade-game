import { EventLog, rng, type GameHost, type HostCtx, type Rng } from '@arcade/sdk'

export interface CardState { phase: string; t: number; turn: number; time: number }
/** Khung chung cho game bài theo lượt: nhận lệnh một lần, máy thay người vắng mặt, đếm giờ suy nghĩ. */
// Máy ghế nào cũng dùng chung trình độ, trừ người vắng mặt được thay bằng máy vừa.
export abstract class CardSim<S extends CardState> implements GameHost<S> {
  abstract state: S
  protected ev = new EventLog()
  protected r: Rng
  protected limit: number
  /** 0 dễ, 1 vừa, 2 khó. */
  protected skill = 1
  protected who: { bot: boolean; auto: boolean; think: number }[]
  private seen = new Map<string, number>()
  constructor(protected ctx: HostCtx) {
    this.r = rng(ctx.seed)
    this.limit = Number(ctx.options.time) || 30
    this.who = ctx.players.map((p) => ({ bot: p.bot, auto: false, think: 0 }))
  }
  protected abstract cmd(i: number, d: any): void
  abstract step(dt: number): void
  abstract hud(id: string): unknown
  abstract snapshot(): S
  protected at = (id: string) => this.ctx.players.findIndex((p) => p.id === id)
  protected wit = (i: number) => (this.who[i].bot ? this.skill : 1)
  protected auto = (i: number) => this.who[i].bot || this.who[i].auto
  protected go(p: S['phase']) { this.state.phase = p; this.state.t = 0 }
  /** Báo cho điện thoại của người thật. */
  protected ping(i: number, v: number | number[], sound?: string) { if (this.who[i].bot) return; this.ctx.vibrate(this.ctx.players[i].id, v); if (sound) this.ctx.sound(this.ctx.players[i].id, sound) }
  input(id: string, d: any) {
    // Tay cầm nhắc lại lệnh cuối liên tục; n tăng mới là lệnh mới.
    const i = this.at(id), n = Number(d?.n) || 0, old = this.seen.get(id) ?? 0
    if (i < 0) return
    if (n <= old) { if (n < old) this.seen.set(id, n); return }
    this.seen.set(id, n)
    this.cmd(i, d)
  }
  setOnline(id: string, on: boolean) { const w = this.who[this.at(id)]; if (w) { w.auto = !on; w.think = 2; this.seen.delete(id) } }
}
