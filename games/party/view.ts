/** Màn hình chung: dựng sân theo trò, đồ vật, người chơi và bảng chữ. */
import { EventReader, getLang, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { Particles, sky, Stage } from '@arcade/kit3d'
import * as THREE from 'three'
import { makeActor, moveActor, type View } from './actors'
import { makeBoard, TILE, type BoardView } from './boardview'
import { boardById } from './boards'
import { ITEMS } from './board'
import { KIND_NAME, TEAM, TEAM_C, type Theme } from './core'
import { icon } from './icons'
import { miniById } from './mini'
import { prop, type Prop } from './props'
import { scenery, type Scene } from './scenery'
import { MEDAL, medalOf, type PartyGame } from './sim'
import './hud.css'

const { sin, cos, PI, max, min } = Math
const esc = (s: string) => s.replace(/[&<>]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : '&gt;'))
/** Chỉ vẽ lại khối chữ khi nội dung đổi. */
const html = (e: HTMLElement, s: string) => { if ((e as any).__h !== s) { (e as any).__h = s; e.innerHTML = s } }

export function createView(el: HTMLElement, ctx: ViewCtx): GameView<PartyGame> {
  const stage = new Stage(el, { maxDpr: 1.5 }); stage.fit = 16 / 9
  const scene = stage.scene
  const cam = new THREE.PerspectiveCamera(42, 16 / 9, 0.5, 400)
  const hemi = new THREE.HemisphereLight('#dff0ff', '#8a6a4a', 1.2), sun = new THREE.DirectionalLight('#fff0d8', 2.2)
  sun.position.set(-9, 18, 11); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 13, bottom: -13, near: 1, far: 60 }); sun.shadow.camera.updateProjectionMatrix()
  const fx = new Particles(1500)
  scene.add(hemi, sun, fx.points)
  const hud = document.createElement('div'); hud.className = 'hv'; stage.hud.append(hud)
  hud.innerHTML = '<div class="hv-tags"></div><div class="hv-head"></div><div class="hv-clock"></div><div class="hv-note"></div><div class="hv-big"></div><div class="hv-bars"></div><div class="hv-chips"></div><div class="hv-side"></div><div class="hv-card"></div>'
  const $ = (c: string) => hud.querySelector('.hv-' + c) as HTMLElement
  const size = () => hud.style.setProperty('--u', String(max(7, min(34, min(stage.W / 70, stage.H / 39))))); size()
  const tags = $('tags')
  let wasBoard = false, theme: Theme | '' = '', sc: Scene | null = null, dome: THREE.Object3D | null = null, board: BoardView | null = null, boardId = '', t = 0, music = '', lastSec = -1
  const actors = new Map<string, View>()
  const props = new Map<number, { p: Prop; k: string; label?: HTMLElement }>()
  const pops: { e: HTMLElement; pos: THREE.Vector3; t: number }[] = []
  const events = new EventReader()
  const dice = [...Array(16)].map(() => { const e = document.createElement('div'); e.className = 'hv-die'; e.hidden = true; tags.append(e); return e })
  const V = new THREE.Vector3(), look = new THREE.Vector3(0, 0, 0), camAt = new THREE.Vector3(0, 13, 13)
  let first = true

  const setScene = (s: Scene) => {
    if (dome) scene.remove(dome)
    dome = sky(...s.sky, theme === 'night' || theme === 'dark'); scene.add(dome); sun.intensity = s.sun; hemi.intensity = s.amb
    stage.ambient(s.sky[0], s.sky[1], s.sky[2], '#8a7a5a', 0.35); scene.fog = new THREE.Fog(s.sky[2], 45, 110)
  }
  /** Huỷ riêng phần cảnh vừa bỏ; hình mẫu dùng chung thì giữ lại. */
  const drop = (g: THREE.Object3D) => { scene.remove(g) }
  const place = (e: HTMLElement, p: THREE.Vector3) => { V.copy(p).project(cam); e.style.transform = `translate(${(V.x * 0.5 + 0.5) * stage.W}px, ${(-V.y * 0.5 + 0.5) * stage.H}px) translate(-50%, -100%)`; e.style.visibility = V.z > 1 ? 'hidden' : '' }

  const clearProps = () => { for (const q of props.values()) { drop(q.p.o); q.label?.remove() } props.clear() }
  function syncProps(s: PartyGame) {
    const seen = new Set<number>()
    for (const q of s.o) {
      seen.add(q.id)
      let v = props.get(q.id)
      if (v && v.k !== q.k) { drop(v.p.o); v.label?.remove(); v = undefined }
      if (!v) { v = { p: prop(q), k: q.k }; scene.add(v.p.o); props.set(q.id, v); v.p.o.userData.y = v.p.o.position.y }
      const o = v.p.o
      o.position.x = q.x; o.position.z = q.z
      if (q.k !== 'mouse' && q.k !== 'goldmouse' && q.k !== 'frog' && q.k !== 'chicken' && q.k !== 'duck' && q.k !== 'env' && q.k !== 'gold') o.position.y = o.userData.y + q.y
      if (q.k === 'ring' || q.k === 'beam') { o.scale.set(q.s, 1, q.s) } else if (q.k !== 'bigdrum' && q.k !== 'tohe' && q.k !== 'cake' && q.k !== 'biglantern' && q.k !== 'tray' && q.k !== 'sign' && q.k !== 'startree' && q.k !== 'mill' && q.k !== 'mouse' && q.k !== 'goldmouse' && q.k !== 'frog' && q.k !== 'chicken' && q.k !== 'duck' && q.k !== 'stall') o.scale.setScalar(q.s || 1)
      if (q.k === 'stilts') o.rotation.x = q.r; else if (q.k === 'palanquin') o.rotation.y = q.r
      v.p.upd?.(q, t)
      const text = q.t !== undefined && q.k !== 'sign' && q.k !== 'biglantern' ? tr(q.t) : ''
      if (text) { if (!v.label) { v.label = document.createElement('div'); v.label.className = 'hv-label'; tags.append(v.label) } html(v.label, esc(text)); place(v.label, V.set(q.x, q.k === 'tohe' ? 2.8 : q.k === 'tray' ? 1.8 : 1.1, q.z + (q.k === 'quanpit' || q.k === 'odan' ? 1.1 : 0)).clone()) } else if (v.label) { v.label.remove(); v.label = undefined }
    }
    for (const [id, v] of props) if (!seen.has(id)) { drop(v.p.o); v.label?.remove(); props.delete(id) }
  }

  function syncActors(s: PartyGame, dt: number) {
    const inBoard = s.phase === 'board' && !!board
    const shown = inBoard ? s.p.filter((a) => s.board!.seats.length > s.p.indexOf(a)) : s.p.filter((a) => s.who.includes(a.id))
    for (const [id, v] of actors) if (!shown.some((a) => a.id === id)) { drop(v.g); v.tag.remove(); actors.delete(id) }
    for (const a0 of shown) {
      let a = a0
      if (inBoard) {
        const b = s.board!, i = s.p.indexOf(a0), q = b.seats[i], u = min(1, q.hop), from = board!.pos(q.from), to = board!.pos(q.at)
        const here = b.seats.map((o, j) => (o.at === q.at ? j : -1)).filter((j) => j >= 0), k = here.indexOf(i), n = here.length
        const R = n > 4 ? 1.25 : 0.75, off = n > 1 ? [cos((k / n) * PI * 2) * R, sin((k / n) * PI * 2) * R * 0.75] : [0, 0]
        const p = from.lerp(to, u)
        a = { ...a0, x: p.x + off[0] * u, z: p.z + off[1] * u, y: 0.2 + sin(u * PI) * (q.hop < 1 ? 0.9 : 0), ry: u < 1 ? Math.atan2(to.x - board!.pos(q.from).x, to.z - board!.pos(q.from).z) : 0, pose: u < 1 ? 'jump' : 'idle', car: '', txt: '', out: 0 }
      }
      let v = actors.get(a.id); if (!v) { v = makeActor(a, tags); actors.set(a.id, v); scene.add(v.g); v.g.position.set(a.x, a.y, a.z); v.h.root.rotation.y = a.ry }
      moveActor(v, a, t, dt)
      v.g.scale.setScalar(inBoard ? 0.72 : 1)
      v.g.visible = !(s.mini === 'soi' && a.y < -1.5)
      const txt = a.txt ? tr(a.txt) : ''
      html(v.tag, `<b>${esc(a.n)}</b>${txt ? `<i>${esc(txt)}</i>` : ''}`)
      place(v.tag, V.set(a.x, a.y + (inBoard ? 1.65 + (s.p.indexOf(a0) % 3) * 0.3 : 2.35), a.z).clone())
      v.tag.classList.toggle('off', a.out > 0)
    }
  }

  function cards(s: PartyGame) {
    const card = $('card'), names = new Map(s.p.map((a) => [a.id, a]))
    let h = '', cls = 'hv-card'
    if (s.phase === 'intro' && s.mini) {
      const m = miniById(s.mini), humans = s.p.filter((a) => s.who.includes(a.id))
      cls += ' intro'
      h = `<div class="hv-ic">${icon(m.icon)}</div><div class="hv-txt"><small>${esc(tr(KIND_NAME[m.kind]))}${s.stages > 1 ? ' · ' + esc(tr('Ải {0}/{1}', s.stage + 1, s.stages)) : ''}</small><h2>${esc(tr(m.name))}</h2><p>${esc(tr(m.rule))}</p>${s.goal ? `<p class="goal">${esc(tr(s.goal))}</p>` : ''}<div class="hv-ready">${humans.map((a) => `<span style="--c:${a.c}" class="${s.ready.includes(a.id) ? 'on' : ''}">${s.ready.includes(a.id) ? '✔ ' : ''}${esc(a.n)}</span>`).join('')}</div><em>${esc(tr('Đang tập thử. Bấm Sẵn sàng trên điện thoại ({0})', Math.ceil(max(0, s.t))))}</em></div>`
    } else if (s.phase === 'result') {
      cls += ' result'
      h = `<h2>${esc(tr(s.note))}</h2>${s.table.map((r) => { const a = names.get(r.id)!, med = medalOf(s.mini, a.score); return `<div style="--c:${a.c}" class="${r.rank === 1 ? 'top' : ''}"><i>${r.rank}</i><b>${esc(a.n)}</b><span>${MEDAL[med]}</span><strong>${esc(tr(r.add))}</strong></div>` }).join('')}`
    }
    card.className = cls; html(card, h)
  }

  function microHud(s: PartyGame) {
    const M = s.micro!
    html($('big'), M.step === 'say' ? `<span class="say${M.boss ? ' boss' : ''}">${esc(tr(M.say))}</span><div class="hv-how">${icon(M.icon)}</div>` : M.step === 'do' ? (M.tv ? `<span>${esc(tr(M.tv))}</span>` : `<span class="say">${esc(tr(M.say))}</span>`) : '')
    html($('head'), `<b>${esc(tr('Chợ Chớp Nhoáng'))}</b><span>${esc(tr('Trò thứ {0}', M.n + 1))}</span>`)
    html($('bars'), M.step === 'do' ? `<div class="fuse"><i style="width:${Math.round(max(0, 1 - M.t / M.dur) * 100)}%"></i></div>` : '')
    html($('chips'), s.p.map((a, i) => `<p style="--c:${a.c}" class="${M.lives[i] ? '' : 'off'}"><b>${esc(a.n)}</b><span>${'♥'.repeat(M.lives[i]) || '✖'}</span><strong>${M.res[i] > 0 ? '✔' : M.res[i] < 0 ? '✖' : ''}</strong></p>`).join(''))
    html($('note'), ''); html($('clock'), ''); html($('card'), ''); html($('side'), '')
  }

  function boardHud(s: PartyGame) {
    const b = s.board!, B = boardById(b.id)
    html($('head'), `<b>${esc(tr(B.name))}</b><span>${esc(tr('Lượt {0}/{1}', b.turn, b.turns))}${b.night ? ' · 🌙' : b.id === 'lang' ? ' · ☀' : ''}</span>`)
    html($('note'), esc(tr(b.note)))
    html($('clock'), b.sub === 'choose' ? String(Math.ceil(max(0, b.t))) : '')
    html($('big'), ''); html($('bars'), ''); html($('chips'), ''); html($('card'), b.sub === 'open' && b.turn === 1 ? `<div class="hv-legend">${(Object.keys(TILE) as (keyof typeof TILE)[]).filter((k) => k !== 'start').map((k) => `<span><i style="background:${TILE[k][0]}">${TILE[k][1]}</i>${esc(tr({ plus: 'Lộc: được xu', minus: 'Xui: mất xu', shop: 'Hàng xén', event: 'Chuyện làng', duel: 'Thách đấu', item: 'Nhặt bảo bối', start: '' }[k]))}</span>`).join('')}</div>` : '')
    $('card').className = b.sub === 'open' && b.turn === 1 ? 'hv-card board' : 'hv-card'
    const order = b.seats.map((q, i) => ({ q, a: s.p[i] })).sort((x, y) => y.q.flags - x.q.flags || y.q.coins - x.q.coins)
    html($('side'), order.map(({ q, a }) => `<div style="--c:${a.c}"><b>${esc(a.n)}</b><span class="f">🚩${q.flags}</span><span>🪙${q.coins}</span><small>${q.items.map((k) => ITEMS[k].e).join('')}${q.done && b.sub === 'choose' ? ' ✔' : ''}${q.prompt ? ' 💬' : ''}${q.note && b.sub !== 'open' ? ' ' + esc(tr(q.note)) : ''}</small></div>`).join('') + (b.awards.length ? `<div class="aw">${b.awards.map((w) => `<p><b>${esc(tr(w.name))}</b> ${esc(tr(w.text))}: ${esc(w.who.map((id) => s.p.find((a) => a.id === id)!.n).join(', '))}</p>`).join('')}</div>` : ''))
  }

  function miniHud(s: PartyGame) {
    const m = miniById(s.mini), playing = s.phase === 'play', show = s.phase !== 'intro'
    html($('head'), s.phase === 'result' ? '' : `<b>${esc(tr(m.name))}</b><span>${s.mode === 'coop' ? '♥'.repeat(s.hearts) + ' · ' : ''}${s.phase === 'intro' ? esc(tr('Tập thử')) : esc(tr(KIND_NAME[m.kind]))}</span>`)
    html($('clock'), playing ? String(s.left) : '')
    if (playing && s.left <= 5 && s.left !== lastSec && s.left > 0) sfx('tick'); lastSec = s.left
    html($('note'), show && s.phase !== 'result' && s.note ? esc(tr(s.note)) : '')
    const big = s.phase === 'count' ? String(Math.max(1, Math.ceil(s.t))) : playing && s.big ? tr(s.big) : playing && s.left === Math.ceil(m.time) ? tr('Bắt đầu!') : ''
    html($('big'), big ? `<span class="${s.red ? 'red' : ''}">${esc(big)}</span>` : '')
    html($('bars'), s.bars && show ? s.bars.map(([n, v, c]) => `<div style="--c:${c}"><b>${esc(tr(n))}</b><u><i style="width:${Math.round(max(0, min(1, v)) * 100)}%"></i></u></div>`).join('') : '')
    const who = s.p.filter((a) => s.who.includes(a.id)), team = who.some((a) => a.tm >= 0) && m.kind === 'team'
    html($('chips'), playing ? (team ? [0, 1].map((k) => `<p style="--c:${TEAM_C[k]}"><b>${esc(tr(TEAM[k]))}</b><span>${esc(who.filter((a) => a.tm === k).map((a) => a.n).join(', '))}</span></p>`).join('') : who.map((a) => `<p style="--c:${a.c}" class="${a.out ? 'off' : ''}"><b>${esc(a.n)}</b><strong>${Math.round(a.score)}</strong></p>`).join('')) : '')
    html($('side'), '')
    cards(s)
  }

  function onEvent(k: string, e: any, s: PartyGame) {
    if (k === 's') { sfx(e.a, 0.7); if (e.x !== undefined && (e.a === 'hit' || e.a === 'splat' || e.a === 'brick' || e.a === 'splash')) fx.emit({ x: e.x, y: (e.y ?? 0) + 0.8, z: e.z, color: e.a === 'splash' ? '#8ad8ff' : '#ffe8b0', n: 10, spread: 3, size: 0.3, life: 0.4, gravity: 8 }) }
    else if (k === 'pop') { const d = document.createElement('div'); d.className = 'hv-pop'; d.style.color = e.b; d.textContent = tr(e.a); tags.append(d); pops.push({ e: d, pos: new THREE.Vector3(e.x, (e.y ?? 0) + 1.6, e.z), t: 0 }) }
    else if (k === 'boom') { fx.emit({ x: e.x, y: e.y, z: e.z, color: '#ffb03a', n: 50, spread: 8, size: 0.7, life: 0.7, glow: 1, gravity: 6 }); sfx('boom') }
    else if (k === 'flag') { const a = actors.get(s.p[e.a]?.id); if (a) for (const c of ['#ffd23f', '#ff5a4a', '#5ac0ff']) fx.emit({ x: a.g.position.x, y: 2, z: a.g.position.z, color: c, n: 25, spread: 5, vy: 5, size: 0.25, life: 1.4, gravity: 9 }) }
    else if (k === 'intro') sfx('bell')
    else if (k === 'count') sfx('beep')
    else if (k === 'go') sfx('go')
    else if (k === 'end') { sfx('win'); sfx('crowd', 0.5) }
    else if (k === 'micro') sfx(e.a === 'boss' ? 'wave' : 'tick')
    else if (k === 'over') sfx('win')
  }

  return {
    render(s, dt) {
      t += dt
      const inBoard = s.phase === 'board' || (s.phase === 'over' && s.mode === 'board')
      if (inBoard && s.board) {
        if (!board || boardId !== s.board.id) { boardId = s.board.id; board = makeBoard(boardId) }
        if (theme !== '' || !board.g.parent) { if (sc) drop(sc.g); sc = null; theme = ''; clearProps(); scene.add(board.g); setScene(board.scene) }
        board.update(s.board, t); board.scene.tick(t)
        sun.intensity = s.board.night ? 0.8 : board.scene.sun; hemi.intensity = s.board.night ? 0.7 : board.scene.amb
      } else {
        if (board?.g.parent) drop(board.g)
        if (theme !== s.theme) { if (sc) drop(sc.g); theme = s.theme; sc = scenery(s.theme); scene.add(sc.g); setScene(sc) }
        sc!.tick(t)
        sun.intensity = s.dark ? 0.12 : sc!.sun; hemi.intensity = s.dark ? 0.25 : sc!.amb
      }
      const m = s.mini && !inBoard && s.mode !== 'quick' ? miniById(s.mini) : null
      // Bàn rộng thì lùi xa thêm; lệch sang phải để bảng điểm không che ô
      const k = inBoard ? max(1, (board!.span + 2) / 24) : 1, bx = inBoard ? board!.cx + board!.span * 0.11 : 0
      const [h, d, z] = inBoard ? [22.5 * k, 16 * k, 0.6] : s.mode === 'quick' ? [6.5, 11.5, -1.8] : m?.cam ?? [12.5, 13, -0.2]
      camAt.set(bx, h, d + z); look.lerp(V.set(bx, 0, z), first ? 1 : min(1, dt * 4)); cam.position.lerp(camAt, first ? 1 : min(1, dt * 4)); cam.lookAt(look); cam.updateMatrixWorld(); first = false
      if (!inBoard) syncProps(s)
      syncActors(s, dt)
      if (s.rain) fx.emit({ x: (Math.random() - 0.5) * 22, y: 9, z: (Math.random() - 0.5) * 14, vy: -16, color: '#a8d8ff', n: 6, spread: 1.5, size: 0.16, life: 0.55 })
      // Số xúc xắc hiện trên đầu từng người
      dice.forEach((e, i) => { const q = inBoard && s.board && s.p[i] ? s.board.seats[i] : null, a = q && actors.get(s.p[i].id); const n = q && (s.board!.sub === 'roll' || s.board!.sub === 'move') ? (s.board!.sub === 'roll' ? q.roll : q.steps) : 0; e.hidden = !n; if (n && a) { html(e, String(n)); e.style.setProperty('--c', s.p[i].c); place(e, V.copy(a.g.position).setY(3).clone()) } })
      // Đổi giữa bàn cờ và sân chơi thì xoá chữ nổi cũ cho khỏi lạc chỗ
      if (inBoard !== wasBoard) { wasBoard = inBoard; for (const p of pops) p.e.remove(); pops.length = 0 }
      events.read(s.ev, (e) => onEvent(e.k, e, s))
      for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t += dt; if (p.t > 1.1) { p.e.remove(); pops.splice(i, 1); continue } place(p.e, V.copy(p.pos).setY(p.pos.y + p.t * 1.2).clone()); p.e.style.opacity = String(1 - max(0, p.t - 0.7) * 2.5) }
      hud.dataset.lang = getLang()
      if (inBoard && s.board) boardHud(s); else if (s.mode === 'quick' && s.micro) microHud(s); else if (s.mini) miniHud(s)
      const want = inBoard ? 'garden' : s.mode === 'quick' ? 'race' : s.phase === 'intro' ? 'lobby' : theme === 'night' || theme === 'dark' ? 'night' : theme === 'field' || theme === 'hill' ? 'happy' : 'action'
      if (want !== music) { music = want; playMusic(want) }
      fx.update(dt)
      stage.render([cam], [{ x: 0, y: 0, w: stage.W, h: stage.H }], dt)

    },
    resize() { stage.resize(); size() },
    dispose() { hud.remove(); stage.dispose() },
  }
}

