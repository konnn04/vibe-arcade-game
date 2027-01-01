import { clamp, damp, EventReader, lerpAngle, onLadder, placeOf, tableNote, tr, type GameEvent, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { Hero, mesh, paint, Particles, POSES, Stage, tint, type Pose } from '@arcade/kit3d'
import * as THREE from 'three'
import './hud.css'
import { A, B, Cards, Chips, parts, saloon, TOP, type CardAt } from './scene'
import { EMOTES, STYLE_NAME, TABLES } from './rules'
import type { Act, PKGame } from './sim'

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const { min, max, sin, cos, PI, abs } = Math
export const ACT_NAME: Record<Act, string> = { '': '', sb: 'Mù nhỏ', bb: 'Mù lớn', ante: 'Ante', check: 'Xem', call: 'Theo', bet: 'Đặt', raise: 'Tố', allin: 'TẤT TAY', fold: 'Bỏ', muck: 'Úp bài', show: 'Lật bài', win: 'Thắng' }
const num = (v: number) => v.toLocaleString('de-DE')

/** Một đống chip đang bay từ chỗ này sang chỗ khác; seat là người đang đẩy hoặc kéo nó. */
interface Flight { amt: number; from: string; to: string; seat: number; t: number; dur: number }
interface Seat {
  root: THREE.Group; body: THREE.Group; hero: Hero; pos: THREE.Vector3; dir: THREE.Vector3; side: THREE.Vector3
  stack: THREE.Vector3; bet: THREE.Vector3; shown: THREE.Vector3; hold: THREE.Vector3
  el: HTMLElement; betEl: HTMLElement; key: string; sized: string; wide: number; high: number; ledger: number; look: number; hop: number; sad: number; knock: number; toss: number; bubble: number; say: HTMLElement; w: number; hand: THREE.Vector3; eq: number
}

export function createView(el: HTMLElement, ctx: ViewCtx): GameView<PKGame> {
  const stage = new Stage(el, { maxDpr: 2 })
  const { scene, renderer } = stage
  stage.ambient('#2a1a20', '#7a4a32', '#e8a860', '#2a1a14', 0.5)
  renderer.toneMappingExposure = 1.1
  const { lamp } = saloon(scene)
  const n = ctx.players.length, fx = new Particles(900), chips = new Chips(scene), cards = new Cards(scene, () => sfx('card', 0.3))
  scene.add(fx.points)
  const vc = paint({ roughness: 0.55 })
  const button = mesh(tint(parts.button), vc); scene.add(button)
  const letterD = document.createElement('canvas'); letterD.width = letterD.height = 64
  { const g = letterD.getContext('2d')!; g.fillStyle = '#1b1530'; g.font = "800 52px 'Baloo 2', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('D', 32, 36) }
  const dTex = new THREE.CanvasTexture(letterD), dm = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: dTex, transparent: true })); dm.position.y = 0.064; button.add(dm)
  // Cỗ bài và chồng bài bỏ
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.64), new THREE.MeshStandardMaterial({ color: '#f4ead4', roughness: 0.8 })); deck.position.set(-1.15, TOP + 0.05, -0.82); deck.rotation.y = 0.2; deck.castShadow = true; scene.add(deck)
  const glow = new THREE.Mesh(new THREE.RingGeometry(0.66, 0.84, 44).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.85, toneMapped: false })); glow.position.y = 0.04; scene.add(glow)
  const spot = new THREE.PointLight('#ffd98a', 0, 3.4, 1.4); scene.add(spot)

  const hud = document.createElement('div')
  hud.className = 'pk-hud'
  hud.innerHTML = '<div class="pk-top"><b></b><small></small><div class="pk-time"><i></i></div></div><div class="pk-pot"></div><div class="pk-banner"></div><div class="pk-flash"></div>'
  stage.hud.append(hud)
  const q = (s: string) => hud.querySelector<HTMLElement>(s)!
  const [topEl, potEl, banner, flash] = [q('.pk-top'), q('.pk-pot'), q('.pk-banner'), q('.pk-flash')]

  const chairG = tint(parts.chair)
  const seats: Seat[] = ctx.players.map((p, i) => {
    const a = ((i + 0.5) / n) * PI * 2, pos = v3(sin(a) * (A + 0.68), 0, cos(a) * (B + 0.7)), dir = v3(-pos.x, 0, -pos.z).normalize(), side = v3(-dir.z, 0, dir.x)
    const at = (d: number, r: number, y = TOP) => pos.clone().addScaledVector(dir, d).addScaledVector(side, r).setY(y)
    const root = new THREE.Group(), body = new THREE.Group(), hero = new Hero(p.slot, p.color), chair = mesh(chairG, vc)
    root.position.copy(pos); root.rotation.y = Math.atan2(dir.x, dir.z)
    hero.root.scale.setScalar(1.24); body.position.set(0, 0.62, 0.12); body.add(hero.root)
    // Lưng ghế trong mô hình nằm ở -z nên quay theo người ngồi là đúng
    root.add(chair, body); scene.add(root)
    const e = document.createElement('div'); e.className = 'pk-seat'; e.style.setProperty('--c', p.color); e.innerHTML = '<b></b><span></span><em></em>'; hud.append(e)
    const betEl = document.createElement('div'); betEl.className = 'pk-bet'; hud.append(betEl)
    const say = document.createElement('div'); say.className = 'pk-say'; hud.append(say)
    return { root, body, hero, pos, dir, side, stack: at(1.02, 0.42), bet: at(1.88, 0), shown: at(1.38, -0.12), hold: at(0.98, -0.36, 1.46), el: e, betEl, key: '', sized: '', wide: 0, high: 0, ledger: 0, look: 0, hop: 0, sad: 0, knock: 0, toss: 0, bubble: 0, say, w: 0, hand: v3(), eq: -1 }
  })
  const potAt = v3(0, TOP, -0.72)
  const cam = new THREE.PerspectiveCamera(36, 1, 0.1, 60), cp = v3(0, 10.4, 6.4), cl = v3(0, 0.6, 0.2), wp = v3(), wl = v3(), V = v3()
  const evs = new EventReader()
  const flights: Flight[] = []
  const at = (id: string) => ctx.players.findIndex((p) => p.id === id), nm = (id: string) => ctx.players[at(id)]?.name ?? ''
  const layout = () => hud.style.setProperty('--u', String(clamp(min(stage.W / 66, stage.H / 37), 8, 40)))
  let time = 0, say = '', sayT = 0, shake = 0, flashK = 0, ready = false, boardSeen = 0, newAt = 0, beat = 0, dealAt = -9, pot = '', head = '', focus = 0, party = -1, partyT = 0, mood = ''
  const music = (m: 'saloon' | 'tense') => { if (m !== mood) { mood = m; playMusic(m) } }
  music('saloon')
  layout()
  const tell = (t: string, s = 2.4) => { say = t; sayT = s }
  const key = (i: number, k: 's' | 'b') => k + i
  const pointOf = (k: string) => (k === 'pot' ? potAt : k[0] === 's' ? seats[+k.slice(1)].stack : seats[+k.slice(1)].bet)
  const fly = (amt: number, from: string, to: string, seat: number, delay = 0, dur = 0.55) => flights.push({ amt, from, to, seat, t: -delay, dur })
  /** Số hiển thị ở một chỗ: số thật trừ đi phần đang bay tới, cộng phần chưa kịp rời đi. */
  const shownAt = (k: string, real: number) => flights.reduce((v, f) => v + (f.to === k ? -f.amt : f.from === k && f.t < 0 ? f.amt : 0), real)

  function onEvent(e: GameEvent, g: PKGame) {
    const i = at(e.a), o = seats[i]
    const bet = () => { if (!o || !e.b) return; o.ledger += e.b; fly(e.b, key(i, 's'), key(i, 'b'), i) }
    switch (e.k) {
      case 'hand': dealAt = time; boardSeen = 0; party = -1; banner.className = 'pk-banner'; for (const s of seats) s.eq = -1; sfx('deal', 0.8); music('saloon'); if (onLadder(ctx.options) && e.a === 1) tell(tr(tableNote(ctx.options, TABLES)), 3.5); break
      case 'post': bet(); sfx('chips', 0.5); break
      case 'check': o.knock = 0.75; sfx('wood', 0.9); setTimeout(() => sfx('wood', 0.7), 160); break
      case 'call': bet(); sfx('chips', 0.8); break
      case 'bet': case 'raise': bet(); sfx('chips', 1); setTimeout(() => sfx('chips', 0.7), 130); o.hop = max(o.hop, 0.25); break
      case 'allin': bet(); sfx('chips', 1); setTimeout(() => sfx('chips', 1), 100); setTimeout(() => sfx('heart', 1), 260); shake = 1; flashK = 0.5; music('tense'); tell(tr('{0} TẤT TAY {1}!', nm(e.a), num(g.seats[i].put)), 2.6); break
      case 'fold': o.toss = 0.6; sfx('swish', 0.5); sfx('card', 0.5); break
      case 'short': tell(tr('Tất tay thiếu mức tố: không mở lại lượt tố'), 3); break
      case 'return': o.ledger -= e.b; fly(e.b, key(i, 'b'), key(i, 's'), i, 0.1); break
      case 'collect': {
        let any = false
        seats.forEach((s, k) => { if (s.ledger > 0) { fly(s.ledger, key(k, 'b'), 'pot', -1, 0.4, 0.5); any = true } s.ledger = 0 })
        if (any) setTimeout(() => sfx('chips', 0.9), 420)
        break
      }
      case 'expose': tell(tr('Tất tay! Lật bài'), 2.4); sfx('gasp', 0.8); music('tense'); flashK = 0.35; break
      case 'board': newAt = time; sfx(e.a === 1 ? 'deal' : 'card', 0.9); break
      case 'show': sfx('card', 0.8); o.hop = max(o.hop, 0.2); if (e.b) tell(`${nm(e.a)}: ${tr(e.b)}`, 1.6); break
      case 'muck': sfx('swish', 0.4); o.sad = 1; break
      case 'win': {
        fly(e.b, 'pot', key(i, 's'), i, 0.45, 0.85); o.hop = 1.2; party = i; partyT = 3
        sfx('payout', 0.8); setTimeout(() => sfx('chips', 1), 500)
        const [x, y, z] = [o.stack.x, TOP + 0.5, o.stack.z]
        fx.emit({ x, y, z, n: 30, spread: 1.8, vy: 2, color: '#ffd23f', size: 0.1, life: 1.1, gravity: 3, glow: 0.8 })
        if (e.b > g.bb * 8) for (const c of ['#ff4b3e', '#ffb61e', '#2fb8ff', '#22c36b']) fx.emit({ x: o.pos.x, y: 2.6, z: o.pos.z, n: 16, spread: 2.4, vy: 3, color: c, size: 0.12, life: 1.6, gravity: 4 })
        break
      }
      case 'monster': setTimeout(() => sfx('crowd', 0.9), 200); shake = 0.6; break
      case 'bust': o.sad = 4; sfx('down', 0.8); tell(tr('{0} hết chip', nm(e.a)), 2.4); break
      case 'rebuy': sfx('chips', 1); o.sad = 0; o.hop = 1; tell(tr('{0} mua thêm chip', nm(e.a))); break
      case 'level': sfx('bell', 0.8); tell(tr('Mù tăng: {0}/{1}', num(g.sb || e.a), num(e.a)), 2.6); break
      case 'time': sfx('tick'); tell(tr('{0} xin thêm giờ', nm(e.a))); break
      case 'emote': o.say.textContent = tr(EMOTES[e.b]); o.bubble = 2.6; o.hop = max(o.hop, e.b === 3 ? 0 : 0.35); if (e.b === 3) o.sad = 1; sfx(e.b === 2 ? 'click' : e.b === 3 ? 'groan' : 'pickup', 0.6); break
      case 'over': sfx('win', 1); party = i; partyT = 9; o.hop = 6; break
    }
  }

  const cardList: CardAt[] = []
  function layoutCards(g: PKGame) {
    cardList.length = 0
    const win = g.result && (g.phase === 'show' || g.phase === 'end') && g.result.cards.length ? new Set(g.result.cards) : null
    // Lá mới nhất khi chạy bài tất tay úp một lúc rồi mới lật
    const hold = g.allin && g.phase === 'board' ? [0.7, 1.1, 1.7][g.street - 1] ?? 0 : 0.25
    if (g.board.length > boardSeen && time - newAt >= hold) { boardSeen = g.board.length; if (g.allin) { sfx('card', 1); shake = max(shake, g.street === 3 ? 0.7 : 0.3) } }
    boardSeen = min(boardSeen, g.board.length)
    g.board.forEach((c, k) => {
      const up = k < boardSeen, on = win?.has(c), wait = k < 3 ? k * 0.14 : 0
      cardList.push({ id: `b${g.hand}:${k}`, face: up ? c : -1, up, wait, p: v3((k - 2) * 0.6, TOP + 0.012 + (on ? 0.12 : !up ? 0.03 + abs(sin(time * 22)) * 0.015 * +(g.street === 3 && g.allin) : 0), 0.12 - (on ? 0.1 : 0)), yaw: 0, s: 1.22, dim: !!win && !on, glow: on })
    })
    const dealing = time - dealAt < 3
    g.seats.forEach((q, i) => {
      const o = seats[i]
      if (!q.n || q.folded || q.out) return
      for (let k = 0; k < q.n; k++) {
        const c = q.cards?.[k], mid = k - (q.n - 1) / 2, wait = dealing ? 0.25 + (k * n + ((i - g.btn - 1 + n) % n)) * 0.09 : 0, id = `h${g.hand}:${i}:${k}`
        if (c !== undefined) {
          const on = win?.has(c) && g.result!.seats.includes(i), gap = q.n > 2 ? 0.3 : 0.47
          cardList.push({ id, face: c, up: true, p: v3(o.shown.x + mid * gap, TOP + 0.02 + k * 0.006 + (on ? 0.14 : 0), o.shown.z), yaw: q.n > 2 ? -mid * 0.06 : 0, s: q.n > 2 ? 0.76 : 1.02, dim: !!win && !on, glow: on })
        } else {
          const d = mid * (q.n > 2 ? 0.075 : 0.13)
          cardList.push({ id, face: -1, stand: true, wait, p: o.hold.clone().addScaledVector(o.side, d).addScaledVector(o.dir, k * 0.008).setY(o.hold.y - abs(mid) * 0.02), yaw: Math.atan2(o.dir.x, o.dir.z), roll: -mid * (q.n > 2 ? 0.14 : 0.24), s: 0.86 })
        }
      }
    })
    cards.update(cardList, lastDt)
  }

  let lastDt = 0
  const tmp = v3()
  function seat(g: PKGame, i: number, dt: number) {
    const o = seats[i], p = g.seats[i], holding = p.n > 0 && !p.folded && !p.cards && !p.out
    o.hop = max(0, o.hop - dt * 0.8); o.sad = max(0, o.sad - dt * 0.55); o.knock = max(0, o.knock - dt); o.toss = max(0, o.toss - dt); o.bubble = max(0, o.bubble - dt)
    const on = g.phase === 'bet' && g.turn === i, gone = p.out && !p.cards
    let ly = 0
    const look = g.turn >= 0 && !on ? seats[g.turn].pos : party >= 0 && party !== i ? seats[party].pos : null
    if (look) { ly = Math.atan2(look.x - o.pos.x, look.z - o.pos.z) - o.root.rotation.y; ly = clamp(Math.atan2(sin(ly), cos(ly)), -0.9, 0.9) }
    o.look = lerpAngle(o.look, ly, 1 - Math.exp(-4 * dt))
    const base = POSES.table(time + i * 2), cheer = POSES.cheer(time), win = party === i && partyT > 0 && o.hop > 0.05 && !flights.some((f) => f.seat === i)
    let pose: Pose = { ...base, b: [on ? 0.2 : 0.06, 0, base.b![2], -0.34], h: [on ? 0.34 : 0.14, o.look, 0] }
    if (win) pose = { ...pose, b: [-0.05, 0, sin(time * 6) * 0.06, -0.34 + abs(sin(time * 7)) * 0.1], h: [-0.2, o.look, 0], l: cheer.l, r: cheer.r }
    else if (o.sad > 0 || gone) pose = { ...pose, b: [0.28, 0, 0, -0.36], h: [0.55, sin(time * 2) * 0.1, 0] }
    else if (p.folded) pose = { ...pose, b: [-0.1, 0, 0, -0.34], h: [0.02, o.look, 0] }
    o.hero.set(pose, dt, 10)
    if (win) return
    // Tay trái giữ bài; lúc bỏ thì vẩy bài ra giữa bàn
    if (holding) o.hero.reach(0, tmp.copy(o.hold).addScaledVector(o.side, -0.04).setY(o.hold.y - 0.2), 1)
    else if (o.toss > 0) { const k = sin((1 - o.toss / 0.6) * PI); o.hero.reach(0, tmp.copy(o.hold).addScaledVector(o.dir, k * 0.7).setY(o.hold.y - 0.2 - k * 0.15), min(1, o.toss * 4)) }
    // Tay phải: đẩy hoặc kéo chip đang bay, gõ bàn khi xem, mân mê chồng chip khi nghĩ
    const f = flights.find((f) => f.seat === i && f.t > -0.25 && f.t < f.dur)
    let w = 0
    if (f) { const k = clamp(f.t / f.dur, 0, 1); tmp.copy(pointOf(f.from)).lerp(pointOf(f.to), k * k * (3 - 2 * k)).addScaledVector(o.dir, f.to[0] === 's' ? 0.16 : -0.16).setY(TOP + 0.16); w = 1 }
    else if (o.knock > 0) { tmp.copy(o.pos).addScaledVector(o.dir, 1.0).addScaledVector(o.side, 0.1).setY(TOP + 0.08 + abs(sin(o.knock * 13)) * 0.2); w = 1 }
    else if (on && p.stack > 0) { tmp.copy(o.stack).setY(TOP + 0.34 + abs(sin(time * 5)) * 0.07).addScaledVector(o.side, sin(time * 3) * 0.05); w = 0.9 }
    else if (!gone) { tmp.copy(o.pos).addScaledVector(o.dir, 0.92).addScaledVector(o.side, 0.36).setY(TOP + 0.08); w = p.folded ? 0.5 : 0.85 }
    o.w = damp(o.w, w, 14, dt)
    if (w) o.hand.lerp(tmp, o.w < 0.05 ? 1 : 1 - Math.exp(-20 * dt))
    if (o.w > 0.02) o.hero.reach(1, o.hand, o.w)
  }

  const screen = (p: THREE.Vector3) => { V.copy(p).project(cam); return [((V.x + 1) / 2) * stage.W, ((1 - V.y) / 2) * stage.H] }
  const place = (e: HTMLElement, p: THREE.Vector3) => { const [x, y] = screen(p); e.style.left = x + 'px'; e.style.top = y + 'px'; return [x, y] }

  return {
    render(g, dt) {
      time += dt; lastDt = dt; sayT -= dt; partyT -= dt
      if (!ready) { ready = true; seats.forEach((s, i) => (s.ledger = g.seats[i].bet)); boardSeen = g.board.length }
      evs.read(g.ev, (e) => onEvent(e, g))
      for (let i = flights.length - 1; i >= 0; i--) { flights[i].t += dt; if (flights[i].t >= flights[i].dur) flights.splice(i, 1) }
      layoutCards(g)

      chips.begin()
      g.seats.forEach((q, i) => {
        const o = seats[i]
        chips.pile(shownAt('s' + i, q.stack), o.stack.x, TOP, o.stack.z)
        chips.pile(shownAt('b' + i, q.bet), o.bet.x, TOP, o.bet.z)
      })
      chips.pile(shownAt('pot', g.pot), potAt.x, TOP, potAt.z)
      for (const f of flights) if (f.t >= 0) { const k = f.t / f.dur, s = k * k * (3 - 2 * k), a = pointOf(f.from), b = pointOf(f.to); chips.pile(f.amt, a.x + (b.x - a.x) * s, TOP + (f.seat < 0 ? sin(k * PI) * 0.3 : 0), a.z + (b.z - a.z) * s, sin(k * PI) * 0.4) }
      chips.end()

      seats.forEach((_, i) => seat(g, i, dt))
      const b = seats[g.btn]
      if (b) { button.position.x = damp(button.position.x, b.pos.x + b.dir.x * 1.2 - b.side.x * 0.72, 7, dt); button.position.z = damp(button.position.z, b.pos.z + b.dir.z * 1.2 - b.side.z * 0.72, 7, dt); button.position.y = TOP + 0.002 }
      const turn = g.phase === 'bet' ? seats[g.turn] : null
      glow.visible = !!turn
      if (turn) { glow.position.x = damp(glow.position.x, turn.pos.x, 9, dt); glow.position.z = damp(glow.position.z, turn.pos.z, 9, dt); glow.scale.setScalar(1.2 + sin(time * 5) * 0.05) }
      const lit = turn ?? (partyT > 0 ? seats[party] : null)
      spot.intensity = damp(spot.intensity, lit ? 9 : 0, 6, dt)
      if (lit) spot.position.set(damp(spot.position.x, lit.pos.x * 0.78, 8, dt), 2.5, damp(spot.position.z, lit.pos.z * 0.78, 8, dt))
      if (g.allin && g.phase === 'board' && g.street === 3 && (beat -= dt) <= 0) { beat = 0.75; sfx('heart', 0.9) }

      // Máy quay: rộng lúc thường, sà xuống khi pot lớn hay tất tay
      const all = g.seats.reduce((a, q) => a + q.stack + q.bet, g.pot), big = (g.pot + g.seats.reduce((a, q) => a + q.bet, 0)) / max(1, all)
      const near = g.allin || (g.phase === 'show' && big > 0.15) ? 1 : big > 0.28 ? 0.55 : 0
      focus = damp(focus, near, 1.8, dt)
      const asp = stage.W / stage.H, back = max(1, 1.72 / asp)
      wp.set(sin(time * 0.1) * 0.3, (10.4 - focus * 1.3) * back, (6.4 - focus * 0.85) * back); wl.set(0, 0.55 + focus * 0.2, -0.02 + focus * 0.1)
      cp.lerp(wp, 1 - Math.exp(-4 * dt)); cl.lerp(wl, 1 - Math.exp(-4 * dt))
      shake = max(0, shake - dt * 2.4); flashK = max(0, flashK - dt * 1.6)
      cam.aspect = asp; cam.position.copy(cp); cam.position.x += sin(time * 71) * shake * 0.07; cam.position.y += cos(time * 83) * shake * 0.05; cam.lookAt(cl); cam.updateMatrixWorld()
      lamp.rotation.z = sin(time * 0.7) * 0.015; lamp.rotation.y = time * 0.03
      fx.update(dt)
      stage.render([cam], [{ x: 0, y: 0, w: stage.W, h: stage.H }], dt)

      // ----- chữ -----
      flash.style.opacity = String(flashK)
      const who = g.turn >= 0 ? nm(g.seats[g.turn].id) : ''
      const call = g.turn >= 0 ? max(0, g.cur - g.seats[g.turn].bet) : 0
      const street = ['Trước flop', 'Flop', 'Turn', 'River'][g.street]
      const main = g.phase === 'over' ? tr('Hết ván') : sayT > 0 ? say : g.phase === 'bet' ? (call ? tr('{0} · cần theo {1}', who, num(call)) : tr('Lượt của {0}', who)) : g.phase === 'deal' ? (onLadder(ctx.options) && g.hand === 1 ? tr(placeOf(ctx.options)) : tr('Chia bài')) : g.phase === 'show' || g.phase === 'end' ? tr('So bài') : g.allin ? tr('Chạy bài…') : tr(street)
      const sub = (g.hands ? tr('Ván {0}/{1}', g.hand, g.hands) : tr('Ván {0}', g.hand)) + ' · ' + (g.variant === 'short' ? tr('Short deck · ante {0}', num(g.ante)) : (g.variant === 'omaha' ? 'Omaha · ' : '') + tr('Mù {0}/{1}', num(g.sb), num(g.bb)) + (g.ante ? ' · ' + tr('Ante {0}', num(g.ante)) : '')) + ' · ' + tr(street)
      if (main + sub !== head) { head = main + sub; topEl.children[0].textContent = main; topEl.children[1].textContent = sub }
      const bar = topEl.children[2] as HTMLElement
      bar.style.visibility = g.phase === 'bet' ? 'visible' : 'hidden'
      if (g.phase === 'bet') { const lim = Number(ctx.options.time) || 30; (bar.firstElementChild as HTMLElement).style.width = clamp((g.time / lim) * 100, 0, 100) + '%'; bar.classList.toggle('low', g.time <= 5) }

      const total = g.pot + g.seats.reduce((a, q) => a + q.bet, 0)
      const ptext = total ? tr('Pot {0}', num(total)) + (g.pots.length > 1 && g.pot ? '\n' + g.pots.map((p, k) => (k ? tr('Phụ {0}: {1}', k, num(p.amt)) : tr('Chính: {0}', num(p.amt)))).join(' · ') : '') : ''
      if (ptext !== pot) { pot = ptext; potEl.textContent = ptext; potEl.style.visibility = ptext ? 'visible' : 'hidden' }
      place(potEl, tmp.set(0, TOP, 0.82))

      const r = g.result && (g.phase === 'show' || g.phase === 'end') ? g.result : null
      const btext = r?.name ? `${r.pots > 1 ? (r.pot ? tr('Pot phụ {0}', r.pot) : tr('Pot chính')) + ' · ' : ''}${r.seats.map((i) => nm(g.seats[i].id)).join(' & ')}\n${tr(r.name)} · ${num(r.amt)}` : r ? `${nm(g.seats[r.seats[0]].id)} +${num(r.amt)}\n${tr('Mọi người đã bỏ, không cần lật')}` : ''
      if (banner.textContent !== btext) { banner.textContent = btext; banner.className = 'pk-banner' + (btext ? ' on' : '') }
      topEl.classList.toggle('quiet', !!btext)

      g.seats.forEach((q, i) => {
        const o = seats[i]
        if (q.eq !== undefined && (g.phase === 'reveal' || boardSeen === g.board.length)) o.eq = q.eq
        const eq = q.eq !== undefined && !q.folded && o.eq >= 0 && g.phase !== 'show' && g.phase !== 'end' ? o.eq : -1
        const act = q.out && !q.cards ? tr('Hết chip') : q.won && (g.phase === 'show' || g.phase === 'end') ? '+' + num(q.won) : q.act && q.act !== 'ante' ? tr(ACT_NAME[q.act]) : ''
        const style = q.style && g.hand > 2 ? tr(STYLE_NAME[q.style]) : ''
        const k = [q.stack, act, eq, q.folded, g.turn === i, q.won > 0, style, q.out].join('|')
        if (k !== o.key) {
          o.key = k
          const [name, sp, em] = o.el.children as unknown as HTMLElement[]
          name.textContent = `${ctx.players[i].name} · ${num(q.stack)}`
          sp.textContent = eq >= 0 ? eq + '%' : act; sp.className = eq >= 0 ? 'eq' : q.won && (g.phase === 'show' || g.phase === 'end') ? 'won' : q.act
          em.textContent = style
          o.el.className = `pk-seat ${g.turn === i && g.phase === 'bet' ? 'on' : ''} ${q.folded || q.out ? 'off' : ''} ${q.won ? 'win' : ''}`
        }
        // Ghế gần máy quay đặt bảng tên dưới ghế để khỏi che bàn
        const front = o.pos.z > 0.4
        const [x, y] = screen(tmp.set(o.pos.x * (front ? 1.04 : 1), front ? 0.35 : 3.05, o.pos.z * (front ? 1.12 : 1)))
        // Đo cỡ bảng tên chỉ khi chữ đổi: đo mỗi khung hình bắt trình duyệt tính lại bố cục liên tục
        if (o.sized !== o.key + stage.W) { o.sized = o.key + stage.W; o.wide = o.el.offsetWidth / 2 + 4; o.high = o.el.offsetHeight + 4 }
        const wide = o.wide
        o.el.style.left = clamp(x, wide, stage.W - wide) + 'px'; o.el.style.top = clamp(y, stage.H * 0.05, stage.H - o.high) + 'px'
        const amt = g.seats[i].bet
        const bt = amt ? num(amt) : ''
        if (o.betEl.textContent !== bt) { o.betEl.textContent = bt; o.betEl.style.visibility = bt ? 'visible' : 'hidden' }
        if (bt) place(o.betEl, tmp.set(o.bet.x, TOP - 0.05, o.bet.z + 0.36))
        o.say.style.opacity = o.bubble > 0 ? '1' : '0'
        if (o.bubble > 0) place(o.say, tmp.set(o.pos.x * 0.86, 2.55, o.pos.z * 0.86))
      })
    },
    resize() { stage.resize(); layout() },
    seatAt: (i) => (seats[i] ? (screen(tmp.copy(seats[i].pos).setY(2.05)) as [number, number]) : null), react: (i, good) => { if (seats[i]) seats[i][good ? 'hop' : 'sad'] = 1 },
    dispose() { playMusic(null); stage.dispose() },
  }
}
