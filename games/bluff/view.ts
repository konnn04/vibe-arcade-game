import { say, voiceOf } from '@arcade/sdk/speech'
import { clamp, damp, EventReader, getLang, lerpAngle, onLadder, placeOf, tableNo, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { Bandages, Monitor, Builder, Hero, mesh, Particles, POSES, Stage, WRAPS, type Pose } from '@arcade/kit3d'
import * as THREE from 'three'
import './hud.css'
import { pic, TINT } from './faces'
import { aimQ, Cards, Dice, ease, eul, forget, Gun, mats, part, path, Slot, strip, TOP, v3, Wheel, type V, type Want } from './props'
import { room } from './room'
import { BIA, CELLS, DISH, doorOf, isCards, isDice, LINES, PLAYS, ROUNDS, TABLES } from './rules'
import type { Act, BluffGame } from './sim'

const SEAT = 2.86, BACK = 0.44, HIP = 0.63
interface Glass { root: THREE.Group; full: THREE.Mesh; dry: THREE.Mesh }
interface Person {
  root: THREE.Group; chair: THREE.Group; tilt: THREE.Group; hero: Hero; mon: Monitor; wraps: Bandages; worn: number; a: number; gun: Gun; cup: THREE.Mesh; jar: THREE.Mesh; shots: Glass[]; slot: Slot | null
  look: number; dead: number; jolt: number; flinch: number; nerv: number; mood: number; moodT: number; hot: number; el: HTMLElement; key: string; say: HTMLElement; sayKey: string; talk: string; talkT: number; L: V; R: V; lw: number; rw: number; fall: number
}
export function createView(el: HTMLElement, ctx: ViewCtx): GameView<BluffGame> {
  const stage = new Stage(el, { maxDpr: 1.75 }), { scene } = stage, n = ctx.players.length, M = mats(), alley = room(stage, M, n), { sin, cos, max, min, PI, exp, abs } = Math
  stage.fit = 1.6
  const fx = new Particles(900); scene.add(fx.points)
  const flash = new THREE.PointLight('#ffd9a0', 0, 9, 1.4); scene.add(flash)
  const cards = new Cards(), dice = new Dice(), reel = strip(); scene.add(cards.im, dice.im)
  // Mâm giữa bàn: vẽ món của vòng này
  const cv = document.createElement('canvas'); cv.width = cv.height = 384; const mt = new THREE.CanvasTexture(cv); mt.colorSpace = THREE.SRGBColorSpace
  const tray = new THREE.Mesh(new THREE.CircleGeometry(0.72, 48).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: mt, roughness: 0.45 })); tray.position.y = TOP + 0.006; tray.receiveShadow = true; scene.add(tray); let trayKey = -9
  const drawTray = (k: number) => { if (k === trayKey) return; trayKey = k; const g = cv.getContext('2d')!; g.fillStyle = '#d9dde4'; g.fillRect(0, 0, 384, 384); g.fillStyle = k < 0 ? '#1d5a66' : TINT[k]; g.beginPath(); g.arc(192, 192, 176, 0, 7); g.fill(); g.strokeStyle = '#fff4dc'; g.lineWidth = 6; g.beginPath(); g.arc(192, 192, 160, 0, 7); g.stroke(); if (k >= 0) { g.fillStyle = 'rgba(255,246,226,.92)'; g.beginPath(); g.arc(192, 192, 134, 0, 7); g.fill(); pic(g, k, 192, 192, 96) } else for (let i = 0; i < 3; i++) pic(g, i, 192 + cos(i * 2.09) * 78, 192 + sin(i * 2.09) * 78, 42); mt.needsUpdate = true }
  drawTray(-1)
  const corks = new THREE.InstancedMesh(part('cork'), M.plain, 64); corks.castShadow = true; corks.frustumCulled = false; corks.count = 0; scene.add(corks); const cd = new THREE.Object3D()

  const hud = document.createElement('div'); hud.className = 'bl'
  hud.innerHTML = '<div class="bl-dark"></div><div class="bl-white"></div><div class="bl-chip"></div><div class="bl-main"><span></span><small></small></div><div class="bl-time"><i></i></div><div class="bl-stamp"></div>'
  stage.hud.append(hud); const q = (s: string) => hud.querySelector<HTMLElement>(s)!, [dark, white, chip, main, timer, stamp] = ['.bl-dark', '.bl-white', '.bl-chip', '.bl-main', '.bl-time', '.bl-stamp'].map(q)
  const layout = () => hud.style.setProperty('--u', String(clamp(min(stage.W / 66, stage.H / 37), 8, 34))); layout()
  const icons = new Map<number, string>(), icon = (i: number) => { let u = icons.get(i); if (!u) { const c = document.createElement('canvas'); c.width = c.height = 96; pic(c.getContext('2d')!, i, 48, 48, 41); icons.set(i, (u = c.toDataURL())) } return `<img alt="" src="${u}">` }
  const PIPS: Record<number, number[]> = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }, die = (f: number) => `<span class="die ${f === 1 ? 'one' : ''}">${PIPS[f].map((p) => `<s style="grid-area:${Math.ceil(p / 3)}/${((p - 1) % 3) + 1}"></s>`).join('')}</span>`

  const chairG = (c: string) => part('chair', c)
  const seats: Person[] = ctx.players.map((p, i) => {
    const a = (i / n) * PI * 2, root = new THREE.Group(); root.position.set(sin(a) * SEAT, 0, cos(a) * SEAT); root.rotation.y = a + PI
    const chair = new THREE.Group(), cm = mesh(chairG(p.color), M.gloss); cm.scale.set(1.08, 1, 1); chair.position.z = -BACK; cm.position.z = BACK; chair.add(cm)
    const tilt = new THREE.Group(), hero = new Hero(p.slot, p.color); tilt.position.z = -BACK; hero.root.position.set(0, HIP, BACK); hero.root.scale.setScalar(1.22); tilt.add(hero.root); root.add(chair, tilt); scene.add(root)
    const gun = new Gun(M), cup = mesh(part('cup'), M.plain), jar = mesh(part('jar', p.color), M.gloss); scene.add(gun.root, cup, jar)
    const shots = [0, 1].map(() => { const r = new THREE.Group(), full = mesh(part('shot'), M.gloss), dry = mesh(part('dry'), M.gloss); dry.visible = false; r.add(full, dry); r.scale.setScalar(1.55); scene.add(r); return { root: r, full, dry } })
    const e = document.createElement('div'); e.className = 'bl-seat'; e.style.setProperty('--c', p.color); const say = document.createElement('div'); say.className = 'bl-say'; say.style.display = 'none'; hud.append(e, say)
    const mon = new Monitor(p.color); mon.root.scale.setScalar(n > 6 ? 0.64 : 0.74); scene.add(mon.root)
    return { root, chair, tilt, hero, mon, wraps: new Bandages(hero), worn: 0, a, gun, cup, jar, shots, slot: null, look: 0, dead: -1, jolt: 0, flinch: 0, nerv: 0, mood: -1, moodT: 0, hot: 0, el: e, key: '', say, sayKey: '', talk: '', talkT: 0, L: v3(0.3, 1.1, 0.7), R: v3(-0.3, 1.1, 0.7), lw: 0, rw: 0, fall: 0 }
  })
  seats.forEach((o) => o.root.updateWorldMatrix(true, true))
  seats.forEach((o) => o.mon.root.position.copy(o.root.localToWorld(v3(n > 6 ? 0.68 : 0.86, TOP, 1.3))))
  const loc = (i: number, p: V) => seats[i].root.localToWorld(p), sq = (i: number, r: THREE.Quaternion) => seats[i].root.quaternion.clone().multiply(r), headOf = (i: number, y = 1.72) => v3(sin(seats[i].a) * SEAT, y, cos(seats[i].a) * SEAT)
  // Chủ quán đội nón lá, đứng sau quầy; tới trò Vòng Quay Lớn thì ra đứng cạnh bánh xe
  const boss = new Hero([...Array(8).keys()].find((k) => !ctx.players.some((p) => p.slot === k)) ?? 6, '#fff0d0'), hat = new THREE.Group(); hat.add(mesh(new Builder().cone(0.44, 0.3, '#e8cf8a', [0, 1.78, 0], undefined, 24).build(), M.plain)); boss.attach(2, hat); boss.root.scale.setScalar(1.3); scene.add(boss.root)
  let fate: Wheel | null = null, big: Wheel | null = null

  const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 60), cp = v3(0, 5.5, 7), cl = v3(0, 1, 0), wp = v3(), wl = v3(), P = v3(), evs = new EventReader()
  const nm = (i: number) => ctx.players[i]?.name ?? '', at = (id: string) => ctx.players.findIndex((p) => p.id === id)
  let time = 0, t = 0, lastK = '', lastT = 0, act: Act | null = null, shake = 0, wh = 0, heart = 0, stop = 0, lastMain = '', chipKey = '', stampT = 0, booted = false, count = 0, song = '', cut = false, bossPush = 0
  const done = new Set<string>(), shown = new Map<string, number>(), glassAt: number[] = []
  const junk: { m: THREE.Object3D; v: V; w: V; t: number; snd: string }[] = []
  const toss = (m: THREE.Object3D, p: V, v: V, snd: string) => { m.position.copy(p); scene.add(m); junk.push({ m, v, w: v3(Math.random() * 9 - 4, Math.random() * 9 - 4, 6), t: 0, snd }) }
  const HOST: Record<string, string> = { 'SỐNG!': 'alive', 'Ô BOM!': 'bomb', 'MỞ NỒI LẨU!': 'pot', 'ĐÚNG Y!': 'spot', 'NÓI XẠO!': 'liar', 'ĐẬP BÀN!': 'slam', 'TOÀN THẬT!': 'allTrue', 'TOÀN XẠO!': 'allLies', 'THẬT MÀ!': 'truth', 'XẠO!': 'lie', 'TRẬT RỒI!': 'missed', 'TẤT TAY!': 'allin', 'TỚI LƯỢT XỬ!': 'judge' }
  const mark = (text: string, how: string, sec = 1.5) => { const line = Object.keys(HOST).find((x) => tr(x) === text); if (line) say(HOST[line]); stamp.textContent = text; stamp.className = 'bl-stamp'; void stamp.offsetWidth; stamp.className = 'bl-stamp go ' + how + (act?.k === 'lift' ? ' mid' : act?.k !== 'deal' && act?.k !== 'boast' ? ' low' : ''); stampT = sec }
  const cotton = (h: V, color: string) => { fx.emit({ x: h.x, y: h.y, z: h.z, n: 60, spread: 2.6, vy: 1.4, color: '#e9e2d6', size: 0.13, grow: 0.1, life: 1.6, gravity: 2.4, drag: 2.2 }); fx.emit({ x: h.x, y: h.y, z: h.z, n: 20, spread: 3.4, vy: 2.2, color, size: 0.1, life: 1.1, gravity: 6 }); fx.emit({ x: h.x, y: h.y, z: h.z, n: 6, spread: 1, color: '#ffe9a8', size: 0.35, life: 0.2, glow: 1 }) }
  const once = (k: string, when: number, f: () => void) => { if (t >= when && !done.has(k)) { done.add(k); if (t < when + 0.7) f() } }
  playMusic((song = 'saloon'))

  /** Quạt bài trên tay trái: gốc quạt và hướng mặt bài. */
  const fanAt = (i: number, raise: number): [V, THREE.Quaternion] => { const p = v3(0.2 - raise * 0.06, 1.27 + raise * 0.13, 0.64 - raise * 0.04); return [loc(i, p.clone()), sq(i, aimQ(v3(0 - p.x * 0.6, 1.74 - p.y, 0.02 - p.z)))] }
  const flat = (yaw: number, up: boolean) => eul(0, yaw, 0).multiply(eul(up ? -PI / 2 : PI / 2, 0, 0))
  const hash = (k: number) => { const x = sin(k * 91.7) * 4375.5; return x - Math.floor(x) }

  return {
    render(s, raw) {
      stop = max(0, stop - raw); const dt = stop > 0 ? raw * 0.12 : raw; time += dt
      act = s.act; const kind = s.phase + ':' + (act?.k ?? '') + (act?.a ?? s.turn)
      const fresh = kind !== lastK || s.t < lastT - 0.05
      if (fresh) { t = s.t; done.clear(); lastK = kind; cut = act?.k === 'show' || act?.k === 'gun' || act?.k === 'fate' || act?.k === 'lift'; if (act?.k === 'drink') act.who!.forEach((i) => (glassAt[i] = s.seats[i].cups - 1)) } else { t += dt; if (abs(t - s.t) > 0.35 || stop > 0) t = s.t }
      lastT = s.t
      const k = act?.k, H = act?.h ?? 0, gunny = isCards(s.play) || s.play === 'to' || s.play === 'vong', slotty = s.play === 'may', dicey = isDice(s.play)
      if (!booted) {
        booted = true
        if (slotty) { fate = new Wheel(M); fate.root.scale.setScalar(0.44); fate.root.visible = false; fate.fate(s.tim); scene.add(fate.root); seats.forEach((o, i) => { o.slot = new Slot(ctx.players[i].color, M, reel); scene.add(o.slot.root) }) }
        if (s.play === 'vong') { big = new Wheel(M, false); big.root.scale.setScalar(1.55); big.root.position.set(0, 0.55, -4.9); scene.add(big.root); const st = mesh(part('stand'), M.plain); st.scale.set(1.6, 1.9, 1.6); st.position.set(0, 0, -5.15); scene.add(st) }
        boss.root.position.set(big ? 2.5 : 1.4, 0, big ? -4.7 : -6.4); boss.root.rotation.y = big ? -0.3 : 0
        seats.forEach((o, i) => { o.gun.root.visible = gunny; o.cup.visible = o.jar.visible = dicey; o.shots.forEach((g, j) => (g.root.visible = dicey && j < s.cups)); o.jar.position.copy(loc(i, v3(0.62, TOP, 0.98))); o.jar.quaternion.copy(sq(i, eul(0, 0, 0))) })
      }
      /* ----- Sự kiện một lần ----- */
      evs.read(s.ev, (e) => {
        if (e.k === 'say') { const o = seats[at(e.a)], l = LINES[e.b]; if (o && l) { o.talk = l.t; o.talkT = 2.4; o.mood = l.mood; o.moodT = 1.8; sfx('item', 0.35); const w = at(e.a); say(`taunt${e.b}${voiceOf(w)}`, 1, 'p' + w) } }
        else if (e.k === 'bang') { sfx('pistol', 1.1); sfx('cork', 1.2); wh = 0.8; shake = 0.34; stop = 0.13; const hits = act?.who?.flatMap((w, j) => (act!.hit?.[j] ? [act!.to?.[j] ?? w] : [])) ?? []; for (const b of hits) { const h = headOf(b, 1.62); cotton(h, ctx.players[b].color); seats[b].jolt = 1; flash.position.copy(h).setY(2.1); flash.intensity = 120 } act?.who?.forEach((w, j) => { seats[w].gun.kick = 1; if (act!.hit?.[j] && gunny) { const c = mesh(part('cork'), M.plain); c.scale.setScalar(1.5); toss(c, seats[w].gun.tip(), v3(Math.random() * 3 - 1.5, 2.6, Math.random() * 3 - 1.5), 'drop') } }); seats.forEach((o, i) => { if (!hits.includes(i)) o.flinch = 1 }) }
        else if (e.k === 'click') { sfx('empty', 1.4); act?.who?.forEach((w) => { seats[w].gun.kick = 0.25; if (act!.to?.[0] === w || !act!.to) { const h = headOf(w, 2.05); fx.emit({ x: h.x, y: h.y, z: h.z, n: 6, spread: 0.7, vy: 0.5, color: '#bfe6ff', size: 0.1, life: 0.7, gravity: 3 }) } }) }
        else if (e.k === 'sip') { act?.who?.forEach((w, j) => { const h = headOf(w, 1.7), o = seats[w]; o.hot = 1; if (act!.hit?.[j]) { o.jolt = 1; shake = 0.25; stop = 0.1; sfx('fire', 0.9); sfx('gasp', 1); fx.emit({ x: h.x, y: h.y, z: h.z, n: 34, spread: 1.8, vy: 2.4, color: '#ff7a2a', size: 0.4, grow: 0.5, life: 0.7, glow: 0.9, drag: 2 }) } else sfx('groan', 0.8); for (const x of [0.34, -0.34]) { const e2 = loc(w, v3(x, 1.8, 0.05)); fx.emit({ x: e2.x, y: e2.y, z: e2.z, vx: x * 3 * -cos(o.a), vz: x * 3 * sin(o.a), vy: 1, n: 12, spread: 0.4, color: '#a49c98', size: 0.09, grow: 0.35, life: 0.9, drag: 1.5 }) } }) }
        else if (e.k === 'hot') setTimeout(() => { if (hud.isConnected) { sfx('cylinder', 1); mark(tr(dicey ? 'Ớt cay hơn, một ly là gục!' : slotty ? 'Nón bớt ô tim!' : 'Bàn nóng lên: nạp thêm đạn!'), 'bad', 2) } }, 1900)
        else if (e.k === 'tim') { sfx('heal', 1); mark(tr('SỐNG!'), 'good') }
        else if (e.k === 'bomb') { sfx('boom', 0.7); shake = 0.4; mark(tr('Ô BOM!'), 'bad', 2); fx.boom(0, 2.8, -4.4, 0.5) }
        else if (e.k === 'good') { sfx('win', 0.8); mark(tr('Cửa {0}!', tr(DISH[doorOf(act?.v ?? 0)])), 'gold', 2) }
        else if (e.k === 'ready') sfx('ok', 0.35)
        else if (e.k === 'swap') sfx('card', 0.8)
        else if (e.k === 'win') { sfx('win', 1.2); sfx('clap', 0.8); playMusic(null); setTimeout(() => hud.isConnected && say('ruler'), 900); const h = headOf(s.win >= 0 ? s.win : 0, 2.6); for (const c of ['#ff4b3e', '#ffb61e', '#2fb8ff', '#22c36b']) fx.emit({ x: h.x, y: h.y, z: h.z, n: 22, spread: 2.8, vy: 2.6, color: c, size: 0.13, life: 2, gravity: 3 }) }
      })
      if (s.phase !== 'over') { const want = s.seats.filter((x) => x.alive).length === 2 && n > 2 ? 'tense' : 'saloon'; if (want !== song) playMusic((song = want)) }

      /* ----- Tiếng theo nhịp hoạt cảnh ----- */
      if (act) {
        const a = act.a
        if (k === 'deal') { once('d', 0.35, () => sfx('deal', act!.n ? 1 : 0.4)); once('m', act.n ? 1.7 : 0.5, () => { drawTray(act!.v!); sfx('dish', 1); sfx('bell', 0.6); mark(tr('Món của bàn: {0}', tr(DISH[act!.v!])), 'gold', 1.5); fx.emit({ x: 0, y: TOP + 0.1, z: 0, n: 24, spread: 1.6, vy: 1.4, color: TINT[act!.v!], size: 0.14, life: 0.8, gravity: 3 }) }) }
        else if (k === 'play') { once('p', 0.42, () => sfx('swish', 1)); if (act.tell) once('t', 0.75, () => { seats[a].nerv = 2.6 }) }
        else if (k === 'call') { once('c', 0.45, () => { sfx('wood', 1); sfx(act!.how === 'exact' ? 'bell' : 'hit', 0.8); shake = 0.12; mark(tr(act!.how === 'pot' ? 'MỞ NỒI LẨU!' : act!.how === 'exact' ? 'ĐÚNG Y!' : 'NÓI XẠO!'), act!.how === 'exact' ? 'gold' : 'bad', 1.3) }) }
        else if (k === 'show') { act.cards!.forEach((c, j) => once('f' + j, H + j * 0.28, () => { sfx('card', 1.2); if (c === 6 || c === 4 || c === 5) { sfx(c === 6 ? 'fire' : 'bell', 0.9); shake = 0.15 } })); once('v', H + act.cards!.length * 0.28 + 0.15, () => { const cs = act!.cards!, pot = act!.how === 'pot', sp = cs[0] === 6 && !pot ? 'LÁ ỚT!' : cs[0] === 4 ? 'ĐẬP BÀN!' : cs[0] === 5 ? 'CHỦ QUÁN!' : '', all = !act!.ok!.includes(false); mark(tr(sp || (pot ? (all ? 'TOÀN THẬT!' : !act!.ok!.includes(true) ? 'TOÀN XẠO!' : 'CÓ THẬT CÓ XẠO') : all ? 'THẬT MÀ!' : 'XẠO!')), sp ? 'gold' : all ? 'good' : 'bad', 1.7); sfx(all ? 'ooh' : 'crowd', 0.55) }) }
        else if (k === 'gun') { const w = act.who!; once('g0', 0.5, () => sfx('metal', 0.5)); once('g1', 1.05, () => { sfx('cylinder', 1.1); w.forEach((i) => (seats[i].gun.spin = 24)) }); once('g2', 2.3, () => sfx('cock', 1)); if (t > 2.3 && t < H) { heart -= dt; if (heart <= 0) { heart = max(0.36, 0.8 - (t - 2.3) * 0.3); sfx('heart', 0.9) } } else heart = 0 }
        else if (k === 'drink') { once('k0', 0.55, () => sfx('glass', 0.5)); once('k1', 1.45, () => sfx('gulp', 1.2)); once('k2', 2, () => sfx('gulp', 1)) }
        else if (k === 'roll') { once('r0', 0.55, () => sfx('shake', 1.1)); once('r1', 1.25, () => sfx('shake', 1)); once('r2', 2.12, () => { sfx('dice', 1); sfx('wood', 1); shake = 0.14 }) }
        else if (k === 'lift') { once('l0', 0.35, () => sfx('wood', 0.7)); const c = min(act.n!, Math.floor(ease(0.9, H, t) * act.n! + 0.02)); if (c > count) sfx('tick', 0.9); count = c; once('l1', H, () => { const y = act!.ok![0]; mark(act!.how === 'exact' ? tr(y ? 'ĐÚNG Y!' : 'TRẬT RỒI!') : tr(y ? 'XẠO!' : 'THẬT MÀ!'), act!.how === 'exact' ? (y ? 'gold' : 'bad') : y ? 'bad' : 'good', 1.7); sfx(y ? 'crowd' : 'ooh', 0.55) }) }
        else if (k === 'bid' || k === 'claim') { once('b', 0.3, () => sfx('wood', 0.7)); if (act.tell) once('t', 0.5, () => { seats[a].nerv = 2.6 }) }
        else if (k === 'ante') { once('d', 0.4, () => sfx('deal', 1)); once('c', 1.5, () => sfx('chips', 1)) }
        else if (k === 'board') act.cards!.forEach((_, j) => once('f' + j, 0.3 + j * 0.3, () => sfx('card', 1)))
        else if (k === 'bet') { once('c', 0.5, () => { sfx(act!.how === 'fold' || act!.how === 'coward' ? 'card' : 'chips', 1.1); if (act!.how === 'all') { shake = 0.2; sfx('hit', 1); mark(tr('TẤT TAY!'), 'bad', 1.6) } }); if (act.tell) once('t', 0.8, () => { seats[a].nerv = 2.6 }) }
        else if (k === 'duel') once('w', H, () => { sfx('win', 0.7); mark(tr(act!.how!), 'gold', 2) })
        else if (k === 'pull') { once('p', 0.55, () => { sfx('reel', 1.2); seats[a].slot!.pull = 1 }); once('q', 1.4, () => sfx('reel', 1)); once('s', H + 0.05, () => sfx('notch', 1)) }
        else if (k === 'open') { once('o', H, () => { const y = act!.ok![0]; mark(tr(y ? 'XẠO!' : 'THẬT MÀ!'), y ? 'bad' : 'good', 1.6); sfx(y ? 'crowd' : 'payout', 0.7) }) }
        else if (k === 'judge') once('j', 0.5, () => { sfx('bell', 1); mark(tr('TỚI LƯỢT XỬ!'), 'bad', 2) })
        else if (k === 'boast' && act.n) once('w', 0.3, () => { sfx('wave', 0.8); mark(tr('Vòng {0}/{1}', act!.n!, ROUNDS), 'gold', 1.6) })
        else if (k === 'bare') once('b', 0.4, () => sfx('ooh', 0.6))
        else if (k === 'slam') once('x', 0.85, () => { sfx('boom', 0.7); sfx('wood', 1.2); shake = 0.45; mark(tr('ĐẬP BÀN!'), 'gold', 1.8); fx.emit({ x: 0, y: TOP + 0.1, z: 0, n: 40, spread: 3.4, vy: 2, color: '#ffd23f', size: 0.16, life: 0.8, gravity: 5, glow: 0.6 }) })
      }
      if (!s.pile.length && k !== 'show' && k !== 'gun' && k !== 'play' && k !== 'call') shown.clear()
      if (k === 'show') { const ids = s.pile.flatMap((p, x) => Array.from({ length: p.n }, (_, j) => `p${x}:${j}`)).slice(-act!.cards!.length); act!.cards!.forEach((c, j) => { if (t > H + j * 0.28) shown.set(ids[j], c) }) }

      /* ----- Vòng quay ----- */
      if (big) { big.doors(s.cells); big.update(dt); if (k === 'wheel') { if (big.turn(max(0, t - 0.6), H - 0.6, act!.v!, CELLS)) sfx('notch', 0.8); once('w', 0.55, () => { bossPush = 1; sfx('swish', 1.2) }) } }
      bossPush = damp(bossPush, 0, 2.4, dt); { const c = time * 0.6, bp = POSES.idle(time); boss.set(big && k === 'wheel' && t < 1.3 ? { ...bp, b: [0.1, 0.9 - ease(0.35, 0.7, t) * 1.6, 0, 0], l: [-1.9 + ease(0.35, 0.7, t) * 1.2, 0.5, -0.3], r: [-1.9 + ease(0.35, 0.7, t) * 1.2, 0.4, -0.3] } : { ...bp, h: [0.1, sin(c) * 0.5, 0], r: [-1.1, 0.25, -1.5 + sin(time * 3) * 0.12], l: [-1.05, 0.2, -1.5 - sin(time * 3) * 0.12] }, dt, 9) }
      const fateI = k === 'fate' ? act!.a : -1
      if (fate) { fate.root.visible = k === 'fate'; if (k === 'fate') { fate.root.position.copy(loc(fateI, v3(0.34, TOP - 0.02, 1.02 + (1 - ease(0, 0.5, t)) * 0.7))); fate.root.quaternion.copy(sq(fateI, eul(0, PI, 0))); if (fate.turn(max(0, t - 0.95), H - 0.95, act!.v!)) sfx('notch', 1); once('sp', 0.95, () => sfx('swish', 1.3)); fate.update(dt) } }

      /* ----- Từng người ----- */
      const want: Want[] = []; let nd = 0, nc = 0
      const hurt = act?.who && act.hit && t >= H, tgt = k === 'gun' ? act!.to! : [], multi = (act?.who?.length ?? 0) > 1
      seats.forEach((o, i) => {
        const st = s.seats[i], alive = st.alive, D = (p: V) => loc(i, p)
        o.jolt = damp(o.jolt, 0, 3.6, dt); o.flinch = damp(o.flinch, 0, 3.2, dt); o.nerv = max(0, o.nerv - dt); o.moodT = max(0, o.moodT - dt); o.talkT = max(0, o.talkT - dt); o.hot = damp(o.hot, 0, 0.8, dt); if (o.hot > 0.02) o.hero.flash('#ff2a10', o.hot * 0.55); else if (o.hot > 0) { o.hot = 0; o.hero.flash('#000000', 0) }
        const wn = st.hp >= s.maxHp || !alive && s.maxHp < 2 ? 0 : min(WRAPS, Math.round((1 - st.hp / s.maxHp) * WRAPS)); if (wn !== o.worn) { o.wraps.show(wn); o.worn = wn; if (wn) sfx('wrap', 0.6) } o.wraps.update(dt)
        o.mon.update(dt, cam.position, st.hp, s.maxHp, alive)
        if (alive) { o.dead = -1; o.fall = 0; const a = -max(0, sin(o.jolt * 3.1)) * 0.32 * o.jolt; o.chair.rotation.set(a, 0, 0); o.tilt.rotation.set(a, 0, 0); o.tilt.position.set(0, 0, -BACK); o.chair.position.set(0, 0, -BACK) }
        else {
          // Bật ngửa cùng ghế nhựa, đập nền, ghế nảy đi, nằm im
          const was = o.dead; o.dead = was < 0 ? (s.t > 1.5 && k !== 'gun' && k !== 'drink' && k !== 'fate' ? 9 : 0) : was + dt; const d = o.dead, F = 0.6, u = clamp(d / F, 0, 1), z = max(0, d - F), bo = exp(-z * 5) * abs(sin(z * 11)) * (z > 0 ? 1 : 0), sl = 1 - exp(-z * 4.5), ang = (-PI / 2) * (0.12 * Math.sqrt(u) + 0.88 * u * u * u); o.fall = u
          o.chair.rotation.set(ang + bo * 0.4, 0, sl * 0.7); o.chair.position.set(sl * -0.75, bo * 0.2 + sl * 0.12, -BACK + sl * 0.1); o.tilt.rotation.set(ang + bo * 0.12, -sl * 0.3, 0); o.tilt.position.set(sl * 0.3, bo * 0.2 - sl * 0.15, -BACK - sl * 1.05)
          if (was >= 0 && was < F && d >= F) { sfx('wood', 1); sfx('land', 1.2); shake = max(shake, 0.28); const p = headOf(i, 0.15).multiplyScalar(1.45).setY(0.15); fx.emit({ x: p.x, y: 0.15, z: p.z, n: 18, spread: 2.4, vy: 0.9, color: '#5e5668', size: 0.16, grow: 0.7, life: 0.8, gravity: 1 }) }
        }
        /* Nhìn vào chỗ đang có chuyện */
        const w = act?.who?.indexOf(i) ?? -1, mine = w >= 0 && (k === 'gun' || k === 'drink' || k === 'fate'), on = s.phase === 'turn' && s.turn === i, ask = s.phase === 'all' && s.wait[i]
        const f = k === 'gun' ? (mine ? tgt[w] : tgt[0]) : k === 'call' ? (i === act!.a ? act!.b! : act!.a) : act && ['play', 'bid', 'claim', 'drink', 'fate', 'bet', 'nod', 'open', 'slam', 'judge'].includes(act.k) ? (k === 'judge' ? act.b! : act.a) : s.phase === 'turn' ? s.turn : s.phase === 'over' ? s.win : -1
        let ly = 0; if (f >= 0 && f !== i) { const h = headOf(f); ly = Math.atan2(h.x - o.root.position.x, h.z - o.root.position.z) - o.root.rotation.y; ly = Math.atan2(sin(ly), cos(ly)) } else if (big && (k === 'wheel' || k === 'boast' || s.phase === 'all')) { ly = Math.atan2(-o.root.position.x, -4.9 - o.root.position.z) - o.root.rotation.y; ly = Math.atan2(sin(ly), cos(ly)) }
        o.look = lerpAngle(o.look, clamp(ly, -1.15, 1.15), 1 - exp(-5 * dt))
        /* Dáng gốc: ngồi bàn. Từng việc đè lên. */
        const T = POSES.table(time + i * 2), holds = isCards(s.play) || s.play === 'to', cn = st.n, fan = alive && holds && cn > 0 && !st.fold && k !== 'duel' && !(mine && k === 'gun') && k !== 'deal' && k !== 'ante' || (alive && holds && cn > 0 && !st.fold && (k === 'deal' || k === 'ante') && t > 1.15)
        let pose: Pose = { ...T, h: [0.08, o.look, 0] }, L: V | null = fan ? v3(0.2, 1.24, 0.62) : v3(0.34, TOP + 0.07, 0.74), R: V | null = v3(-0.34, TOP + 0.07, 0.74), fast = 9
        const raise = on || ask ? 1 : 0
        if (fan && raise) { L = v3(0.14, 1.38, 0.6); pose = { ...T, b: [0.08, 0, 0, -0.34], h: [0.3 + sin(time * 1.3) * 0.05, -0.1, 0] }; R = v3(-0.06 + sin(time * 2.1) * 0.09, 1.5, 0.66) }
        else if (on || ask) { pose = { ...T, b: [0.12, 0, 0, -0.34], h: [0.22, o.look, 0] }; R = v3(-0.34, TOP + 0.07 + max(0, sin(time * 9)) * 0.03, 0.74) }
        if (act && act.a === i && alive) {
          if (k === 'play') { const u = ease(0, 0.25, t), z = ease(0.28, 0.5, t), y = ease(0.8, 1.2, t); R = path(t, [0, v3(-0.3, 1.1, 0.75)], [0.22, v3(0.1, 1.5, 0.66)], [0.5, v3(-0.08, 1.4, 1.22)], [0.8, v3(-0.1, 1.2, 1.15)], [1.25, v3(-0.34, TOP + 0.07, 0.74)]); pose = { ...T, b: [0.1 + z * 0.22 * (1 - y), -0.2 * u + 0.35 * z * (1 - y), 0, -0.34], h: [0.05, 0, 0] }; fast = 16 }
          else if (k === 'slam') { const u = ease(0.1, 0.55, t), z = ease(0.72, 0.86, t); R = path(t, [0, v3(-0.3, 1.1, 0.75)], [0.6, v3(-0.35, 2.15, 0.3)], [0.72, v3(-0.35, 2.2, 0.25)], [0.86, v3(-0.1, TOP + 0.06, 1.0)], [1.9, v3(-0.1, TOP + 0.06, 1.0)]); pose = { ...T, b: [-0.2 * u + 0.6 * z, 0, 0, -0.34 + u * 0.12], h: [-0.1, 0, 0] }; fast = 22 }
          else if (k === 'call') { const u = ease(0.05, 0.45, t); pose = { ...T, b: [0.12 + u * 0.18, clamp(ly, -1.1, 1.1) * 0.55 + 0.25, 0, -0.34 + u * 0.14], h: [-0.05, clamp(ly, -1.1, 1.1) * 0.4, 0] }; const d = v3(sin(ly), 0.12, cos(ly)); R = v3(-0.32, 1.5, 0.12).add(d.multiplyScalar(0.74 + sin(time * 26) * 0.012 * (t > 0.45 ? 1 : 0))); L = v3(0.36, 1.1, 0.5); fast = 18 }
          else if (k === 'bid' || k === 'claim') { const u = ease(0, 0.3, t) - ease(1, 1.4, t); R = v3(-0.32, TOP + 0.08 + u * 0.42 - (t > 0.24 && t < 0.4 ? 0.3 : 0), 0.78 + u * 0.12); pose = { ...T, b: [0.1 + u * 0.14, 0, 0, -0.34 + u * 0.06], h: [-0.08, o.look, 0] }; fast = 14 }
          else if (k === 'nod') pose = { ...T, h: [0.1 + sin(t * 11) * 0.22 * (1 - ease(0.8, 1.2, t)), o.look, 0] }
          else if (k === 'bet') { const u = act.how === 'all', z = path(t, [0, v3(-0.4, 1.09, 0.8)], [0.45, v3(0.1, 1.12, 0.9)], [0.75, v3(0.34, 1.1, 1.08)], [1.2, v3(-0.34, TOP + 0.07, 0.74)]); if (act.how === 'fold' || act.how === 'coward') { R = path(t, [0, v3(0.1, 1.4, 0.66)], [0.5, v3(-0.05, 1.25, 1.2)], [1, v3(-0.34, TOP + 0.07, 0.74)]); pose = { ...T, b: [0.05, 0, 0, -0.34], h: [0.35, o.look, 0.1] } } else { R = z; if (u) L = v3(z.x + 0.25, z.y, z.z); pose = { ...T, b: [0.12 + ease(0.3, 0.75, t) * (u ? 0.42 : 0.2) * (1 - ease(1, 1.4, t)), 0, 0, -0.34], h: [-0.05, 0, 0] } } fast = 14 }
          else if (k === 'pull') { const y = 1.52 - ease(0.45, 0.7, t) * 0.3 + ease(0.95, 1.3, t) * 0.2; L = t < 1.3 ? v3(0.33, y, 1.02 + ease(0.45, 0.7, t) * -0.12) : v3(0.34, TOP + 0.07, 0.74); pose = { ...T, b: [0.16 + ease(0.45, 0.7, t) * 0.12 - ease(0.95, 1.3, t) * 0.12, 0, 0.05, -0.34], h: [0.15, 0, 0] }; fast = 14 }
          else if (k === 'judge') { const u = ease(0.3, 0.7, t), b = headOf(act.b!), g = Math.atan2(b.x - o.root.position.x, b.z - o.root.position.z) - o.root.rotation.y; pose = { ...T, b: [0.2 * u, clamp(Math.atan2(sin(g), cos(g)), -1, 1) * 0.6, 0, -0.3], h: [0, 0, 0] }; R = v3(-0.28, 1.4, 0.1).add(v3(sin(g), 0.1, cos(g)).multiplyScalar(0.62)) }
        }
        if (act?.k === 'call' && act.b === i) pose = { ...T, b: [-0.14 * ease(0.4, 0.6, t), 0, 0, -0.34], h: [0, o.look, 0] }

        /* Súng bông: với lấy, xoay ổ, kê đầu hoặc nhắm người khác, trả về bàn */
        const g = o.gun, gp0 = v3(-0.6, TOP + 0.05, 1.0), gq0 = aimQ(v3(0.55, 0, 0.8), v3(-0.75, 0.2, 0.55))
        if (gunny) {
          if (mine && k === 'gun' && (alive || t < H + 0.1)) {
            const self = tgt[w] === i, k1 = ease(0.45, 0.95, t), k2 = ease(1.9, 2.45, t), back = ease(H + (hurt && act!.hit![w] && self ? 0.02 : 0.5), H + 1.05, t), up = v3(0, 1, 0)
            let p2: V, q2: THREE.Quaternion; const tremble = sin(time * 31) * 0.005 * k2
            if (self) { const d = v3(0.78, 0.55, -0.3).normalize(), m = v3(-0.5, 1.56 + tremble, 0.32); q2 = aimQ(d, up); p2 = m.sub(v3(0, 0.085, 0.33).multiplyScalar(1.4).applyQuaternion(q2)) }
            else { const h = headOf(tgt[w], 1.6), lo = o.root.worldToLocal(h), from = v3(-0.12, 1.52, 0.1), d = lo.sub(from).normalize(); q2 = aimQ(d, up); p2 = from.addScaledVector(d, 0.52 - g.kick * 0.12) }
            const gp = path(t, [0.45, gp0], [0.95, v3(-0.1, 1.36, 0.62)]).lerp(p2, k2).lerp(gp0, back), gq = gq0.clone().slerp(aimQ(v3(0.8, 0.12, 0.6), up), k1).slerp(q2, k2).slerp(gq0, back)
            if (self && g.kick > 0.01) gp.x -= g.kick * 0.1
            g.root.position.copy(D(gp.clone())); g.root.quaternion.copy(sq(i, gq)); g.cock = t > 2.3 && t < H ? 1 : 0; g.root.updateWorldMatrix(true, true)
            R = t < 0.45 ? path(t, [0, v3(-0.34, 1.07, 0.74)], [0.42, gp0]) : back > 0.95 ? v3(-0.34, TOP + 0.07, 0.74) : gp.clone(); L = t > 0.9 && t < 1.85 ? o.root.worldToLocal(g.drum.getWorldPosition(v3())).add(v3(0.03 + sin(t * 20) * 0.02, 0.05, 0)) : self ? v3(0.32, TOP + 0.1, 0.72) : v3(0.3, TOP + 0.07, 0.74)
            const lk = self ? 0 : clamp(ly, -1.1, 1.1), sq2 = self && t > 2.4 && t < H ? 1 : 0; fast = 13
            pose = { ...T, b: [0.08 + (t < 1.9 ? 0.06 : 0), lk * 0.7, sin(time * 27) * 0.01 * k2, -0.34], h: [t > 0.6 && t < 1.9 ? 0.32 : sq2 * 0.06, lk * 0.35, self ? k2 * 0.14 * (1 - back) : 0] }
            if (self && !hurt && t > 2.4) o.hero.root.position.y = HIP + sin(time * 34) * 0.004; else o.hero.root.position.y = HIP
          } else { const a = 1 - exp(-10 * dt); g.root.position.lerp(D(gp0), t < 0.1 && !g.root.position.lengthSq() ? 1 : a); g.root.quaternion.slerp(sq(i, gq0), a); g.cock = 0; if (g.root.position.lengthSq() < 0.5) g.root.position.copy(D(gp0)) }
          g.update(dt); g.cork.visible = !(mine && hurt && act!.hit![w]); if (!alive && o.dead > 1.2) g.root.visible = false
        }
        if (k === 'gun' && !mine && tgt.includes(i) && alive && t > 2 && !hurt) { pose = { ...T, b: [-0.2, 0, sin(time * 26) * 0.012, -0.34], h: [0.05, o.look, 0] }; L = v3(0.32, 1.62, 0.42); R = v3(-0.32, 1.62, 0.42) }

        /* Gáo dừa và ly ớt */
        if (dicey) {
          const c = o.cup, rest = v3(0, TOP + 0.004, 1.12), cq = eul(0, i, 0); c.visible = alive || o.dead < 0.5
          if (k === 'roll' && alive) {
            const u = ease(0.35, 0.6, t) * (1 - ease(2.0, 2.12, t)), sh = u * ease(0.6, 0.8, t), p = rest.clone().add(v3(sin(time * 24 + i) * 0.08 * sh, u * 0.5 + abs(sin(time * 19 + i)) * 0.12 * sh, -0.3 * u)), pk = ease(2.4, 2.6, t) * (1 - ease(2.95, 3.15, t))
            c.position.copy(D(p.clone().add(v3(0, pk * 0.02, pk * 0.02)))); c.quaternion.copy(sq(i, eul(sin(time * 24 + i) * 0.35 * sh + pk * 0.42, 0, cos(time * 21 + i) * 0.35 * sh).multiply(cq))); L = p.clone().add(v3(0.2, 0.12, 0)); R = p.clone().add(v3(-0.2, 0.12, 0)); pose = { ...T, b: [0.1 + pk * 0.15, 0, sin(time * 24 + i) * 0.03 * sh, -0.34], h: [0.15 + pk * 0.3, 0, 0] }; fast = 20
          } else if (s.dice && alive && k !== 'roll') {
            const u = ease(0.1 + i * 0.03, 0.55 + i * 0.03, k === 'lift' ? t : 9), p = rest.clone().add(v3(0.0, u * 0.5, -0.38 * u)); if (!mine) { c.position.lerp(D(p.clone()), 1 - exp(-14 * dt)); c.quaternion.slerp(sq(i, eul(-0.5 * u, 0, 0).multiply(cq)), 1 - exp(-14 * dt)) } if (!mine) { L = p.clone().add(v3(0.2, 0.1, 0)); R = p.clone().add(v3(-0.2, 0.1, 0)) } else { c.position.lerp(D(v3(0.05, TOP, 0.88)), 1 - exp(-9 * dt)); c.quaternion.copy(sq(i, cq)) }
          } else { const pk = on ? max(0, sin(time * 0.9)) ** 3 : 0; c.position.lerp(D(rest.clone().add(v3(0, pk * 0.03, pk * 0.03))), 1 - exp(-14 * dt)); c.quaternion.slerp(sq(i, eul(pk * 0.5, 0, 0).multiply(cq)), 1 - exp(-14 * dt)); if (on || (!act && alive)) { L = v3(0.19, TOP + 0.14, 1.04); if (on) pose.h = [0.18 + pk * 0.25, o.look * (1 - pk), 0]; pose.b = [0.14, 0, 0, -0.34] } }
          o.jar.visible = alive || o.dead < 0.5
          o.shots.forEach((x, j) => {
            if (j >= s.cups) return; const r = v3(-0.52 - j * 0.17, TOP + 0.002, 0.98 - j * 0.06), me = mine && k === 'drink' && glassAt[i] === j; x.root.visible = alive || o.dead < 0.5
            const full = me ? t < 1.9 : j < st.cups; x.full.visible = full; x.dry.visible = !full
            if (me && t < 3) { const p = path(t, [0.5, r], [1.1, v3(-0.05, 1.5, 0.52)], [1.3, v3(-0.03, 1.6, 0.47)], [2.1, v3(-0.03, 1.62, 0.46)], [2.6, r]), tl = ease(1.15, 1.7, t) * (1 - ease(2.1, 2.35, t)); x.root.position.copy(D(p.clone())); x.root.quaternion.copy(sq(i, eul(-1.35 * tl, 0, 0))); R = t < 0.5 ? path(t, [0, v3(-0.34, 1.08, 0.74)], [0.45, r.clone().add(v3(0, 0.08, 0))]) : p.clone().add(v3(-0.12, 0.03, -0.02)); pose = { ...T, b: [0.05 - tl * 0.18, 0, 0, -0.34], h: [-0.1 - tl * 0.35, 0, 0] }; fast = 14 }
            else { x.root.position.copy(D(r)); x.root.quaternion.copy(sq(i, eul(0, -0.6 - j, 0))) }
          })
          if (mine && k === 'drink' && t > H && alive) { pose = { ...T, b: [0.1 + sin(time * 17) * 0.05, 0, sin(time * 13) * 0.08, -0.34], h: [-0.25, sin(time * 21) * 0.25, 0] }; L = v3(0.16, 1.66 + sin(time * 24) * 0.05, 0.62); R = v3(-0.16, 1.66 + cos(time * 24) * 0.05, 0.62); fast = 18 }
          if (s.dice?.[i]?.length && k !== 'roll') s.dice[i].forEach((d, j) => { const hot = k === 'lift' || k === 'drink' || !act ? d === (act?.k === 'lift' ? act.v : s.bid?.f) || (s.play === 'xxdo' && d === 1) : false, lit = hot ? (k === 'lift' ? ease(0.9 + ((i * 5 + j) / (n * 5)) * (H - 1.1), 1.1 + ((i * 5 + j) / (n * 5)) * (H - 1.1), t) : 1) : 0; if (nd < 40) dice.put(nd++, d, D(v3(-0.32 + j * 0.16, TOP + 0.062 + lit * 0.03, 1.12 + (j % 2) * 0.05)), o.a + hash(i * 7 + j) * 0.8, lit, k === 'lift' && !hot && t > H) })
        }

        /* Máy kéo và nón */
        if (o.slot) {
          const m = o.slot, open = k === 'open' && act!.b === i, u = open ? ease(0.5, 1.3, t) : 0; m.face = damp(m.face, u, 12, dt); m.root.visible = alive || o.dead < 0.6
          m.root.position.copy(D(v3(0, TOP, (fateI === i ? 1.2 + ease(0, 0.4, t) * 0.42 : 1.2) - m.face * 0.04))); m.root.quaternion.copy(sq(i, eul(0, PI * (1 - m.face), 0))); const pk = st.peek, spin = k === 'pull' && act!.a === i && t > 0.55 && t < H
          m.show(spin ? [-1, -1, -1, -1] : s.reel?.i === i && (k !== 'open' || t > 1.25) ? s.reel.c : [5, 5, 5, pk < 0 ? 5 : pk]); m.update(dt)
          if (open) { L = v3(0.32, 1.25, 1.02); R = v3(-0.32, 1.25, 1.02) } else if (on && !s.claim) pose = { ...T, b: [0.24, 0, 0, -0.34], h: [0.28, 0, 0] }
        }
        if (fateI === i && alive) { const u = ease(0.55, 0.8, t), z = ease(0.85, 1.02, t); L = t < 1.5 ? v3(0.76, 1.5 + u * 0.3 - z * 0.62, 0.84) : v3(0.2, 1.42, 0.5); R = t < 1.5 ? v3(-0.34, TOP + 0.07, 0.72) : v3(-0.2, 1.42, 0.5); pose = { ...T, b: [t < 1.5 ? 0.22 : 0.05, 0, 0, -0.34], h: [-0.02 + (t > 1.5 ? sin(time * 24) * 0.02 : 0), 0, 0] }; if (t > H && !hurt) pose = { ...T, l: POSES.cheer(time).l, r: POSES.cheer(time).r, h: [-0.15, 0, 0] }; if (t > H) { L = R = null } fast = 14 }

        /* Đạn cược dựng trước mặt */
        if (s.play === 'to' && alive) for (let j = 0; j < st.bet && nc < 64; j++) { cd.position.copy(D(v3(0.4 + (j % 4) * 0.085, TOP + 0.06, 1.15 + Math.floor(j / 4) * 0.1))); cd.quaternion.setFromAxisAngle(v3(1, 0, 0), -PI / 2); const drop = k === 'bet' && act!.a === i && (act!.how === 'all' || j === st.bet - 1) ? 1 - ease(0.45, 0.7, t) : 0; cd.position.y += drop * 0.12; cd.scale.setScalar(1.45 * (k === 'bet' && drop > 0.98 ? 0.001 : 1)); cd.updateMatrix(); corks.setMatrixAt(nc++, cd.matrix) }

        /* Lộ tật: mỗi con thú một kiểu */
        if (o.nerv > 0 && alive && !mine) { const z = min(1, o.nerv * 2, (2.6 - o.nerv) * 4), h = i % 4; if (h === 0) { R = v3(-0.3, 1.86 + sin(time * 18) * 0.05, 0.12); pose.h = [0.1, 0.25 * z, 0.12 * z] } else if (h === 1) pose.h = [0.12, sin(time * 5) * 0.75 * z, 0]; else if (h === 2) { pose.b = [0.12, 0, sin(time * 30) * 0.035 * z, -0.34 + sin(time * 30) * 0.012]; pose.h = [0.25, 0, 0] } else { R = v3(-0.08, 1.92, 0.36); pose.h = [-0.1, -0.2 * z, 0] } if (Math.random() < dt * 9) { const p = headOf(i, 2.1); fx.emit({ x: p.x, y: p.y, z: p.z, n: 1, spread: 0.6, vy: 0.9, color: '#a8e4ff', size: 0.12, life: 0.7, gravity: 5 }) } }
        else if (o.moodT > 0 && alive && !mine && !(act && (act.a === i || act.b === i))) { const m = o.mood; if (m === 0) pose = { ...T, b: [-0.06, 0, sin(time * 15) * 0.05, -0.34 + abs(sin(time * 15)) * 0.03], h: [-0.18, o.look, 0] }; else if (m === 1) { pose = { ...T, b: [0.24, 0, 0, -0.3], h: [0.02, o.look, 0] }; R = v3(-0.32, TOP + 0.08 + max(0, sin(time * 14)) * 0.18, 0.8) } else if (m === 2) { pose = { ...T, b: [-0.1, 0, 0, -0.34], h: [0.1, o.look, sin(time * 20) * 0.06] }; L = v3(0.3, 1.78, 0.34); R = v3(-0.3, 1.78, 0.34) } else R = v3(-0.28, 1.4, 0.1).add(v3(sin(o.look), 0.1, cos(o.look)).multiplyScalar(0.6 + sin(time * 12) * 0.03)) }
        if (s.phase === 'over' && alive) { if (i === s.win) { pose = { ...T, l: [-0.5, 1.95 + sin(time * 9) * 0.2, -0.35], r: [-0.5, 1.95 - sin(time * 9) * 0.2, -0.35], b: [-0.05, 0, sin(time * 5) * 0.06, -0.3 + abs(sin(time * 7)) * 0.08], h: [-0.15, 0, 0] }; L = R = null } }
        if (!alive) { o.hero.set(o.dead < 0.9 ? POSES.flail(o.dead * 1.6) : { ...POSES.limp(), rl: [-0.1 - max(0, 1.7 - o.dead) * 0.9, 0.3, 0.15] }, dt, o.dead < 0.9 ? 22 : 7); L = R = null }
        else if (o.jolt > 0.15) { o.hero.set({ ...T, b: [-0.32 * o.jolt, 0.3 * o.jolt, 0, -0.34], h: [0.3, sin(time * 16) * 0.35 * o.jolt, 0.2 * o.jolt], l: [-1.7, 0.6, -1.4], r: [-0.4, 1.3 * o.jolt, -0.6] }, dt, 20); L = R = null }
        else if (o.flinch > 0.25 && !mine) { o.hero.set({ ...T, b: [0.32 * o.flinch, o.look * 0.2, 0, -0.34], h: [0.4 * o.flinch, -o.look * 0.6, 0.2 * o.flinch] }, dt, 14); L = v3(0.28, 1.75, 0.3); R = v3(-0.28, 1.75, 0.3) }
        else o.hero.set(pose, dt, fast)
        o.root.updateWorldMatrix(true, false); const sm = 1 - exp(-(fast > 12 ? 26 : 11) * dt)
        for (const h of [0, 1] as const) { const tg = h ? R : L, cur = h ? o.R : o.L; if (tg) cur.lerp(tg, sm); const wk = h ? (o.rw = damp(o.rw, tg ? 1 : 0, 12, dt)) : (o.lw = damp(o.lw, tg ? 1 : 0, 12, dt)); o.hero.reach(h, D(cur.clone()), wk) }

        /* Bài trên tay */
        if (alive && holds && cn > 0 && s.phase !== 'over') {
          const [fp, fq] = fanAt(i, raise), deal = k === 'deal' || k === 'ante', duel = s.hands && s.hands[i]?.length && (k === 'duel' || k === 'gun'), sz = s.play === 'to' ? 0.44 : 0.4
          for (let j = 0; j < cn; j++) {
            const id = `h${i}:${j}`, wait = deal && t < 1 ? 0.25 + (j * n + i) * (0.75 / (cn * n)) : 0
            if (duel) { const win = act?.k === 'duel' ? act.ok![i] : false, p = headOf(i, TOP + 0.03).multiplyScalar(0.55); p.x += (j - 0.5) * 0.34; p.y = TOP + 0.03 + j * 0.01 + (win && t > H ? 0.08 : 0); want.push({ id, face: t > 0.25 + i * 0.1 || k === 'gun' ? 8 + s.hands![i][j] : -1, p, q: flat(0, true), s: 0.56, fast: 8, glow: win && t > H ? 0.8 : k === 'duel' && t > H ? -0.8 : 0 }); continue }
            if (st.fold && s.play === 'to') { want.push({ id, face: -1, p: v3(-0.9 + i * 0.05, TOP + 0.02 + (i * 2 + j) * 0.011, -0.95), q: flat(i + j, false), s: 0.44, arc: true }); continue }
            if (mine && k === 'gun') { want.push({ id, face: -1, p: D(v3(0.42 + j * 0.02, TOP + 0.02 + j * 0.011, 1.0)), q: flat(o.a, false), s: 0.4 }); continue }
            if (deal && t < 1.15) { want.push({ id, face: -1, p: D(v3(0.1 + (j % 3) * 0.02, TOP + 0.02 + j * 0.011, 1.05)), q: flat(o.a + 0.1 * j, false), s: 0.4, from: v3(0, TOP + 0.12, 0), wait, arc: true, fast: 8 }); continue }
            const a = -(j - (cn - 1) / 2) * min(0.24, 1.15 / cn), qf = fq.clone().multiply(eul(0, 0, a)); want.push({ id, face: -1, p: fp.clone().add(v3(0, 0.886 * sz * 0.5, 0).applyQuaternion(qf)).add(v3(0, 0, j * 0.008).applyQuaternion(fq)), q: qf, s: sz, fast: 20, from: v3(0, TOP + 0.1, 0) })
          }
        }
      })
      /* ----- Bài trên bàn ----- */
      const pile = (x: number, j: number): [V, number] => { const h = hash(x * 3.7 + j * 1.3 + s.round), r = 0.1 + hash(x * 2.1 + j) * 0.28, a = h * 6.28; return [v3(cos(a) * r, TOP + 0.02 + (x * 3 + j) * 0.009, sin(a) * r), h * 6.28] }
      let left = k === 'show' ? s.pile.reduce((a, p) => a + p.n, 0) - act!.cards!.length : 1e9, ord = 0
      s.pile.forEach((p, x) => { for (let j = 0; j < p.n; j++) {
        const id = `p${x}:${j}`, [pp, yaw] = pile(x, j), up = ord++ - left
        if (up >= 0) { const m = act!.cards!.length, c = cam.position, r = v3(0, 0, 0).add(cl).sub(c).normalize(), rt = v3(-r.z, 0, r.x).normalize(), pos = v3(0, 1.5, 0).addScaledVector(rt, (up - (m - 1) / 2) * 0.72 * -1 * -1), on2 = t > H + up * 0.28, qq = aimQ(c.clone().sub(pos)), fl = on2 ? qq : qq.multiply(eul(0, PI, 0)); if (t < 0.35) { want.push({ id, face: -1, p: pp, q: flat(yaw, false), s: 0.5 }); continue } const okk = act!.ok![up], late = t > H + m * 0.28; want.push({ id, face: on2 ? act!.cards![up] : -1, p: pos, q: fl, s: 0.92, fast: 9, glow: late ? (okk ? 0.5 : 0) : 0 }) }
        else { const f = shown.get(id); want.push({ id, face: f ?? -1, p: pp, q: flat(f === undefined ? yaw : yaw * 0.1, f !== undefined), s: 0.5, arc: true, fast: 8, from: loc(p.by, v3(-0.08, 1.4, 1.22)) }) }
      } })
      if (k === 'play' && t < H) { const [fp] = fanAt(act!.a, 1); for (let j = 0; j < act!.n!; j++) { const hd = seats[act!.a].R.clone().add(v3(j * 0.03, 0.05, 0.06)); want.push({ id: `p${s.pile.length}:${j}`, face: -1, p: loc(act!.a, hd), q: sq(act!.a, aimQ(v3(0, 0.6, -1)).multiply(eul(0, 0, -j * 0.12))), s: 0.42, fast: 26, from: fp }) } }
      if (k === 'slam') want.push({ id: 'slam', face: t > 0.8 ? 4 : -1, p: t > 0.75 ? v3(0, TOP + 0.03, 0) : loc(act!.a, seats[act!.a].R.clone()), q: t > 0.75 ? flat(0, true) : sq(act!.a, aimQ(v3(0, 0.5, -1))), s: 0.8, fast: 22 })
      if (s.play === 'to') { const cs = s.board; cs.forEach((c, j) => { const f = k === 'board' ? cs.length - act!.cards!.length : 99, on2 = j < f || t > 0.45 + (j - f) * 0.3; want.push({ id: 'b' + j, face: on2 ? 8 + c : -1, p: v3((j - 2) * 0.45, TOP + 0.02, 0.02), q: flat(0, on2), s: 0.67, from: v3(1.6, TOP + 0.1, -0.6), wait: j < f ? 0 : (j - f) * 0.3, arc: true, fast: 8, glow: k === 'duel' && t > H ? 0.15 : 0 }) }) }
      tray.visible = isCards(s.play); cards.update(want, dt); dice.done(nd); corks.count = nc; corks.instanceMatrix.needsUpdate = true
      cards.landed = (id) => { if (id[0] === 'p') { sfx('card', 0.9); const p = cards.at(id); if (p) fx.emit({ x: p.x, y: TOP + 0.05, z: p.z, n: 5, spread: 0.8, vy: 0.5, color: '#e8e0d0', size: 0.1, life: 0.4 }) } }
      for (let i = junk.length - 1; i >= 0; i--) { const h = junk[i]; h.t += dt; h.v.y -= 9.8 * dt; h.m.position.addScaledVector(h.v, dt); h.m.rotation.x += h.w.x * dt; h.m.rotation.z += h.w.z * dt; const g = (Math.hypot(h.m.position.x, h.m.position.z) < 2.2 ? TOP : 0) + 0.04; if (h.m.position.y < g && h.v.y < 0 && h.m.position.y > g - 0.5) { if (h.v.y < -1) sfx(h.snd, 0.5); h.m.position.y = g; h.v.set(h.v.x * 0.5, abs(h.v.y) * 0.4, h.v.z * 0.5); h.w.multiplyScalar(0.5) } if (h.t > 5) { scene.remove(h.m); junk.splice(i, 1) } }

      /* ----- Máy quay ----- */
      const slow = sin(time * 0.13), see = (i: number, p: V, l: V, r: number) => { wp.copy(loc(i, p)); wl.copy(loc(i, l)); sp = r }; let sp = 1.7, fov = 40
      const near = 1 - clamp(t, 0, 5) * 0.035
      if (s.phase === 'over') see(max(0, s.win), v3(sin(time * 0.25) * 1.1, 2.2, 4), v3(0, 1.6, 0), 2)
      else if (k === 'gun') { const a = act!.who![0], b = act!.to![0]; if (multi) { const c = time * 0.05; wp.set(sin(c) * 4.6 * near, 4.4, cos(c) * 5.6 * near); wl.set(0, 1.25, 0); sp = 2.5 } else if (a === b) see(a, t < 1.9 ? v3(0.7, 1.85, 2.75) : v3(-0.6, 1.85, 3.4 * near), t < 1.9 ? v3(-0.08, 1.55, 0.35) : v3(-0.08, 1.86 - (hurt && !s.seats[a].alive ? ease(H + 0.2, H + 1, t) * 0.8 : 0), 0.05), t < 1.9 ? 3.2 : 2.6); else if (t < 1.8) see(a, v3(0.7, 1.85, 2.75), v3(-0.08, 1.45, 0.35), 3.2); else { const A = headOf(a, 1.6), B = headOf(b, 1.6), d = B.clone().sub(A), l = d.length(); d.normalize(); if (t < H + 0.1) { const sd = v3(-d.z, 0, d.x); if (sd.dot(A) > 0) sd.negate(); wp.copy(A).addScaledVector(d, l * 0.32).addScaledVector(sd, 4.7).setY(2.7); wl.copy(A).addScaledVector(d, l * 0.45).setY(1.5) } else { wp.copy(B).multiplyScalar(0.12).setY(2.3); wl.copy(B).setY(1.5 - ease(H + 0.2, H + 1, t) * (s.seats[b].alive ? 0 : 0.8)) } sp = 4 } }
      else if (k === 'call') { const A = headOf(act!.a, 1.6), B = headOf(act!.b!, 1.6), d = B.clone().sub(A).normalize(); wp.copy(A).addScaledVector(d, 1.9).add(v3(-d.z, 0, d.x).multiplyScalar(2.7)).setY(2.1); wl.copy(A).addScaledVector(d, 0.35).setY(1.75); sp = 6 }
      else if (k === 'show') { const c = seats[act!.b!].a + PI; wp.set(sin(c) * 3.1, 2.6, cos(c) * 3.1); wl.set(0, 1.62, 0); sp = 5 }
      else if (k === 'drink') { if (multi) { wp.set(0, 4.3, 5.4 * near); wl.set(0, 1.25, 0); sp = 2.5 } else see(act!.a, v3(0.85, 2, 3.3 * near), v3(-0.05, 1.78 - (hurt && !s.seats[act!.a].alive ? ease(H + 0.2, H + 1, t) * 0.8 : 0), 0.1), 3) }
      else if (k === 'fate') { if (t < H + (act!.hit?.[0] && hurt ? 0.12 : 0.8)) see(fateI, v3(1.55, 2.2, -1.3 + min(0.6, t * 0.1)), v3(0.26, 1.6, 1.0), 4); else see(fateI, v3(-1.9, 2.2, 3.1), v3(0, 1.6 - (s.seats[fateI].alive ? 0 : ease(H + 0.3, H + 1.1, t) * 0.8), 0.2), 4.5) }
      else if (k === 'roll' || k === 'deal' || k === 'ante') { const c = time * 0.12; wp.set(sin(c) * 3.8, 4.5, cos(c) * 5.2); wl.set(0, 1.1, 0); sp = 2 }
      else if (k === 'lift') { const c = sin(time * 0.1) * 0.15; wp.set(sin(c) * 2, 5.7, 3.5); wl.set(0, 0.95, 0.2); sp = 3.2 }
      else if (k === 'duel' || k === 'board') { wp.set(slow * 0.3, 4.9, 3.9); wl.set(0, 1, 0.42); sp = 3 }
      else if (k === 'open') see(act!.b!, v3(0.4, 1.95, 3.7), v3(0, 1.5, 0.8), 4)
      else if (k === 'play' || k === 'bid' || k === 'claim' || k === 'bet' || k === 'slam') see(act!.a, v3(0.9, 2.45, 4.3), v3(-0.05, 1.5, 0.3), 3)
      else if (k === 'pull') see(act!.a, v3(1.3, 2.3, 3.7), v3(0, 1.5, 0.5), 2.6)
      else if (k === 'judge') see(act!.b!, v3(-0.5, 2.2, 3.4), v3(0, 1.4, 0), 3)
      else if (big && (k === 'wheel' || s.phase === 'all' || k === 'boast')) { const u = k === 'wheel' ? ease(0.5, H, t) : 0; wp.set(slow * 0.5, 3.5 - u * 0.5, 6.6 - u * 3.4); wl.set(0, 2.2 + u * 0.55, -3.6); sp = 2.2 }
      else if (big && k === 'bare') { wp.set(slow * 0.4, 4.6, 5.8); wl.set(0, 1.3, -0.4); sp = 3 }
      else if (s.phase === 'all') { const c = time * 0.12; wp.set(sin(c) * 5.6, 4.4, cos(c) * 5.6); wl.set(0, 1.2, 0); sp = 1.6 }
      else { const o = seats[s.turn], c = o.a + PI + slow * 0.25; if (s.play === 'to') { wp.set(sin(o.a) * -1.2 + slow * 0.4, 4.9, 4.6); wl.set(sin(o.a) * 0.4, 1.05, cos(o.a) * 0.3 - 0.1) } else { wp.set(sin(c) * 5, 4.7, cos(c) * 5); wl.set(sin(o.a) * 0.7, 1.12, cos(o.a) * 0.7) } }
      if (cut && fresh) { cp.copy(wp); cl.copy(wl) } else { cp.lerp(wp, 1 - exp(-sp * raw)); cl.lerp(wl, 1 - exp(-sp * 1.25 * raw)) }
      shake = max(0, shake - raw * 0.9); cam.position.copy(cp).add(P.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, 0)); cam.lookAt(cl); cam.fov = damp(cam.fov, k === 'gun' && !multi && act!.who![0] === act!.to![0] && t > 2 && t < H ? 33 : fov, 2.2, raw); cam.aspect = stage.W / stage.H; cam.updateProjectionMatrix(); cam.updateMatrixWorld()
      seats.forEach((o, i) => { const d = Math.hypot(o.root.position.x - cam.position.x, o.root.position.z - cam.position.z); o.root.visible = d > (k === 'gun' && act!.who!.length === 1 && act!.who![0] !== act!.to![0] && !act!.to!.includes(i) ? 3 : 1.35) || i === fateI || (k === 'gun' && act!.who![0] === i && d > 0.9) })
      alley.tick(time); flash.intensity = damp(flash.intensity, 0, 10, dt); fx.update(dt)

      /* ----- Chữ trên màn ----- */
      wh = max(0, wh - raw * 3.6); white.style.opacity = String(wh * 0.8); dark.style.opacity = String(k === 'gun' && t < H ? ease(1.6, 2.6, t) * 0.9 : k === 'fate' && t < H ? 0.55 : 0)
      stampT -= raw; if (stampT <= 0 && stamp.className !== 'bl-stamp') stamp.className = 'bl-stamp'
      const N = nm(act?.a ?? s.turn), B = nm(act?.b ?? -1), info = PLAYS.find((p) => p.id === s.play)!, many = (act?.who?.length ?? 0) > 1
      const line: [string, string] = s.phase === 'over' ? [tr('{0} là trùm quán đêm nay!', nm(s.win)), tr(s.titles[s.win] ?? '')]
        : s.phase === 'all' ? (big ? [tr(s.ask === 'bet' ? 'Đặt cửa thật, soi kẻ xạo' : 'Khoe cửa mình sẽ đặt'), tr('Nói thật hay xạo tùy bạn · còn {0} người', s.wait.filter(Boolean).length)] : [tr('Chọn người để bắn'), tr('Còn {0} người chưa chọn', s.wait.filter(Boolean).length)])
        : s.phase === 'turn' ? [tr('Lượt của {0}', N), s.claim ? tr('Tin hay bắt {0}?', nm(s.claim.by)) : s.round <= 1 && !s.pile.length && !s.bid ? tr(info.tip) : s.pile.length || s.bid ? tr('Theo tiếp hay hô nói xạo?') : '']
        : k === 'gun' ? [many ? tr('Cả bàn cùng bóp cò') : act!.who![0] === act!.to![0] ? tr('{0} tự bóp cò', N) : tr('{0} nhắm {1}', N, B), hurt ? (act!.hit!.includes(true) ? tr('BÙM! Bung bông!') : tr('Cạch… hú hồn')) : many ? '' : act!.load![0] ? tr('{0} viên trong ổ 8 ngăn', act!.load![0]) : tr('{0} viên trong {1} ngăn còn lại', s.bul, s.seats[act!.who![0]].left)]
        : k === 'drink' ? [many ? tr('Mọi người khác cùng uống!') : tr('{0} nốc ly ớt', N), hurt && act!.hit!.includes(true) ? tr('Cay quá, gục luôn!') : ''] : k === 'fate' ? [tr('{0} quay Nón Số Phận', N), tr('Trúng tim thì sống')]
        : k === 'lift' ? [tr('Đếm mặt {0}: {1}', act!.v!, count), s.bid ? tr('{0} đã cược {1} nút', nm(s.bid.by), s.bid.n) : ''] : k === 'duel' ? [t > H ? tr('{0} thắng ván', act!.ok!.flatMap((x, i) => (x ? [nm(i)] : [])).join(', ')) : tr('Lật bài'), t > H ? tr('Ai thua thì bóp cò') : ''] : k === 'judge' ? [tr('{0} đủ {1} điểm, đòi xử {2}', N, 5, B), '']
        : k === 'deal' && s.round === 1 ? (onLadder(ctx.options) ? [tr(placeOf(ctx.options)), tr(TABLES[tableNo(ctx.options) - 1].note)] : [tr(info.name), tr(info.tip)]) : k === 'bet' ? [act!.how === 'fold' ? tr('{0} bỏ bài, phải bóp cò', N) : act!.how === 'coward' ? tr('{0} chuồn êm, chỉ được một lần', N) : act!.how === 'all' ? tr('{0} tất tay 8 viên!', N) : tr('{0} theo, {1} viên', N, act!.n!), ''] : k === 'nod' ? [tr('{0} chịu tin', N), tr('{0} được {1} điểm', B, act!.n!)] : k === 'bare' ? [tr('Lộ cửa thật'), tr('Bịp trót lọt được thêm điểm')] : k === 'wheel' ? [tr('Quay!'), ''] : ['ante', 'roll', 'pull', 'boast'].includes(k ?? '') && s.round === 1 ? [tr(info.name), tr(info.tip)] : ['', '']
      const mk = line.join('|'); if (mk !== lastMain) { lastMain = mk; main.children[0].textContent = line[0]; main.children[1].textContent = line[1] }
      timer.style.visibility = s.phase === 'turn' || s.phase === 'all' ? 'visible' : 'hidden'; timer.classList.toggle('low', s.time <= 5); (timer.firstElementChild as HTMLElement).style.width = min(100, (s.time / s.limit) * 100) + '%'
      const ck = [s.play, s.table, s.bid?.n, s.bid?.f, s.bid?.by, s.all, s.round, k === 'deal' && t < 1.7, getLang()].join()
      if (ck !== chipKey) { chipKey = ck; const tx = (a: string, b: string) => `<span><small>${a}</small><b>${b}</b></span>`; chip.innerHTML = isCards(s.play) ? (k === 'deal' && t < 1.7 ? tx(tr(info.name), '…') : icon(max(0, s.table)) + tx(tr('Món của bàn'), tr(DISH[max(0, s.table)]) + (s.table === BIA ? '' : isCards(s.play) && s.play !== 'loan' && s.play !== 'loandai' ? ' + ' + tr(DISH[BIA]) : ''))) : dicey ? (s.bid ? die(s.bid.f) + tx(tr('Cược hiện tại'), tr('{0} nút mặt {1}', s.bid.n, s.bid.f)) : tx(tr(info.name), tr('Chưa ai cược'))) : s.play === 'to' ? tx(tr(info.name), s.all ? tr('TẤT TAY!') : tr('Ván {0}', s.round)) : big ? tx(tr(info.name), tr('Vòng {0}/{1}', min(ROUNDS, s.round), ROUNDS)) : tx(tr(info.name), tr('Đủ 5 điểm thì được xử')) }
      const lastPile = s.pile.at(-1), quiet = k === 'show' || k === 'gun' || k === 'deal' || k === 'roll' || k === 'fate' || k === 'lift' || k === 'drink'
      seats.forEach((o, i) => {
        const st = s.seats[i], pip = (a: number, m: number, c = '') => Array.from({ length: m }, (_, j) => `<i class="${c} ${j < a ? '' : 'no'}"></i>`).join('')
        const body = [isCards(s.play) && st.alive && s.phase !== 'over' ? `<span>${tr('{0} lá', st.n)} · ${pip(st.left, s.size)}</span>` : '', dicey ? `<span>${pip(st.cups, s.cups, 'cup')}</span>` : '', s.play === 'to' && st.alive ? `<span>${st.fold ? tr('đã bỏ') : pip(st.bet, 8, 'red')}</span>` : '', slotty || big ? `<span>${tr('{0} điểm', st.pts)}${k === 'bare' && t > 1.4 && act!.cards![i] ? ` (${act!.cards![i] > 0 ? '+' : ''}${act!.cards![i]})` : ''}</span>` : '', s.phase === 'over' && i !== s.win ? `<span>${tr(s.titles[i] ?? '')}</span>` : ''].join('')
        const kk = [body, s.phase === 'turn' && s.turn === i, st.alive].join('|'); if (kk !== o.key) { o.key = kk; o.el.className = `bl-seat ${s.phase === 'turn' && s.turn === i ? 'on' : ''} ${st.alive ? '' : 'off'}`; o.el.innerHTML = '<b></b>' + body; o.el.firstElementChild!.textContent = nm(i) }
        P.copy(o.root.position).setY(2.66 - o.fall * 1.6).project(cam); const vis = P.z < 1 && abs(P.x) < 1.05 && P.y > -1.1 && o.root.visible, x = ((P.x + 1) / 2) * stage.W, y0 = ((1 - P.y) / 2) * stage.H, y = clamp(y0, max(stage.H * (o.sayKey ? 0.3 : 0.235), clamp(min(stage.W / 66, stage.H / 37), 8, 34) * 10), stage.H * 0.97), hide = k === 'show' || (k === 'gun' && !many && i !== act!.to![0]); o.el.style.opacity = vis && !hide ? '' : '0'; o.el.style.left = x + 'px'; o.el.style.top = y + 'px'
        // Bong bóng: câu khịa đè lên, còn lại là lời tuyên bố gần nhất
        let html = '', cls = ''
        if (o.talkT > 0 && !(act && act.a === i && k === 'call')) html = tr(o.talk)
        else if (k === 'call' && act!.a === i && t > 0.4) { html = tr(act!.how === 'pot' ? 'Mở nồi lẩu!' : act!.how === 'exact' ? 'Đúng y!' : 'Xạo!'); cls = 'cry' }
        else if (!quiet && k !== 'call') {
          if (k === 'play' && act!.a === i && t > 0.3) { html = `${act!.n} ${tr(DISH[act!.v!])}!`; cls = 'claim' } else if (s.phase === 'turn' && lastPile?.by === i) { html = `${lastPile.n} ${tr(DISH[s.table])}`; cls = 'claim' }
          else if (s.bid?.by === i && (s.phase === 'turn' || (k === 'bid' && t > 0.25))) { html = `${s.bid.n} × ${die(s.bid.f)}`; cls = 'claim' }
          else if (k === 'claim' && act!.a === i && t > 0.25 && !act!.n) { html = tr('Qua') } else if (s.claim?.by === i && (s.phase === 'turn' || (k === 'claim' && t > 0.25))) { html = s.claim.n > 3 ? tr('ĐỘC ĐẮC!') : tr('{0} tim!', s.claim.n); cls = 'claim' }
          else if (k === 'nod' && act!.a === i) html = tr('Ừ, tin') ; else if (k === 'bet' && act!.a === i && t > 0.4) html = tr(act!.how === 'all' ? 'Tất tay!' : act!.how === 'stay' ? 'Theo!' : act!.how === 'coward' ? 'Tui chuồn' : 'Bỏ')
          else if (big && st.alive && k !== 'wheel' && s.phase !== 'over') { if (k === 'bare' && s.bets && t > 0.4) { const real = s.bets[i], lie = real !== st.boast; html = `${icon(real)}${lie ? tr('Xạo!') : tr('Thật')}`; cls = lie ? 'claim' : '' } else if (s.ask === 'say') html = s.wait[i] ? '…' : tr('Khoe rồi'); else if (st.boast >= 0) html = icon(st.boast) + (s.phase === 'all' && s.wait[i] ? '…' : '') }
        }
        const sk = vis ? html + cls : ''; if (sk !== o.sayKey) { o.sayKey = sk; o.say.style.display = 'none'; if (sk) { o.say.className = 'bl-say ' + cls; o.say.innerHTML = html; void o.say.offsetWidth; o.say.style.display = '' } }
        if (sk) { o.say.style.left = clamp(x, stage.W * 0.08, stage.W * 0.92) + 'px'; o.say.style.top = (y - o.el.offsetHeight - stage.H * 0.014) + 'px' }
      })
      stage.render([cam], [{ x: 0, y: 0, w: stage.W, h: stage.H }], raw)
    },
    resize() { stage.resize(); layout() },
    seatAt(i) { const o = seats[i]; if (!o) return null; P.copy(o.root.position).setY(1.9).project(cam); return P.z < 1 ? [((P.x + 1) / 2) * stage.W, ((1 - P.y) / 2) * stage.H] : null },
    dispose() { playMusic(null); seats.forEach((o) => o.mon.dispose()); stage.dispose(); forget(); void CELLS },
  }
}
