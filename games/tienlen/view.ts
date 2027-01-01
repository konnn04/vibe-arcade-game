import { onLadder, placeOf, tableNote, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { TABLES } from './rules'
import { sfx } from '@arcade/sdk/audio'
import { drawCard52, nameOf } from '@arcade/cards'
import { CardTable, type Card } from '@arcade/cards/table'
import type { TLGame } from './sim'

const RANK = ['', 'Nhất', 'Nhì', 'Ba', 'Bét']
export function createView(el: HTMLElement, ctx: ViewCtx): GameView<TLGame> {
  const T = new CardTable(el, ctx, { felt: '#1f6a4c', line: '#ffd98a', faces: 52, draw: drawCard52, deck: [0, -0.5], title: 'Tiến Lên' })
  const at = (id: string) => ctx.players.findIndex((p) => p.id === id), nm = (id: string) => ctx.players[at(id)]?.name ?? ''
  let say = '', sayT = 0
  const tell = (t: string, s = 2.4) => { say = t; sayT = s }
  return {
    render(g, dt) {
      sayT -= dt
      const cards: Card[] = [], top = g.pile.length ? g.pile[g.pile.length - 1].g : 0
      // Ba lượt đánh gần nhất: lượt mới ở gần, lượt cũ lùi ra sau và tối đi
      for (const p of g.pile) {
        const d = top - p.g
        if (d > 2) continue
        const s = [1.18, 0.86, 0.74][d], gap = Math.min(0.46 * s, 3.1 / p.m), sh = Math.sin(p.g * 7.3)
        cards.push({ id: 'p' + p.k, face: p.c, x: (p.j - (p.m - 1) / 2) * gap + sh * 0.12 * (1 + d), z: 0.34 - d * 0.62, y: p.j * 0.012 + (2 - d) * 0.03, yaw: sh * 0.07, up: true, s, dim: d > 0, from: p.s })
      }
      g.seats.forEach((q, i) => cards.push(...T.fan(i, q.hand ?? Array(q.n).fill(-1), q.hand ? { up: true, s: 0.72, gap: 0.28, wide: 2 } : { gap: 0.11 })))
      const over = g.phase === 'over'
      const main = over ? (g.white ? tr('{0} tới trắng!', ctx.players[g.win].name) : tr('{0} về nhất!', ctx.players[g.win].name)) : g.phase === 'deal' ? (onLadder(ctx.options) ? tr(placeOf(ctx.options)) : tr('Chia bài')) : sayT > 0 ? say : tr('Lượt của {0}', ctx.players[g.turn].name)
      const sub = over ? (g.white ? tr(g.white) : '') : g.phase === 'deal' && onLadder(ctx.options) ? tr(tableNote(ctx.options, TABLES)) : g.must >= 0 ? tr('Lượt đầu phải có {0}', nameOf(g.must)) : g.on ? tr('{0} đang giữ bàn', ctx.players[g.on.s].name) : g.phase === 'turn' ? tr('Vòng mới, đánh gì cũng được') : ''
      T.frame({
        cards, turn: over ? -1 : g.turn, main, sub, time: g.phase === 'turn' ? g.time : 0, limit: Number(ctx.options.time) || 30, cheer: over ? g.win : undefined, ev: g.ev,
        tags: g.seats.map((q) => ({ tag: over ? `${q.cong ? tr('Cóng') : tr(RANK[q.rank === g.seats.length ? 4 : q.rank])} ${q.pts > 0 ? '+' : ''}${q.pts}` : q.cong ? tr('Cóng') : q.rank ? tr(RANK[q.rank]) : q.passed ? tr('Bỏ lượt') : tr('{0} lá', q.n), hot: q.rank === 1 || (q.n === 1 && !q.passed), off: !over && (q.passed || q.cong) })),
        onEvent(e) {
          const i = at(e.a)
          if (e.k === 'deal') sfx('deal', 0.7)
          if (e.k === 'play') { sfx('card', 1); sfx('stone', e.b === 'quad' || e.b === 'pairs' ? 0.8 : 0.35); if (e.b === 'quad' || e.b === 'pairs') T.burst(0, 0.3, '#ffb61e', 50) }
          if (e.k === 'pass') sfx('click', 0.8)
          if (e.k === 'sweep') sfx('deal', 0.4)
          if (e.k === 'chop') { sfx('boom', 0.6); T.burst(0, 0.3, '#ff4b3e', 60); T.react(i, 'hop'); T.react(at(e.b), 'sad'); tell(tr('{0} chặt {1}!', nm(e.a), nm(e.b)), 3) }
          if (e.k === 'cong') { sfx('lose', 0.6); T.react(i, 'sad'); tell(tr('{0} bị cóng', nm(e.a))) }
          if (e.k === 'out') { sfx('pickup'); T.confetti(i); T.react(i, 'hop'); tell(e.b === 1 ? tr('{0} về nhất!', nm(e.a)) : tr('{0} hết bài', nm(e.a))) }
          if (e.k === 'win') { sfx('win'); T.confetti(i) }
        },
      }, dt)
    },
    resize: () => T.resize(), seatAt: T.seatAt, react: (i, good) => T.react(i, good ? 'hop' : 'sad'), dispose: () => T.dispose(),
  }
}
