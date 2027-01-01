import { onLadder, placeOf, tableNote, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { sfx } from '@arcade/sdk/audio'
import { mesh, paint, tint } from '@arcade/kit3d'
import { drawCard52 } from '@arcade/cards'
import { CardTable, parts, TOP, type Card } from '@arcade/cards/table'
import * as THREE from 'three'
import { HAND_NAME, TABLES, TRICKS, type Hand, type Trick } from './rules'
import type { XDGame } from './sim'

export function createView(el: HTMLElement, ctx: ViewCtx): GameView<XDGame> {
  const T = new CardTable(el, ctx, { felt: '#7a2436', line: '#ffcf7a', faces: 52, draw: drawCard52, deck: [0, 0], title: 'Xì Dách' })
  const at = (id: string) => ctx.players.findIndex((p) => p.id === id), nm = (id: string) => ctx.players[at(id)]?.name ?? '', n = ctx.players.length
  // Chồng chip mức đặt trước mặt từng người
  const vc = paint({ roughness: 0.4 }), chips = ctx.players.map((p, i) => { const g = tint(parts.chip, p.color), grp = new THREE.Group(), [x, z] = T.spot(i, 0.84); for (let k = 0; k < 4; k++) { const m = mesh(g, vc); m.position.set(Math.sin(k * 5) * 0.012, 0.02 + k * 0.034, Math.cos(k * 3) * 0.012); m.scale.setScalar(1.35); grp.add(m) } grp.position.set(x, TOP, z); T.scene.add(grp); return grp })
  let say = '', sayT = 0
  const tell = (t: string, s = 2.2) => { say = t; sayT = s }
  return {
    render(g, dt) {
      sayT -= dt
      const cards: Card[] = []
      for (let i = 0; i < 5; i++) cards.push({ id: 'd' + i, face: -1, x: 0, z: 0, y: i * 0.014, yaw: Math.sin(i * 9) * 0.05, s: 0.95 })
      g.seats.forEach((q, i) => cards.push(...T.fan(i, q.hand ?? Array(q.n).fill(-1), { r: 1.55, s: q.open ? (n > 6 ? 0.78 : 0.92) : 0.72, up: q.open, gap: q.open ? (n > 6 ? 0.22 : 0.32) : 0.2, wide: 1.4 })))
      chips.forEach((c, i) => { const b = g.seats[i].bet; c.children.forEach((m, k) => (m.visible = k < (b >= 20 ? 4 : b >= 10 ? 2 : b ? 1 : 0))) })
      const boss = ctx.players[g.dealer].name
      const main = g.phase === 'over' ? tr('Hết ván') : g.phase === 'bet' ? (onLadder(ctx.options) && g.round === 1 ? tr(placeOf(ctx.options)) : tr('Đặt điểm')) : g.phase === 'deal' ? tr('Chia bài') : sayT > 0 ? say : g.phase === 'draw' ? tr('Các nhà con rút bài') : g.phase === 'dealer' ? tr('Nhà cái {0} xét bài', boss) : tr('Lật bài')
      T.frame({
        cards, turn: g.turn, main, sub: g.phase === 'bet' && g.round === 1 && onLadder(ctx.options) ? tr(tableNote(ctx.options, TABLES)) : tr('Vòng {0}/{1} · Nhà cái: {2}', g.round, g.rounds, boss), time: g.phase === 'bet' || g.phase === 'draw' || g.phase === 'dealer' ? g.time : 0, limit: g.phase === 'bet' ? 12 : Number(ctx.options.time) || 30, ev: g.ev,
        tags: g.seats.map((q, i) => {
          const sg = q.gain > 0 ? '+' + q.gain : String(q.gain)
          const hand = q.open ? (q.kind && q.kind !== 'plain' ? tr(HAND_NAME[q.kind]) : tr('{0} nút', q.total ?? 0)) + ' · ' + (q.gain ? sg : tr('hoà')) : ''
          return { tag: hand || (i === g.dealer ? tr('Nhà cái · {0} điểm', q.pts) : g.phase === 'draw' ? (q.done ? tr('Dằn') : tr('Đang rút…')) : tr('{0} điểm', q.pts)), hot: q.open && q.gain > 0, off: q.open && q.gain < 0 }
        }),
        onEvent(e) {
          const i = at(e.a)
          if (e.k === 'round') sfx('deal', 0.7)
          if (e.k === 'bet') sfx('chips', 0.8)
          if (e.k === 'hit') sfx('card', 0.8)
          if (e.k === 'trick') { sfx('zap', 0.5); T.react(i, 'hop'); const [x, z] = T.spot(i, 1); T.burst(x, z, '#b98cff', 20); tell(tr('{0} dùng lá mánh: {1}', nm(e.a), tr(TRICKS[e.b as Trick].name))) }
          if (e.k === 'stand') sfx('click')
          if (e.k === 'lucky') { sfx('win', 0.8); T.confetti(i); T.react(i, 'hop'); tell(tr('{0} có {1}!', nm(e.a), tr(HAND_NAME[e.b as Hand])), 3) }
          if (e.k === 'gain') { sfx('chips', 1); sfx('heal', 0.7); T.react(i, 'hop'); const [x, z] = T.spot(i, 0.92); T.burst(x, z, '#ffd23f', 18) }
          if (e.k === 'loss') { sfx('chips', 0.6); T.react(i, 'sad') }
          if (e.k === 'win') { sfx('win'); const w = g.seats.reduce((a, q, k) => (q.pts > g.seats[a].pts ? k : a), 0); T.confetti(w); T.react(w, 'hop') }
        },
      }, dt)
    },
    resize: () => T.resize(), seatAt: T.seatAt, react: (i, good) => T.react(i, good ? 'hop' : 'sad'), dispose: () => T.dispose(),
  }
}
