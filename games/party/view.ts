/** Màn hình chung: dựng sân theo trò, đồ vật, người chơi và bảng chữ. */
import { EventReader, getLang, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { Particles, sky, Stage } from '@arcade/kit3d'
import * as THREE from 'three'
import { makeActor, moveActor, type View } from './actors'
import { makeBoard, TILE, tileIcon, type BoardView } from './boardview'
import { boardById, type Tile } from './boards'
import { HP, SHOW } from './board'
import { W, WEAPONS } from './weapons'
import { KIND_NAME, TEAM, TEAM_C, type Theme } from './core'
import { icon } from './icons'
import { miniById } from './mini'
import { model, prop, type Prop } from './props'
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
  let boxR = 15; const shadowBox = (R: number) => { if (R === boxR) return; boxR = R; Object.assign(sun.shadow.camera, { left: -R, right: R, top: R * 0.87, bottom: -R * 0.87 }); sun.shadow.camera.updateProjectionMatrix() }
  scene.add(hemi, sun, sun.target, fx.points)
  const hud = document.createElement('div'); hud.className = 'hv'; stage.hud.append(hud)
  hud.innerHTML = '<div class="hv-tags"></div><div class="hv-head"></div><div class="hv-clock"></div><div class="hv-note"></div><div class="hv-big"></div><div class="hv-bars"></div><div class="hv-chips"></div><div class="hv-side"></div><div class="hv-card"></div>'
  const $ = (c: string) => hud.querySelector('.hv-' + c) as HTMLElement
  const size = () => { const tall = stage.W < stage.H; hud.classList.toggle('tall', tall); hud.style.setProperty('--u', String(tall ? stage.W / 38 : max(7, min(34, min(stage.W / 70, stage.H / 39))))) }; size()
  const tags = $('tags')
  let wasBoard = false, theme: Theme | '' = '', sc: Scene | null = null, dome: THREE.Object3D | null = null, board: BoardView | null = null, boardId = '', t = 0, music = '', lastSec = -1
  const actors = new Map<string, View>()
  const props = new Map<number, { p: Prop; k: string; label?: HTMLElement }>()
  /** Đang bị hất văng: giây đã trôi, hướng, có đo ván không. */
  const knock = new Map<number, { t: number; a: number; dead: boolean }>(), cheer = new Map<number, number>()
  const pops: { e: HTMLElement; pos: THREE.Vector3; t: number }[] = []
  const events = new EventReader()
  const dice = [...Array(16)].map(() => { const e = document.createElement('div'); e.className = 'hv-die'; e.hidden = true; tags.append(e); return e })
  const V = new THREE.Vector3(), look = new THREE.Vector3(0, 0, 0), camAt = new THREE.Vector3(0, 13, 13)
  let first = true

  const setScene = (s: Scene) => {
    if (dome) scene.remove(dome)
    dome = sky(...s.sky, theme === 'night' || theme === 'dark'); scene.add(dome); sun.color.set('#fff0d8'); sun.intensity = s.sun; hemi.intensity = s.amb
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
      if (q.k === 'ring' || q.k === 'beam') { o.scale.set(q.s, 1, q.s) } else if (q.k !== 'bigdrum' && q.k !== 'tohe' && q.k !== 'cake' && q.k !== 'biglantern' && q.k !== 'tray' && q.k !== 'sign' && q.k !== 'startree' && q.k !== 'mill' && q.k !== 'floor' && q.k !== 'trail' && q.k !== 'mouse' && q.k !== 'goldmouse' && q.k !== 'frog' && q.k !== 'chicken' && q.k !== 'duck' && q.k !== 'stall') o.scale.setScalar(q.s || 1)
      if (q.k === 'stilts') o.rotation.x = q.r; else if (q.k === 'palanquin') o.rotation.y = q.r
      v.p.upd?.(q, t)
      const text = q.t !== undefined && q.k !== 'sign' && q.k !== 'biglantern' ? tr(q.t) : ''
      if (text) { if (!v.label) { v.label = document.createElement('div'); v.label.className = 'hv-label'; tags.append(v.label) } html(v.label, esc(text)); place(v.label, V.set(q.x, q.k === 'tohe' ? 2.8 : q.k === 'tray' ? 1.8 : 1.1, q.z + (q.k === 'quanpit' || q.k === 'odan' ? 1.1 : 0)).clone()) } else if (v.label) { v.label.remove(); v.label = undefined }
    }
    for (const [id, v] of props) if (!seen.has(id)) { drop(v.p.o); v.label?.remove(); props.delete(id) }
  }

  /** Đứng chung ô với người đang đổ xúc xắc thì giấu bớt thẻ tên cho khỏi đè lên viên xúc xắc. */
  const crowd = (s: PartyGame, a: PartyGame['p'][number]) => { const b = s.board!, i = s.p.indexOf(a); return b.cur >= 0 && i !== b.cur && ['turn', 'menu', 'dice'].includes(b.sub) && b.seats[i].at === b.seats[b.cur].at }
  function syncActors(s: PartyGame, dt: number) {
    const inBoard = s.phase === 'board' && !!board
    const shown = inBoard ? s.p.filter((a) => s.board!.seats.length > s.p.indexOf(a)) : s.p.filter((a) => s.who.includes(a.id))
    for (const [id, v] of actors) if (!shown.some((a) => a.id === id)) { drop(v.g); v.tag.remove(); actors.delete(id) }
    for (const a0 of shown) {
      let a = a0, pk: number | undefined, gone = false, rom = false
      if (inBoard) {
        const b = s.board!, i = s.p.indexOf(a0), q = b.seats[i], u = min(1, q.hop), B = board!, to = B.spot(b, i), from = u < 1 ? B.pos(q.from) : to, p = from.clone().lerp(to, u), A = b.act?.by === i ? b.act : null, fly = b.act?.k === W.phao && A
        let pose = 'idle', ry = u < 1 ? Math.atan2(to.x - from.x, to.z - from.z) : 0, y = p.y; pk = undefined
        if (u < 1 && !fly) pose = 'run'
        // Nhảy lên cụng xúc xắc đúng lúc nó dừng
        if (b.sub === 'dice' && b.cur === i) { const w = (SHOW + 0.42 - b.t) / 0.62; if (w > 0 && w < 1) { pose = 'jump'; y += sin(w * PI) * 1.15 } else if (w >= 1) pose = 'cheer' }
        const g0 = b.cur === i ? b.aim : null
        if (g0) { pose = WEAPONS[g0.k].aim === 'dir' ? 'aim' : 'idle'; ry = WEAPONS[g0.k].aim === 'dir' ? g0.a : 0 }
        if (A) { pk = min(0.99, (A.t / A.hit) * 0.45); const to0 = A.to[0] !== undefined && A.to[0] !== i ? B.spot(b, A.to[0]) : null
          if (A.k === W.dam) { pose = 'cross'; ry = A.a; if (A.done) pk = min(0.99, 0.45 + (A.t - A.hit) * 0.7) } else if (A.k === W.bap || A.k === W.nam) { pose = 'aim'; ry = A.a } else if (A.k === W.mam && to0) { pose = 'throwIt'; ry = Math.atan2(to0.x - p.x, to0.z - p.z); pk = min(0.99, A.t * 1.2) } else if (fly) { pose = 'sit'; y += A.done ? 1.5 : 1.15 } else if (A.k === W.loi || A.k === W.chay || A.k === W.ong) pose = 'cheer'; else if (A.k === W.pho) pose = 'table'; else pose = A.done ? 'cheer' : 'idle' }
        if (q.stink > 0 && pose === 'idle') pose = 'sad'
        if (b.sub === 'menu' && b.cur !== i && Math.sin(t * 0.7 + i * 2) > 0.95) pose = 'cheer'
        const ch = cheer.get(i); if (ch !== undefined) { if (t - ch < 2.2) pose = 'cheer'; else cheer.delete(i) }
        const kn = knock.get(i); if (kn) { kn.t += dt; const D = kn.dead ? 1.5 : 0.6, f = min(1, kn.t / D), R = kn.dead ? 5 : 1.6; if (!kn.dead && f >= 1) knock.delete(i); else { p.x += sin(kn.a) * R * (kn.dead ? f : sin(f * PI)); p.z += cos(kn.a) * R * (kn.dead ? f : sin(f * PI)); y += sin(f * PI) * (kn.dead ? 4.5 : 1); pose = kn.dead ? 'flail' : 'hurt'; pk = f; ry = kn.a + PI + (kn.dead ? kn.t * 9 : 0); if (kn.dead && f >= 1) gone = true } } else if (q.hp <= 0) gone = true
        if (q.stink > 0 && Math.random() < dt * 5) fx.emit({ x: p.x, y: y + 1.6, z: p.z, vy: 1, color: '#b08ae0', size: 0.4, grow: 0.8, spread: 0.8, life: 0.9 })
        a = { ...a0, x: p.x, z: p.z, y, ry, pose: pose as any, car: '', txt: '', out: 0 }
        rom = q.rom
      }
      let v = actors.get(a.id); if (!v) { v = makeActor(a, tags); actors.set(a.id, v); scene.add(v.g); v.g.position.set(a.x, a.y, a.z); v.h.root.rotation.y = a.ry }
      moveActor(v, a, t, dt, pk)
      v.g.visible = !gone && !(s.mini === 'soi' && a.y < -1.5); v.tag.hidden = gone || (inBoard && crowd(s, a0))
      const sh = v.g.getObjectByName('rom'); if (rom && !sh) { const m = model('w9', '#ffffff', 0.62); m.name = 'rom'; m.position.set(-0.75, 0, -0.45); v.g.add(m) } else if (!rom && sh) sh.removeFromParent()
      const txt = a.txt ? tr(a.txt) : ''
      html(v.tag, `<b>${esc(a.n)}</b>${txt ? `<i>${esc(txt)}</i>` : ''}`)
      place(v.tag, V.set(a.x, a.y + 2.3, a.z).clone())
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
    const b = s.board!, B = boardById(b.id), last = b.round === b.rounds, menu = b.sub === 'menu' && b.cur >= 0
    html($('head'), `<b>${esc(tr(last ? 'Vòng cuối!' : 'Vòng {0}/{1}', b.round, b.rounds))}</b><span>${esc(tr(b.goal ? 'Ai đủ {0} cúp trước là thắng' : 'Nhiều cúp nhất là thắng', b.goal))}</span>${b.order.length && b.sub !== 'open' ? `<div class="ord">${b.order.map((i) => `<i style="--c:${s.p[i].c}" class="${i === b.cur ? 'on' : b.order.indexOf(i) < b.order.indexOf(b.cur) ? 'past' : ''}">${esc(s.p[i].n.slice(0, 1))}</i>`).join('')}</div>` : ''}`)
    html($('note'), b.sub === 'open' || b.sub === 'turn' || b.sub === 'order' || b.sub === 'event' ? '' : esc(tr(b.ask ? b.ask.hint : b.note)))
    html($('clock'), (menu || b.sub === 'aim' || b.sub === 'ask') && b.t < 10 ? String(Math.ceil(max(0, b.t))) : '')
    const me = b.cur >= 0 ? s.p[b.cur] : null, q0 = b.cur >= 0 ? b.seats[b.cur] : null, legend = b.sub === 'open'
    html($('big'), b.sub === 'turn' && me && q0 ? `<div class="hv-turn" style="--c:${me.c}"><small>${esc(tr('Tới lượt'))}</small><b>${esc(me.n)}</b><p>${q0.hp} ♥ · ${q0.coins} 🪙 · ${q0.cups} 🏆</p></div>` : b.sub === 'order' ? `<div class="hv-ordr"><small>${esc(tr(last ? 'Vòng cuối!' : 'Vòng {0}/{1}', b.round, b.rounds))}</small><b>${esc(tr('Thứ tự đi vòng này'))}</b><div>${b.order.map((i, k) => `<span style="--c:${s.p[i].c}"><i>${k + 1}</i>${esc(s.p[i].n)}</span>`).join('')}</div></div>` : b.sub === 'event' && b.t < 5.2 && b.t > 2.6 ? `<span class="say red">${esc(tr(B.danger))}</span>` : '')
    html($('bars'), ''); html($('chips'), '')
    const S: [string, string][] = [['Giành nhiều cúp nhất', 'Gom xu trên đường, mang đủ 30 xu tới rương vàng là đổi được một cúp. Hết số vòng ai nhiều cúp nhất thì thắng.'], ['Tới lượt thì làm gì', 'Bấm trên điện thoại: dùng một món đồ nếu muốn, rồi đổ xúc xắc. Nhân vật tự đi, gặp ngã rẽ thì bạn chọn đường.'], ['Mỗi ô một chuyện', ''], [B.name, B.about], ['Máu và trò chơi', 'Hết 30 máu là đo ván, rơi xu rồi hồi sinh ở miếu. Đi hết một vòng, cả nhà đấu một trò để lấy thêm xu.']], sl = S[b.slide]
    const C = b.card && b.sub === 'land' ? b.card : null
    html($('card'), legend ? `<h3>${esc(tr(sl[0]))}</h3>${sl[1] ? `<p>${esc(tr(sl[1]))}</p>` : `<div class="hv-legend">${(Object.keys(TILE) as Tile[]).filter((k) => k !== 'start').map((k) => `<span><img src="${tileIcon(k)}">${esc(tr(TILE[k][1]))}</span>`).join('')}</div>`}<div class="dots">${S.map((_, i) => `<i class="${i === b.slide ? 'on' : ''}"></i>`).join('')}<em>${esc(tr('Bấm trên điện thoại để vào chơi luôn'))}</em></div>`
      : C ? `<img src="${tileIcon(C.k)}"><div><b>${esc(tr(C.n))}</b><p>${esc(tr(C.d))}</p></div>`
      : menu ? `<div class="mn" style="--c:${me!.c}"><b>${esc(me!.n)}</b><span>${esc(tr(q0!.items.length && !q0!.stink ? 'Dùng đồ hoặc đổ xúc xắc' : 'Đổ xúc xắc để đi'))}</span>${q0!.items.length ? `<span class="${q0!.stink ? 'no' : ''}">${q0!.items.map((k) => WEAPONS[k].e).join(' ')}</span>` : ''}</div>` : b.sub === 'aim' && b.aim ? `<div class="mn two" style="--c:${me!.c}"><b>${WEAPONS[b.aim.k].e} ${esc(tr(WEAPONS[b.aim.k].n))}</b><span>${esc(tr(WEAPONS[b.aim.k].d))}</span></div>` : b.act ? `<div class="mn two" style="--c:${s.p[b.act.by].c}"><b>${WEAPONS[b.act.k].e} ${esc(tr(WEAPONS[b.act.k].n))}</b><span>${esc(tr(WEAPONS[b.act.k].d))}</span></div>` : '')
    $('card').className = legend ? 'hv-card guide' : C ? 'hv-card tile ' + C.c : menu || b.sub === 'aim' || b.act ? 'hv-card menu' : 'hv-card'
    const rank = b.seats.map((q, i) => ({ q, a: s.p[i], i })).sort((x, y) => y.q.cups - x.q.cups || y.q.coins - x.q.coins)
    html($('side'), legend || b.sub === 'order' ? '' : rank.map(({ q, a, i }, k) => `<div style="--c:${a.c}" class="${i === b.cur ? 'on' : ''}${q.hp <= 0 ? ' ko' : ''}"><i>${k + 1}</i><b>${esc(a.n)}</b><span class="f">🏆${q.cups}</span><span>🪙${q.coins}</span><u><s style="width:${Math.round((q.hp / HP) * 100)}%"></s><em>${q.hp}</em></u><small>${q.rom ? '🛡️' : ''}${q.stink ? '🤢' : ''}${q.items.map((x) => WEAPONS[x].e).join('')}</small></div>`).join('') + (b.awards.length ? `<div class="aw">${b.awards.map((w) => `<p><b>🏆 ${esc(tr(w.name))}</b> ${esc(tr(w.text))}: ${esc(w.who.map((id) => s.p.find((a) => a.id === id)!.n).join(', '))}</p>`).join('')}</div>` : ''))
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
    if (s.phase === 'board' && s.board && board) {
      board.event(k, e, s.board, fx)
      if (k === 'hurt') knock.set(e.x, { t: 0, a: e.a, dead: false }); else if (k === 'die') knock.set(e.x, { t: 0, a: e.a, dead: true }); else if (k === 'back') knock.delete(e.x); else if (k === 'cup' || k === 'got') cheer.set(e.x, t); else if (k === 'turn') sfx('beep')
    }
    if (k === 's') { sfx(e.a, 0.7); if (e.x !== undefined && (e.a === 'hit' || e.a === 'splat' || e.a === 'brick' || e.a === 'splash')) fx.emit({ x: e.x, y: (e.y ?? 0) + 0.8, z: e.z, color: e.a === 'splash' ? '#8ad8ff' : '#ffe8b0', n: 10, spread: 3, size: 0.3, life: 0.4, gravity: 8 }) }
    else if (k === 'pop') { const d = document.createElement('div'); d.className = 'hv-pop'; d.style.color = e.b; d.textContent = tr(e.a); tags.append(d); pops.push({ e: d, pos: new THREE.Vector3(e.x, (e.y ?? 0) + 1.6, e.z), t: 0 }) }
    else if (k === 'boom') { fx.emit({ x: e.x, y: e.y, z: e.z, color: '#ffb03a', n: 50, spread: 8, size: 0.7, life: 0.7, glow: 1, gravity: 6 }); sfx('boom') }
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
        const key = s.board.id + s.board.seed
        if (!board || boardId !== key) { if (board?.g.parent) drop(board.g); boardId = key; board = makeBoard(s.board.id, s.board.seed); knock.clear() }
        if (theme !== '' || !board.g.parent) { if (sc) drop(sc.g); sc = null; theme = ''; clearProps(); scene.add(board.g); const L = board.look; if (dome) scene.remove(dome); dome = board.dome; scene.add(dome); stage.ambient(L.sky[0], L.sky[1], L.sky[2], '#8a7a5a', 0.35); scene.fog = new THREE.Fog(...L.fog); sun.color.set(L.sunC) }
        board.update(s.board, (i) => s.p[i].c, t, dt, fx)
        const L = board.look; sun.intensity = max(0.2, L.sun * (1 + board.flash)); hemi.intensity = max(0.25, L.amb * (1 + board.flash))
      } else {
        if (board?.g.parent) drop(board.g)
        if (theme !== s.theme) { if (sc) drop(sc.g); theme = s.theme; sc = scenery(s.theme); scene.add(sc.g); setScene(sc) }
        sc!.tick(t)
        sun.intensity = s.dark ? 0.12 : sc!.sun; hemi.intensity = s.dark ? 0.25 : sc!.amb
      }
      const m = s.mini && !inBoard && s.mode !== 'quick' ? miniById(s.mini) : null
      if (inBoard && board) { if (s.board) board.camera(s.board, t, dt, cam); cam.updateMatrixWorld(); first = true; sun.target.position.copy(cam.position).add(V.set(0, 0, -9).setY(-cam.position.y)); sun.position.copy(sun.target.position).add(V.set(-9, 22, 11)); shadowBox(24) } else {
        const W0 = s.view; if (W0 && m) { cam.position.lerp(camAt.set(W0[0], W0[1], W0[2]), first ? 1 : min(1, dt * 4)); look.lerp(V.set(W0[3], W0[4], W0[5]), first ? 1 : min(1, dt * 4)) } else {
        const [h, d, z] = s.mode === 'quick' ? [6.5, 11.5, -1.8] : m?.cam ?? [12.5, 13, -0.2]
        camAt.set(0, h, d + z); look.lerp(V.set(0, 0, z), first ? 1 : min(1, dt * 4)); cam.position.lerp(camAt, first ? 1 : min(1, dt * 4)) }
        cam.lookAt(look); cam.updateMatrixWorld(); first = false
        sun.target.position.set(0, 0, 0); sun.position.set(-9, 18, 11); shadowBox(15)
      }
      if (!inBoard) syncProps(s)
      syncActors(s, dt)
      if (s.rain) fx.emit({ x: (Math.random() - 0.5) * 22, y: 9, z: (Math.random() - 0.5) * 14, vy: -16, color: '#a8d8ff', n: 6, spread: 1.5, size: 0.16, life: 0.55 })
      // Số xúc xắc hiện trên đầu từng người
dice.forEach((e, i) => { const B = inBoard ? s.board : null, a = B && B.cur === i && actors.get(s.p[i].id), n = !a || !B ? 0 : B.sub === 'move' || (B.sub === 'ask' && B.ask?.k === 'branch') ? B.seats[i].steps : 0; e.hidden = !n; if (n && a) { html(e, String(n)); e.style.setProperty('--c', s.p[i].c); place(e, V.copy(a.g.position).setY(a.g.position.y + 3.4).clone()) } })
      // Đổi giữa bàn cờ và sân chơi thì xoá chữ nổi cũ cho khỏi lạc chỗ
      if (inBoard !== wasBoard) { wasBoard = inBoard; for (const p of pops) p.e.remove(); pops.length = 0 }
      events.read(s.ev, (e) => onEvent(e.k, e, s))
      for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.t += dt; if (p.t > 1.1) { p.e.remove(); pops.splice(i, 1); continue } place(p.e, V.copy(p.pos).setY(p.pos.y + p.t * 1.2).clone()); p.e.style.opacity = String(1 - max(0, p.t - 0.7) * 2.5) }
      hud.dataset.lang = getLang()
      if (inBoard && s.board) boardHud(s); else if (s.mode === 'quick' && s.micro) microHud(s); else if (s.mini) miniHud(s)
      const want = inBoard ? (s.board?.id === 'ma' ? 'night' : s.board?.id === 'nui' ? 'siege' : s.board?.id === 'mix' ? 'arcade' : 'garden') : s.mode === 'quick' ? 'race' : s.phase === 'intro' ? 'lobby' : theme === 'night' || theme === 'dark' || theme === 'cave' ? 'night' : theme === 'field' || theme === 'hill' ? 'happy' : 'action'
      if (want !== music) { music = want; playMusic(want) }
      fx.update(dt)
      stage.render([cam], [{ x: 0, y: 0, w: stage.W, h: stage.H }], dt)

    },
    resize() { stage.resize(); size() },
    dispose() { hud.remove(); stage.dispose() },
  }
}

