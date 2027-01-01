import { say as speak, voiceOf } from '@arcade/sdk/speech'
import { onLadder, placeOf, tableNote, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { sfx } from '@arcade/sdk/audio'
import { CardTable, TOP, type Card } from '@arcade/cards/table'
import * as THREE from 'three'
import { drawUno } from './faces'
import { COLOR_NAME, COLORS, FOUR, TABLES } from './rules'
import type { UnoGame } from './sim'

export function createView(el: HTMLElement, ctx: ViewCtx): GameView<UnoGame> {
  const T = new CardTable(el, ctx, { felt: '#2b3f78', line: '#9ab4ff', back: ['#241c3c', '#ffb61e'], faces: 54, draw: drawUno, deck: [-0.78, 0], title: 'Lá Cuối' })
  // Vòng màu đang đánh và các mũi tên chạy theo chiều
  const glow = new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false })
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.035, 8, 48).rotateX(Math.PI / 2), glow)
  ring.position.set(0.5, TOP + 0.01, 0)
  const N = 10, s = new THREE.Shape([[-0.09, -0.08], [0.03, 0], [-0.09, 0.08], [0, 0.08], [0.12, 0], [0, -0.08]].map(([x, y]) => new THREE.Vector2(x, y)))
  const arrows = new THREE.InstancedMesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.75, toneMapped: false, side: THREE.DoubleSide }), N)
  arrows.position.y = TOP + 0.004; arrows.frustumCulled = false
  T.scene.add(ring, arrows)
  const d = new THREE.Object3D(), at = (id: string) => ctx.players.findIndex((p) => p.id === id), nm = (id: string) => ctx.players[at(id)]?.name ?? ''
  let say = '', sayT = 0, spin = 0, flow = 1, uno = -1, unoT = 0
  const tell = (t: string, s = 2.2) => { say = t; sayT = s }
  return {
    render(g, dt) {
      sayT -= dt; unoT -= dt
      const spread = (k: number) => Math.sin(k * 12.9898) * 0.5
      const cards: Card[] = []
      for (let i = 0; i < Math.min(6, Math.ceil(g.deck / 12)); i++) cards.push({ id: 'd' + i, face: -1, x: -0.78, z: 0, y: i * 0.014, yaw: spread(i) * 0.08, s: 1.05 })
      g.pile.forEach((p, i) => cards.push({ id: 'p' + p.k, face: p.c, x: 0.5 + spread(p.k) * 0.1, z: spread(p.k + 9) * 0.1, y: 0.006 + i * 0.012, yaw: spread(p.k + 3) * 0.5, up: true, s: 1.3, from: p.s < 0 ? undefined : p.s }))
      g.seats.forEach((q, i) => cards.push(...T.fan(i, q.hand ?? Array(q.n).fill(-1), q.hand ? { up: true, s: 0.72, gap: 0.26, wide: 1.9 } : { wide: 1.3 })))
      ;(glow.color as THREE.Color).lerp(new THREE.Color(COLORS[g.color]), 1 - Math.exp(-8 * dt))
      flow += (g.dir - flow) * (1 - Math.exp(-6 * dt)); spin += flow * dt * 0.45
      for (let i = 0; i < N; i++) { const a = spin + (i / N) * Math.PI * 2; d.position.set(Math.sin(a) * 1.36, 0, Math.cos(a) * 1.08); d.rotation.y = a + (g.dir < 0 ? Math.PI : 0); d.scale.setScalar(1.25); d.updateMatrix(); arrows.setMatrixAt(i, d.matrix) }
      arrows.instanceMatrix.needsUpdate = true
      const who = ctx.players[g.turn].name
      const main = g.phase === 'over' ? tr('{0} hết bài trước!', ctx.players[g.win].name) : g.phase === 'deal' ? (onLadder(ctx.options) ? tr(placeOf(ctx.options)) : tr('Chia bài')) : sayT > 0 ? say : tr('Lượt của {0}', who)
      const sub = g.phase === 'over' ? '' : g.phase === 'deal' && onLadder(ctx.options) ? tr(tableNote(ctx.options, TABLES)) : g.pend ? tr('Đang dồn {0} lá phạt', g.pend) : tr('Đang đánh màu {0}', tr(COLOR_NAME[g.color]))
      T.frame({
        cards, turn: g.phase === 'over' ? -1 : g.turn, main, sub, time: g.phase === 'turn' || g.phase === 'drawn' ? g.time : 0, limit: Number(ctx.options.time) || 20, cheer: g.phase === 'over' ? g.win : undefined,
        tags: g.seats.map((q, i) => ({ tag: g.risk === i ? tr('Quên hô?') : unoT > 0 && uno === i ? tr('Lá cuối!') : tr('{0} lá', q.n), hot: g.risk === i || q.n === 1 })), ev: g.ev,
        onEvent(e) {
          const i = at(e.a)
          if (e.k === 'play') { sfx('card', 0.9); T.burst(0.5, 0, COLORS[g.color], e.b === FOUR ? 40 : 14); if (e.b === FOUR) { sfx('zap', 0.7); tell(tr('{0} ra lá +4!', nm(e.a))) } }
          if (e.k === 'skip') { sfx('lose', 0.35); T.react(i, 'sad'); tell(tr('{0} mất lượt', nm(e.a))) }
          if (e.k === 'trade') { sfx('zap', 0.6); T.react(at(e.b), 'sad'); T.react(i, 'hop'); tell(tr('{0} đổi bài với {1}', nm(e.a), nm(e.b)), 2.8) }
          if (e.k === 'spin') { sfx('deal', 0.7); tell(tr('Số 0: mọi người chuyền bài!'), 2.8) }
          if (e.k === 'draw') sfx('card', 0.6)
          if (e.k === 'punish') { sfx('hurt', 0.8); T.react(i, 'sad'); tell(tr('{0} rút phạt {1} lá', nm(e.a), e.b)) }
          if (e.k === 'uno') { sfx('go', 0.5); speak('last' + voiceOf(i), 1, 'p' + i); uno = i; unoT = 2.5; T.react(i, 'hop'); tell(tr('{0} hô lá cuối!', nm(e.a))) }
          if (e.k === 'caught') { sfx('down', 0.7); T.react(i, 'sad'); tell(tr('{0} bắt {1} quên hô, phạt 2 lá', nm(e.b), nm(e.a)), 2.8) }
          if (e.k === 'mix' || e.k === 'deal') sfx('deal', 0.7)
          if (e.k === 'win') { sfx('win'); T.confetti(i) }
        },
      }, dt)
    },
    resize: () => T.resize(), seatAt: T.seatAt, react: (i, good) => T.react(i, good ? 'hop' : 'sad'), dispose: () => T.dispose(),
  }
}
