import { clamp, EventReader, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { Builder, Hero, mesh, paint, Particles, POSES, Stage } from '@arcade/kit3d'
import * as THREE from 'three'
import './hud.css'
import { iconSvg } from './icons'
import { EVENTS, ROLES, SAYS, type Role } from './rules'
import type { Seat, WolfState } from './sim'
import type { Claim } from './brain'
import { village } from './village'

const { sin, cos, PI, min, max } = Math
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
export const sayText = (c: Claim, name: (i: number) => string) => tr(SAYS[c.k].text, c.t !== undefined ? name(c.t) : c.r ? tr(ROLES[c.r].name) : '')

interface Person { root: THREE.Group; hero: Hero; stool: THREE.Mesh; grave: THREE.Mesh; a: number; home: THREE.Vector3; tag: HTMLElement; say: HTMLElement; key: string; talk: number; dead: number; hat: THREE.Object3D }

export function createView(el: HTMLElement, ctx: ViewCtx): GameView<WolfState> {
  const stage = new Stage(el, { maxDpr: 1.5 }), { scene } = stage
  stage.fit = 1.7
  const cam = new THREE.PerspectiveCamera(36, 1, 0.1, 200), look = new THREE.Vector3(), at = new THREE.Vector3()
  const fx = new Particles(500); scene.add(fx.points)
  const M = paint()
  const hud = document.createElement('div'); hud.className = 'wv'
  hud.innerHTML = '<div class="wv-shade"></div><div class="wv-top"><div class="wv-day"></div><div class="wv-line"></div><div class="wv-sub"></div><div class="wv-time"><i></i></div></div><div class="wv-seats"></div><div class="wv-deck"></div><div class="wv-log"></div><div class="wv-card"></div>'
  stage.hud.append(hud)
  const q = (s: string) => hud.querySelector<HTMLElement>(s)!
  const [shade, day, line, sub, timer, seatsEl, deckEl, logEl, card] = ['.wv-shade', '.wv-day', '.wv-line', '.wv-sub', '.wv-time', '.wv-seats', '.wv-deck', '.wv-log', '.wv-card'].map(q)
  const layout = () => hud.style.setProperty('--u', String(clamp(min(stage.W / 66, stage.H / 37), 9, 34))); layout()
  let land: ReturnType<typeof village> | null = null, people: Person[] = [], R = 3, time = 0, song = '', lastSay = 0, html = new Map<HTMLElement, string>()
  const events = new EventReader()
  const set = (e: HTMLElement, v: string) => { if (html.get(e) !== v) { html.set(e, v); e.innerHTML = v } }
  const nameOf = (p: Seat) => (p.npc ? tr(p.name) : p.name)

  /** Ghế xếp hình móng ngựa mở về phía người xem, ai cũng quay vào đống lửa. */
  const build = (s: WolfState) => {
    const n = s.seats.length
    R = 2.5 + n * 0.13
    land = village(stage, R)
    const open = n <= 8 ? 2.35 : 2.6
    people = s.seats.map((p, i) => {
      // Làng đông thì ngồi so le hai vòng cho bảng tên khỏi đè nhau
      const a = -open + (i / (n - 1)) * open * 2, out = n > 11 && i % 2 ? 1.17 : 1, home = new THREE.Vector3(sin(a) * R * 1.3 * out, 0, -cos(a) * R * 0.92 * out)
      const root = new THREE.Group(); root.position.copy(home); root.rotation.y = Math.atan2(-home.x, -home.z); scene.add(root)
      const hero = new Hero(p.slot, p.color); hero.root.position.y = 0.34; hero.root.scale.setScalar(n > 12 ? 0.82 : n > 9 ? 0.92 : 1.02); root.add(hero.root)
      const stool = mesh(new Builder().cyl(0.34, 0.3, 0.12, '#8a5a34', [0, 0.34, -0.05]).cyl(0.07, 0.1, 0.32, '#6a4226', [0, 0.16, -0.05]).cyl(0.4, 0.4, 0.03, p.color, [0, 0.015, 0], undefined, 24).build(), M); root.add(stool)
      // Bia gỗ và bát nhang cho người đã khuất
      const grave = mesh(new Builder().bevel(0.46, 0.7, 0.12, 0.04, '#9a948a', [0, 0.36, 0.55]).box(0.3, 0.06, 0.03, '#4a4640', [0, 0.52, 0.63]).box(0.2, 0.05, 0.03, '#4a4640', [0, 0.38, 0.63]).cyl(0.12, 0.09, 0.12, '#b8603a', [0, 0.06, 0.85]).cyl(0.008, 0.008, 0.3, '#c8362a', [-0.03, 0.24, 0.85]).cyl(0.008, 0.008, 0.3, '#c8362a', [0.04, 0.23, 0.85]).build(), M); grave.visible = false; root.add(grave)
      // Triện đỏ trên đầu Lý Trưởng ra mặt
      const hat = mesh(new Builder().cyl(0.2, 0.24, 0.16, '#1b1530', [0, 1.78, 0]).cyl(0.34, 0.34, 0.03, '#1b1530', [0, 1.7, 0]).ball(0.07, '#e8b84a', [0, 1.9, 0]).build(), M, false); hat.visible = false; hero.attach(2, hat)
      const tag = document.createElement('div'); tag.className = 'wv-seat'; tag.style.setProperty('--c', p.color); const say = document.createElement('div'); say.className = 'wv-say'; say.hidden = true; seatsEl.append(tag, say)
      return { root, hero, stool, grave, a, home, tag, say, key: '', talk: 0, dead: p.alive ? -1 : 9, hat }
    })
    // Người vào xem giữa chừng không phải nghe lại lời cũ
    lastSay = s.claims.at(-1)?.i ?? 0
  }
  const project = (v: THREE.Vector3, e: HTMLElement) => { at.copy(v).project(cam); e.style.left = clamp((at.x * 0.5 + 0.5) * stage.W, e.offsetWidth / 2 + 4, stage.W - e.offsetWidth / 2 - 4) + 'px'; e.style.top = clamp((-at.y * 0.5 + 0.5) * stage.H, e.offsetHeight + 4, stage.H - 4) + 'px' }

  const chip = (r: Role, n: number) => `<span class="${ROLES[r].camp}">${iconSvg(ROLES[r].icon)}<b>${esc(tr(ROLES[r].name))}</b>${n > 1 ? `<i>×${n}</i>` : ''}</span>`

  return {
    render(s, dt) {
      time += dt
      if (!land) build(s)
      const night = s.phase === 'dusk' || s.phase === 'n1' || s.phase === 'n2'
      const trial = s.phase === 'defend' || s.phase === 'verdict'
      land!.update(night ? (s.phase === 'dusk' && s.t < 1.5 ? 1 : 2) : s.phase === 'intro' || trial || s.phase === 'words' || s.phase === 'recap' || s.phase === 'over' || s.phase === 'dawn' && s.t < 2 ? 1 : 0, time, dt)
      const want = night ? 'night' : trial || s.phase === 'name' ? 'tense' : s.phase === 'recap' || s.phase === 'over' ? 'happy' : 'garden'
      if (want !== song) playMusic((song = want))
      events.read(s.ev, (e) => {
        if (e.k === 'night') sfx('bell'); else if (e.k === 'death') sfx('groan'); else if (e.k === 'calm') sfx('ok'); else if (e.k === 'say') sfx('pickup', 0.6); else if (e.k === 'trial') sfx('gasp'); else if (e.k === 'hang') { sfx('ooh'); sfx('drop') } else if (e.k === 'spare') sfx('clap'); else if (e.k === 'shot') sfx('bow'); else if (e.k === 'mayor') sfx('bell'); else if (e.k === 'win') sfx('win'); else if (e.k === 'more') sfx('beep')
      })
      // Lửa
      if (Math.random() < dt * 34) fx.emit({ x: (Math.random() - 0.5) * 0.4, y: 0.2, z: (Math.random() - 0.5) * 0.4, vy: 0.9, spread: 0.12, color: Math.random() < 0.5 ? '#ff7a20' : '#ffc23a', size: 0.34, grow: -0.2, life: 0.65, glow: 1 })
      if (Math.random() < dt * 5) fx.emit({ x: 0, y: 0.9, z: 0, vy: 1, spread: 0.3, color: '#ffd27a', size: 0.05, life: 1.6, glow: 1 })
      fx.update(dt)

      // Ống kính: xa gần theo số ghế, ban đêm hạ thấp chậm rãi
      const k = 1 - Math.exp(-2 * dt)
      cam.position.x += (sin(time * 0.11) * (night ? 0.9 : 0.35) - cam.position.x) * k
      cam.position.y += ((night ? 4.6 : 5.6) + R * 0.5 - cam.position.y) * k
      cam.position.z += (6.4 + R * 1.65 - cam.position.z) * k
      look.set(0, 0.95, -0.55)
      cam.lookAt(look); cam.updateMatrixWorld()

      // Lời mới thành bong bóng trên đầu người nói
      for (const c of s.claims) if (c.i > lastSay) {
        lastSay = c.i; const o = people[c.by]; if (!o) continue
        o.say.innerHTML = esc(sayText(c, (i) => nameOf(s.seats[i]))); o.say.hidden = false; o.say.className = 'wv-say' + (c.k === 'soi' ? ' cry' : c.k === 'role' || c.k === 'sach' ? ' claim' : ''); o.talk = 4.5
        // Làng đông: chỉ giữ vài bong bóng mới nhất cho khỏi rối (câu cũ còn ở bảng dưới)
        people.filter((q) => !q.say.hidden).sort((a, b) => b.talk - a.talk).slice(4).forEach((q) => { q.say.hidden = true; q.talk = 0 })
      }
      const n = s.seats.length, votes: number[][] = s.seats.map(() => [])
      if (s.phase === 'name' || s.phase === 'defend') s.picks.forEach((t, i) => { if (t >= 0 && s.phase === 'name') votes[t].push(i) })
      s.seats.forEach((p, i) => {
        const o = people[i]
        o.talk -= dt; if (o.talk <= 0 || night) o.say.hidden = true
        const accused = s.accused === i && (trial || s.phase === 'sentence'), fallen = s.fallen.includes(i) && (s.phase === 'words' || s.phase === 'dawn')
        if (!p.alive) { if (o.dead < 0) o.dead = 0; o.dead += dt } else o.dead = -1
        // Người bị xử bước ra giữa sân
        const goal = accused && p.alive ? at.set(0, 0, R * 0.42) : o.home
        o.root.position.lerp(goal, 1 - Math.exp(-5 * dt))
        o.root.rotation.y = accused && p.alive ? 0 : Math.atan2(-o.home.x, -o.home.z)
        o.stool.visible = !accused
        o.grave.visible = !p.alive && o.dead > 2.2 && !fallen
        o.hero.root.visible = p.alive || o.dead < 2.2 || fallen
        const t = time + i * 1.7
        if (!p.alive) o.hero.pose('limp', t, dt, 0, 6)
        // Đêm: ai cũng cúi đầu nhắm mắt như nhau
        else if (night) { const base = POSES.sit(t); o.hero.set({ ...base, h: [0.55 + sin(t * 0.9) * 0.03, 0, 0], b: [0.18, 0, 0, -0.34] }, dt, 6) }
        else if (s.win && s.win.who.includes(i)) o.hero.pose('cheer', t, dt)
        else if (accused && s.phase === 'sentence' && s.spared) o.hero.pose('cheer', t, dt)
        else if (accused) o.hero.pose(o.talk > 0 ? 'idle' : 'sad', t, dt)
        else if (o.talk > 3) o.hero.set({ ...POSES.sit(t), r: [-2.1 - sin(t * 9) * 0.3, 0.3, -0.5] }, dt)
        else o.hero.pose('sit', t, dt)
        // Người đã mất nằm ngửa bên ghế
        const lie = p.alive ? 0 : min(1, o.dead * 1.6)
        o.hero.root.rotation.x = -1.45 * lie; o.hero.root.position.set(0, p.alive ? (accused ? 0.0 : 0.3) : 0.3 - lie * 0.1, lie * 0.5)
        o.hat.visible = p.mayor

        const dots = votes[i].map((v) => `<s style="background:${s.seats[v].color}"></s>`).join('')
        const vote = s.phase === 'verdict' || (s.phase === 'sentence' && s.accused >= 0) ? (s.open && s.picks[i] >= 0 ? `<em class="${s.picks[i] ? 'up' : 'down'}">${esc(tr(s.picks[i] ? 'Treo' : 'Tha'))}</em>` : s.phase === 'verdict' && s.done[i] ? '<em>✓</em>' : '') : s.phase === 'name' && !s.open && s.done[i] ? '<em>✓</em>' : ''
        const role = p.role ? `<span class="${ROLES[p.role].camp}">${iconSvg(ROLES[p.role].icon)}${esc(tr(ROLES[p.role].name))}</span>` : ''
        set(o.tag, `${vote}${dots ? `<div class="wv-dots">${dots}${votes[i].length > 1 ? `<u>${votes[i].length}</u>` : ''}</div>` : ''}${role}<b>${esc(nameOf(p))}</b>`)
        o.tag.classList.toggle('off', !p.alive); o.tag.classList.toggle('hot', accused); o.tag.classList.toggle('bot', p.bot)
      })
      seatsEl.classList.toggle('many', n > 9)
      for (const [i, o] of people.entries()) { const p = s.seats[i]; o.root.updateWorldMatrix(true, false); at.set(0, p.alive ? 1.95 : 1.1, 0); const v = o.root.localToWorld(at.clone()); project(v, o.tag); if (!o.say.hidden) { project(v, o.say); o.say.style.top = parseFloat(o.say.style.top) - o.tag.offsetHeight - 6 + 'px' } }

      set(day, esc(s.day ? tr(night ? 'Đêm {0}' : 'Ngày {0}', s.day) : tr('Chia bài')) + (s.matches > 1 ? ` · ${esc(tr('Trận {0}/{1}', s.match, s.matches))}` : ''))
      set(line, esc(tr(s.line))); set(sub, esc(tr(s.sub)) + (s.phase === 'talk' && s.more + s.skip > 0 ? ` <small>${s.skip ? esc(tr('Xin bầu ngay {0}/{1}', s.skip, s.need)) : ''} ${s.more ? esc(tr('Xin thêm giờ {0}/{1}', s.more, s.need)) : ''}</small>` : ''))
      const timed = !['over', 'recap', 'sentence', 'dawn', 'dusk'].includes(s.phase)
      timer.style.display = timed ? '' : 'none'
      if (timed) { (timer.firstChild as HTMLElement).style.width = clamp((s.time / (s.dur || 1)) * 100, 0, 100) + '%'; timer.classList.toggle('low', s.time < 8) }
      const ending = s.phase === 'recap' || s.phase === 'over'; shade.style.opacity = ending ? '1' : '0'; seatsEl.style.visibility = ending ? 'hidden' : ''

      // Bộ vai trong làng: ai cũng được biết có những gì, không biết của ai
      const count = new Map<Role, number>(); for (const r of s.deck) count.set(r, (count.get(r) ?? 0) + 1)
      set(deckEl, s.phase === 'intro' ? `<h3>${esc(tr('Làng {0} người, trong đó có:', s.seats.length))}</h3><div>${[...count].sort((a, b) => ROLES[a[0]].camp.localeCompare(ROLES[b[0]].camp)).map(([r, k]) => chip(r, k)).join('')}</div>` : '')
      const speaking = s.phase === 'talk' || trial || s.phase === 'name' || s.phase === 'words'
      set(logEl, speaking ? s.claims.filter((c) => c.d === s.day).slice(-(stage.W / stage.H < 1.4 ? 6 : 4)).map((c) => `<p><i style="background:${s.seats[c.by].color}"></i><b>${esc(nameOf(s.seats[c.by]))}</b> ${esc(sayText(c, (i) => nameOf(s.seats[i])))}</p>`).join('') : '')

      // Kể lại từng đêm khi hết ván
      let body = ''
      if ((s.phase === 'recap' || s.phase === 'over') && s.recap) {
        const shown = s.phase === 'over' ? s.recap.length : max(0, Math.floor((s.t - 2.5) / 1.2) + 1)
        const list = s.recap.slice(0, shown).slice(-9)
        const team = s.win!.team
        body = `<h2 class="${team}">${esc(tr(s.line))}</h2><div class="wv-who">${s.seats.map((p, i) => `<span class="${s.win!.who.includes(i) ? 'win' : ''}" style="--c:${p.color}">${iconSvg(ROLES[p.role!].icon)}<b>${esc(nameOf(p))}</b><small>${p.was ? esc(tr(ROLES[p.was].name)) + ' → ' : ''}${esc(tr(ROLES[p.role!].name))}</small></span>`).join('')}</div>`
          + `<ol>${list.map((r) => `<li class="${r.night ? 'night' : ''}"><i>${esc(tr(r.night ? 'Đêm {0}' : 'Ngày {0}', r.d))}</i>${esc(tr(r.text))}</li>`).join('')}</ol>`
          + (shown >= s.recap.length && s.titles.length ? `<div class="wv-titles">${s.titles.slice(0, 8).map((t) => `<span style="--c:${s.seats[t.i].color}"><b>${esc(nameOf(s.seats[t.i]))}</b> ${esc(tr(t.text))}</span>`).join('')}</div>` : '')
          + (s.phase === 'recap' && s.watchers ? `<small>${esc(tr('Bấm "Xem điểm" trên điện thoại để qua'))}${s.skip ? ` ${s.skip}/${Math.floor(s.watchers / 2) + 1}` : ''}</small>` : '')
      } else if (s.phase === 'dawn' && s.event && s.t > 1) body = `<h3>${esc(tr(EVENTS[s.event].name))}</h3>`
      set(card, body); card.className = 'wv-card' + (body ? (s.phase === 'dawn' ? ' small' : ' full') : '')
      const spot = accusedLight(); spot.visible = trial; if (trial) spot.position.set(0, 3.4, R * 0.42 + 0.6)
      stage.render([cam], [{ x: 0, y: 0, w: stage.W, h: stage.H }], dt)
    },
    resize() { stage.resize(); layout() },
    dispose() { playMusic(null); stage.dispose() },
  }
  // Đèn rọi người đang bị xử, chỉ tạo một lần
  function accusedLight() { let l = scene.getObjectByName('spot') as THREE.PointLight | undefined; if (!l) { l = new THREE.PointLight('#fff0c0', 18, 7, 1.5); l.name = 'spot'; scene.add(l) } return l }
}
