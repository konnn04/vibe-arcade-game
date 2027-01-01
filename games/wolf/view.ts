import { say } from '@arcade/sdk/speech'
import { clamp, EventReader, msg, tr, type GameView, type Text, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { Notice } from '@arcade/sdk/notice'
import { Builder, Hero, mesh, paint, Particles, POSES, Stage } from '@arcade/kit3d'
import * as THREE from 'three'
import './hud.css'
import { backArt, graveArt, roleArt, teamArt } from './art'
import { ICONS, iconSvg, type Ic } from './icons'
import { petHtml } from './pet'
import { EVENTS, ROLES, SAYS, type Role } from './rules'
import { fallAt, type Phase, type Seat, type WolfState } from './sim'
import type { Claim } from './brain'
import { village } from './village'

const { sin, cos, min, max, floor } = Math
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
export const sayText = (c: Claim, name: (i: number) => string) => tr(SAYS[c.k].text, c.t !== undefined ? name(c.t) : c.r ? tr(ROLES[c.r].name) : '')

interface Person { root: THREE.Group; hero: Hero; stool: THREE.Mesh; grave: THREE.Mesh; post: THREE.Mesh; lit: THREE.Mesh; rope: THREE.Mesh; home: THREE.Vector3; tag: HTMLElement; say: HTMLElement; talk: number; /** Đã ngã bao lâu; -1 là còn sống trên hình. */ dead: number; hung: boolean; hat: THREE.Object3D }

/** Sáu chặng của một ngày, luôn hiện ở đầu màn hình. */
const TRACK: [Ic, string][] = [['moon', 'Đêm'], ['sun', 'Sáng'], ['talk', 'Bàn cãi'], ['point', 'Đề cử'], ['gavel', 'Biện hộ'], ['scale', 'Bỏ phiếu']]
const STEP: Partial<Record<Phase, number>> = { dusk: 0, n1: 0, n2: 0, dawn: 1, talk: 2, name: 3, defend: 4, verdict: 5, sentence: 5 }
/** Lời nhắc theo pha, cho người chơi lần đầu. */
const TIP: Partial<Record<Phase, string>> = {
  intro: 'Lật lá bài trên điện thoại. Lấy tay che lại, đừng cho ai thấy.',
  n1: 'Cả làng nhắm mắt. Điện thoại rung ba nhịp là tới lượt bạn.',
  n2: 'Điện thoại rung thêm lần nữa thì mở ra xem.',
  words: 'Người vừa chết được nói một câu cuối.',
  talk: 'Nói chuyện với nhau! Trên điện thoại, chạm vào một người để nói hay ghi chú về họ.',
  name: 'Trên điện thoại, chọn người bạn muốn đưa ra xử. Ai nhiều phiếu nhất phải ra giữa sân.',
  defend: 'Nghe người bị xử nói. Lát nữa cả làng bỏ phiếu treo hay tha.',
  verdict: 'Trên điện thoại, chọn TREO hay THA. Phiếu treo phải nhiều hơn phiếu tha mới bị treo.',
}
const SLIDES: { t: string; s: string; art: (() => string)[] }[] = [
  { t: 'Trong làng có sói giả làm người', s: 'Mỗi người nhận một vai bí mật trên điện thoại. Đừng cho ai xem!', art: [() => roleArt('dan'), () => roleArt('soi')] },
  { t: 'Đêm: chọn người trên điện thoại', s: 'Sói chọn người để cắn. Thầy Bói soi xem ai là sói. Điện thoại rung ba nhịp là tới lượt bạn.', art: [() => backArt(), () => roleArt('tientri')] },
  { t: 'Sáng: xem ai gặp nạn', s: 'Người chết nói lời cuối, rồi thành hồn ma ngồi xem và đoán chơi.', art: [() => graveArt()] },
  { t: 'Ngày: bàn cãi rồi bỏ phiếu', s: 'Ai cũng được nói thật hoặc nói dối. Người bị nghi nhất phải ra xử: làng chọn treo hay tha.', art: [() => roleArt('lytruong'), () => roleArt('khung')] },
  { t: 'Ai thắng?', s: 'Dân làng thắng khi treo hết sói. Sói thắng khi đông bằng số người còn lại.', art: [() => roleArt('baove'), () => roleArt('soichua')] },
]

export function createView(el: HTMLElement, ctx: ViewCtx): GameView<WolfState> {
  const stage = new Stage(el, { maxDpr: 1.5 }), { scene } = stage
  stage.fit = 1.7
  const cam = new THREE.PerspectiveCamera(36, 1, 0.1, 200), look = new THREE.Vector3(0, 0.95, -0.55), at = new THREE.Vector3(), camT = new THREE.Vector3(), lookT = new THREE.Vector3()
  const fx = new Particles(700); scene.add(fx.points)
  const M = paint(), lampM = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  const hud = document.createElement('div'); hud.className = 'wv'
  hud.innerHTML = ['shade', 'seats', 'track', 'tip', 'deck', 'log', 'night', 'tally', 'flip', 'claw', 'guide', 'card', 'fly'].map((c) => `<div class="wv-${c}"></div>`).join('')
  stage.hud.append(hud)
  const q = (c: string) => hud.querySelector<HTMLElement>('.wv-' + c)!
  const [shade, seatsEl, track, tip, deckEl, logEl, nightEl, tally, flip, claw, guide, card, flyEl] = ['shade', 'seats', 'track', 'tip', 'deck', 'log', 'night', 'tally', 'flip', 'claw', 'guide', 'card', 'fly'].map(q)
  const nt = new Notice(stage.hud)
  const layout = () => hud.style.setProperty('--u', String(clamp(min(stage.W / 66, stage.H / 37), 9, 34))); layout()
  const scratch = '<svg viewBox="0 0 400 300" preserveAspectRatio="none"><path d="M110 -10C96 90 70 190 20 300l18 6C96 196 124 96 128-6z"/><path d="M220 -10C204 96 176 200 120 306l22 4C204 204 236 100 242-6z"/><path d="M332 -10C316 90 290 190 236 300l20 6C314 196 346 96 352-6z"/></svg>'
  track.innerHTML = TRACK.map(([k, t]) => `<span>${iconSvg(k)}<b>${esc(tr(t))}</b></span>`).join('')
  // Tiến độ gom vào một bảng nhỏ ở góc dưới, để giữa màn trống cho dân làng
  const panel = document.createElement('div'); panel.className = 'wv-panel'; panel.innerHTML = '<div class="wv-head"></div><div class="wv-time"><i></i></div>'; hud.append(panel); panel.append(track, tip)
  const head = panel.querySelector('.wv-head') as HTMLElement, fill = panel.querySelector('.wv-time i') as HTMLElement

  let land: ReturnType<typeof village> | null = null, people: Person[] = [], R = 3, time = 0, song = '', lastSay = 0, step = -1, seq = -1, booted = false
  let focus = -1, focusT = 0, picks: number[] = [], ready = 0, tick = 0, done = new Set<string>(), shotLate = 0, counts = [0, 0], queue: { i: number; v: number; w: number }[] = [], slide = -1, flipT = 0
  const html = new Map<HTMLElement, string>(), events = new EventReader()
  const set = (e: HTMLElement, v: string) => { if (html.get(e) !== v) { html.set(e, v); e.innerHTML = v } }
  const nameOf = (p: Seat) => (p.npc ? tr(p.name) : p.name)
  const once = (k: string, f: () => void) => { if (!done.has(k)) { done.add(k); f() } }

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
      // Đèn lồng của mỗi người: chết thì đèn tắt
      const post = mesh(new Builder().cyl(0.025, 0.035, 1.05, '#5a3a28', [0.62, 0.52, 0.1]).box(0.2, 0.03, 0.03, '#5a3a28', [0.55, 1.04, 0.1]).ball(0.11, '#4a3a3a', [0.47, 0.88, 0.1], [1, 1.2, 1], 10).build(), M); root.add(post)
      const lit = new THREE.Mesh(new Builder().ball(0.125, '#ff9a3a', [0.47, 0.88, 0.1], [1, 1.2, 1], 10).cyl(0.06, 0.06, 0.04, '#ffe08a', [0.47, 1.02, 0.1]).build(), lampM); root.add(lit)
      // Bia gỗ và bát nhang cho người đã khuất
      const grave = mesh(new Builder().bevel(0.62, 0.9, 0.14, 0.05, '#a8a298', [0, 0.46, 0.1]).box(0.4, 0.07, 0.03, '#4a4640', [0, 0.68, 0.19]).box(0.26, 0.06, 0.03, '#4a4640', [0, 0.5, 0.19]).box(0.9, 0.1, 0.5, '#6a5a44', [0, 0.05, 0.15]).cyl(0.12, 0.09, 0.12, '#b8603a', [0, 0.16, 0.42]).cyl(0.008, 0.008, 0.3, '#c8362a', [-0.03, 0.34, 0.42]).cyl(0.008, 0.008, 0.3, '#c8362a', [0.04, 0.33, 0.42]).build(), M); grave.visible = false; root.add(grave)
      // Dây quấn quanh bụng, lát nữa giật người vút lên trời
      const rope = mesh(new Builder().cyl(0.035, 0.035, 14, '#c8a060', [0, 7.6, -0.4]).torus(0.4, 0.04, '#c8a060', [0, 0.62, 0], [Math.PI / 2, 0, 0]).torus(0.4, 0.04, '#b08a4c', [0, 0.7, 0], [Math.PI / 2 + 0.1, 0, 0]).ball(0.08, '#b08a4c', [0, 0.66, -0.4]).build(), M); rope.visible = false; root.add(rope)
      // Triện đỏ trên đầu Lý Trưởng ra mặt
      const hat = mesh(new Builder().cyl(0.2, 0.24, 0.16, '#1b1530', [0, 1.78, 0]).cyl(0.34, 0.34, 0.03, '#1b1530', [0, 1.7, 0]).ball(0.07, '#e8b84a', [0, 1.9, 0]).build(), M, false); hat.visible = false; hero.attach(2, hat)
      const tag = document.createElement('div'); tag.className = 'wv-seat'; tag.style.setProperty('--c', p.color); const say = document.createElement('div'); say.className = 'wv-say'; say.hidden = true; seatsEl.append(tag, say)
      return { root, hero, stool, grave, post, lit, rope, home, tag, say, talk: 0, dead: p.alive ? -1 : 9, hung: false, hat }
    })
    // Người vào xem giữa chừng không phải nghe lại lời cũ
    lastSay = s.claims.at(-1)?.i ?? 0
  }
  const project = (v: THREE.Vector3, e: HTMLElement) => {
    at.copy(v).project(cam); const w = e.offsetWidth / 2 + 4, x = (at.x * 0.5 + 0.5) * stage.W
    e.style.left = clamp(x, w, stage.W - w) + 'px'; e.style.top = clamp((-at.y * 0.5 + 0.5) * stage.H, e.offsetHeight + 4, stage.H - 4) + 'px'
    e.style.visibility = Math.abs(at.x) > 1.04 || at.y < -1.1 || parseFloat(e.style.top) < 8.2 * clamp(min(stage.W / 66, stage.H / 37), 9, 34) ? 'hidden' : ''
  }
  /** Một lá phiếu bay từ chỗ người bỏ phiếu tới đích. */
  const fly = (from: { x: number; y: number }, to: HTMLElement, inner: string, color: string) => {
    const e = document.createElement('div'); e.className = 'wv-vote'; e.innerHTML = inner; e.style.setProperty('--c', color); flyEl.append(e)
    const b = hud.getBoundingClientRect(), r = to.getBoundingClientRect(), z = b.width / stage.W || 1, x = (r.left - b.left + r.width / 2) / z, y = (r.top - b.top + r.height / 2) / z, mx = (from.x + x) / 2, my = min(from.y, y) - stage.H * 0.08
    e.animate([{ transform: `translate(${from.x}px,${from.y}px) scale(.4)`, opacity: 0 }, { transform: `translate(${from.x}px,${from.y}px) scale(1.2)`, opacity: 1, offset: 0.2 }, { transform: `translate(${mx}px,${my}px) scale(1.2) rotate(8deg)`, opacity: 1, offset: 0.6 }, { transform: `translate(${x}px,${y}px) scale(.7)`, opacity: 0.9 }], { duration: 620, easing: 'ease-in-out' }).onfinish = () => e.remove()
  }
  const tagAt = (i: number) => { const e = people[i]?.tag; return { x: parseFloat(e?.style.left || '0') || stage.W / 2, y: (parseFloat(e?.style.top || '0') || stage.H / 2) - 14 } }

  const mini = (r: Role) => `<span class="${ROLES[r].camp}">${roleArt(r)}${esc(tr(ROLES[r].name))}</span>`
  const mmss = (t: number) => `${floor(Math.ceil(t) / 60)}:${String(Math.ceil(t) % 60).padStart(2, '0')}`

  /** Người thứ i ngã xuống: vệt móng, đèn tắt, rồi lật vai. */
  const fall = (s: WolfState, i: number, hung: boolean) => {
    const o = people[i], p = s.seats[i], v = o.home; o.dead = 0; o.hung = hung; focus = i; focusT = flipT = 5.7
    const cause = s.phase === 'dawn' ? s.causes[s.fallen.indexOf(i)] : undefined
    if (cause) {
      const label = { wolf: 'Sói tấn công', poison: 'Thuốc độc của Bà Lang', knife: 'Kẻ Sát Nhân ra tay', ghost: 'Bị hồn ma kéo theo', heart: 'Đau lòng vì mất người yêu' }[cause]
      const flask = '<svg viewBox="0 0 60 64"><path fill="#d8d3ff" stroke="#543589" stroke-width="3" d="M20 4h20v6h-4v12a20 20 0 1 1-12 0V10h-4Z"/><path fill="#8639c5" d="M14 39q8-5 16 0t16 0a16 16 0 1 1-32 0"/><circle cx="24" cy="34" r="4" fill="white"/></svg><i></i>'
      claw.className = 'wv-claw'
      claw.innerHTML = `<div>${cause === 'wolf' ? scratch : cause === 'poison' ? flask : iconSvg(cause)}</div><strong>${esc(tr(label))}</strong>`
      void claw.offsetWidth
      claw.classList.add('go', cause)
      if (cause === 'wolf') sfx('roar', 0.7)
      sfx(cause === 'wolf' || cause === 'knife' ? 'slash' : 'dark', 0.9)
      if (cause === 'poison' || cause === 'ghost') fx.emit({ x: v.x, y: 0.7, z: v.z, n: 40, spread: 0.85, vy: 1, color: cause === 'poison' ? '#b64df6' : '#88fffc', size: 0.28, grow: 0.4, life: 2.4, drag: 1.3 })
    }
    sfx('groan', 0.8); sfx('drop', 1)
    fx.emit({ x: v.x, y: 0.5, z: v.z, n: 26, spread: 1.6, vy: 1.2, color: '#cbb890', size: 0.3, grow: 0.5, life: 1.1, drag: 2 })
    for (let k = 0; k < 10; k++) fx.emit({ x: v.x + 0.4, y: 0.9, z: v.z, vy: 0.6, spread: 0.3, color: '#8a8a94', size: 0.16, grow: 0.3, life: 1.5 })
    const r = p.role
    flip.innerHTML = `<div class="wv-flip-in"><div class="wv-side b">${backArt()}<b>${esc(tr('Vai là gì?'))}</b></div><div class="wv-side f ${r ? ROLES[r].camp : 'hid'}">${r ? roleArt(r) : graveArt()}<b>${esc(r ? tr(ROLES[r].name) : tr('Vai được giấu'))}</b><small>${esc(r ? tr({ lang: 'Phe dân làng', soi: 'Phe sói', rieng: 'Đánh một mình' }[ROLES[r].camp]) : tr('Làng chọn không lật vai'))}</small></div></div><p>${petHtml(p.slot, p.color)}<span>${esc(tr('{0} ĐÃ CHẾT', nameOf(p)))}</span></p>`
    flip.className = 'wv-flip'; void flip.offsetWidth; flip.className = 'wv-flip go'
    setTimeout(() => { if (flipT > 0) { sfx('card', 1.2); if (r) sfx(ROLES[r].camp === 'soi' ? 'clap' : 'ooh', 0.6) } }, 2100)
  }
  const enter = (s: WolfState) => {
    const p = s.phase, big = (t: Text, sub: Text, icon: Ic, tone: 'info' | 'good' | 'bad' | 'gold' = 'info', ms = 3600) => nt.big(t, sub, { icon: ICONS[icon], tone, ms }), acc = s.seats[s.accused]
    done = new Set(); counts = [0, 0]; queue = []; ready = 0; tick = 0; nt.clear(); for (const o of people) o.talk = 0
    if (p === 'dusk') { sfx('bell'); say('night'); big(msg('ĐÊM {0} BUÔNG XUỐNG', s.day), s.sub || 'Cả làng nhắm mắt. Cầm điện thoại lên và che lại.', 'moon', 'info', 3300) }
    else if (p === 'n2') { sfx('bell', 0.6); say('news'); big('TIN TRONG ĐÊM', 'Ai cũng vừa nhận một lá tin. Che máy rồi lật xem.', 'eye') }
    else if (p === 'dawn') { say(s.fallen.length ? 'dawnBad' : 'dawnGood'); if (s.fallen.length) big('TRỜI SÁNG', 'Đêm qua có chuyện chẳng lành...', 'sun', 'gold', 2600); else { sfx('ok'); big('ĐÊM BÌNH YÊN', 'Trời sáng, không ai chết cả.', 'sun', 'good', 4200) } }
    else if (p === 'talk') { sfx('go', 0.5); say('talk'); big('BÀN CÃI', 'Ai là sói? Nói ra đi!', 'talk', 'gold'); if (s.event) big(EVENTS[s.event].name, s.sub, 'star', 'info', 2800) }
    else if (p === 'name') { sfx('bell', 0.8); say('name'); big('ĐỀ CỬ', 'Chọn người đưa ra xử trên điện thoại.', 'point', 'gold') }
    else if (p === 'defend' && acc) { sfx('gasp'); say('defend'); big(msg('{0} BỊ ĐƯA RA XỬ', nameOf(acc)), 'Có gì để nói không?', 'gavel', 'bad', 3800) }
    else if (p === 'verdict' && acc) { sfx('bell', 0.8); say('verdict'); big(msg('TREO HAY THA {0}?', nameOf(acc)), 'Bỏ phiếu trên điện thoại ngay!', 'scale', 'bad') }
    else if (p === 'sentence') {
      if (s.accused < 0) { sfx('ok'); say('spared'); big('KHÔNG AI BỊ XỬ', s.line, 'heart', 'good', 2600) }
      else { queue = s.open ? s.picks.flatMap((v, i) => (v >= 0 && s.seats[i].alive && i !== s.accused ? [{ i, v, w: s.seats[i].mayor ? 2 : 1 }] : [])) : [...Array(s.tally[0]).fill({ i: -1, v: 1, w: 1 }), ...Array(s.tally[1]).fill({ i: -1, v: 0, w: 1 })]
        // Xen kẽ phiếu cho hồi hộp tới lá cuối
        const a = queue.filter((x) => x.v), b = queue.filter((x) => !x.v); queue = []; while (a.length || b.length) { if (a.length) queue.push(a.shift()!); if (b.length) queue.push(b.shift()!) } }
    } else if (p === 'recap' && s.win) { const t = s.win.team; sfx(t === 'soi' ? 'roar' : 'win', 1.1); if (t !== 'soi') sfx('clap', 0.8); if (t === 'soi' || t === 'lang') setTimeout(() => land && say(t === 'soi' ? 'wolves' : 'village'), 1200) }
  }

  return {
    render(s, dt) {
      time += dt
      if (!land) build(s)
      const p = s.phase, n = s.seats.length, night = p === 'dusk' || p === 'n1' || p === 'n2', trial = p === 'defend' || p === 'verdict', ending = p === 'recap' || p === 'over', splash = p === 'recap' && s.t < 4.5
      if (s.seq !== seq) { const fresh = booted || s.t < 1.5; seq = s.seq; if (fresh) enter(s); picks = [...s.picks]; if (STEP[p] !== undefined) step = STEP[p]!; else if (p === 'intro' || p === 'guide' || ending) step = -1 }
      booted = true
      land!.update(night ? (p === 'dusk' && s.t < 1.5 ? 1 : 2) : p === 'intro' || p === 'guide' || trial || p === 'sentence' || p === 'words' || ending || (p === 'dawn' && s.t < fallAt(1, s.dur, 0) + (s.fallen.length ? 2 : 0)) ? 1 : 0, time, dt)
      const want = night ? 'night' : trial || p === 'name' || p === 'sentence' ? 'tense' : ending ? (s.win?.team === 'soi' ? 'horror' : 'happy') : p === 'dawn' && s.fallen.length ? 'horror' : 'garden'
      if (want !== song) playMusic((song = want))
      events.read(s.ev, (e) => {
        const who = (i: number) => nameOf(s.seats[i])
        if (e.k === 'say') sfx('pickup', 0.6)
        else if (e.k === 'shot') { shotLate = 1.1; sfx('cock'); setTimeout(() => sfx('bow', 1.2), 700); nt.big(msg('{0} LÀ THỢ SĂN!', who(e.a)), msg('Trước khi chết, bắn theo {0}.', who(e.b)), { icon: ICONS.bow, tone: 'gold', ms: 3300 }); const a = tagAt(e.a); setTimeout(() => { if (people[e.b]) fly(a, people[e.b].tag, iconSvg('bow'), '#ffb61e') }, 650) }
        else if (e.k === 'mayor') { sfx('bell'); nt.big(msg('{0} LÀ LÝ TRƯỞNG', who(e.a)), 'Từ giờ phiếu của người này tính hai.', { icon: ICONS.seal, tone: 'gold', ms: 2600 }) }
        else if (e.k === 'fool') { sfx('boing'); nt.big(msg('{0} LÀ THẰNG KHÙNG!', who(e.a)), 'Được treo là thắng. Đêm nay hồn hắn kéo theo một người.', { icon: ICONS.ghost, tone: 'gold', ms: 3600 }) }
        else if (e.k === 'elder') { sfx('thunder'); nt.big('LÀNG ĐÃ TREO GIÀ LÀNG!', 'Từ nay dân làng mất hết phép.', { icon: ICONS.skull, tone: 'bad', ms: 3600 }) }
        else if (e.k === 'more') { sfx('beep'); nt.toast('Làng xin thêm 45 giây.', { icon: ICONS.clock, tone: 'good' }) }
        else if (e.k === 'boo') { sfx('dark', 0.9); const g = document.createElement('div'); g.className = 'wv-boo'; g.innerHTML = iconSvg('ghost'); g.style.top = 25 + Math.random() * 30 + '%'; flyEl.append(g); g.onanimationend = () => g.remove() }
      })

      /* ----- Hiệu ứng ----- */
      if (Math.random() < dt * 34) fx.emit({ x: (Math.random() - 0.5) * 0.4, y: 0.2, z: (Math.random() - 0.5) * 0.4, vy: 0.9, spread: 0.12, color: Math.random() < 0.5 ? '#ff7a20' : '#ffc23a', size: 0.34, grow: -0.2, life: 0.65, glow: 1 })
      if (Math.random() < dt * 5) fx.emit({ x: 0, y: 0.9, z: 0, vy: 1, spread: 0.3, color: '#ffd27a', size: 0.05, life: 1.6, glow: 1 })
      if (splash && s.win?.team !== 'soi' && Math.random() < dt * 20) fx.emit({ x: (Math.random() - 0.5) * 9, y: 5, z: (Math.random() - 0.5) * 5, n: 3, spread: 0.8, color: ['#ff4b3e', '#ffb61e', '#2fb8ff', '#22c36b'][floor(Math.random() * 4)], size: 0.13, life: 2.4, gravity: 1.8 })
      fx.update(dt)
      // Năm giây cuối có tiếng tích tắc
      const timed = ['n1', 'n2', 'talk', 'name', 'defend', 'verdict'].includes(p), left = Math.ceil(s.time)
      if (timed && left <= 5 && left > 0 && left !== tick) { tick = left; sfx('tick', 0.7) }

      /* ----- Ai ngã xuống ----- */
      shotLate = max(0, shotLate - dt); focusT -= dt; flipT -= dt
      if (flipT <= 0 && flip.className !== 'wv-flip') flip.className = 'wv-flip'
      const gone = s.seats.flatMap((x, i) => (!x.alive && people[i].dead < 0 ? [i] : []))
      if (gone.length) {
        if (p === 'dawn') { const list = s.fallen; for (const i of gone) { const k = max(0, list.indexOf(i)); if (s.t >= fallAt(list.length, s.dur, k)) { fall(s, i, false); break } } }
        else if (shotLate <= 0 && focusT < 1.4) fall(s, gone[0], s.phase === 'words' && s.accused === gone[0])
      }

      /* ----- Ống kính ----- */
      const k = 1 - Math.exp(-2.4 * dt)
      camT.set(sin(time * 0.11) * (night ? 0.9 : 0.35), (night ? 4.6 : 5.6) + R * 0.5, 6.4 + R * 1.65); lookT.set(0, 0.95, -0.55)
      if (focus >= 0 && focusT > 0.3 && people[focus]) { const h = people[focus].home; at.set(h.x, 0.8, h.z); camT.lerp(at, 0.42); lookT.lerp(at, 0.8) }
      else if (trial || (p === 'sentence' && s.accused >= 0)) { const close = p === 'sentence' && !s.spared && s.t >= s.dur * 0.52
        at.set(0, close ? 1.55 : 1.3, R * 0.42); camT.lerp(at, close ? 0.48 : 0.22); lookT.lerp(at, close ? 0.96 : 0.35) }
      cam.position.lerp(camT, booted && time > 0.2 ? k : 1); look.lerp(lookT, time > 0.2 ? k : 1)
      cam.lookAt(look); cam.updateMatrixWorld()

      // Lời mới thành bong bóng trên đầu người nói
      for (const c of s.claims) if (c.i > lastSay) {
        lastSay = c.i; const o = people[c.by]; if (!o) continue
        o.say.innerHTML = esc(sayText(c, (i) => nameOf(s.seats[i]))); o.say.hidden = false; o.say.className = 'wv-say' + (c.k === 'soi' ? ' cry' : c.k === 'role' || c.k === 'sach' ? ' claim' : ''); o.talk = 4.5
        // Làng đông: chỉ giữ vài bong bóng mới nhất cho khỏi rối (câu cũ còn ở bảng dưới)
        people.filter((x) => !x.say.hidden).sort((a, b) => b.talk - a.talk).slice(3).forEach((x) => { x.say.hidden = true; x.talk = 0 })
      }
      /* ----- Phiếu ----- */
      if (p === 'name' && s.open) s.picks.forEach((t, i) => { if (t >= 0 && picks[i] !== t && people[t]) { fly(tagAt(i), people[t].tag, petHtml(s.seats[i].slot, s.seats[i].color), s.seats[i].color); sfx('card', 0.8) } })
      picks = [...s.picks]
      const lift = p === 'sentence' && s.accused >= 0 && !s.spared ? max(0, s.t - s.dur * 0.60) : 0
      if (p === 'sentence' && s.accused >= 0) {
        const T = s.dur * 0.5, gap = min(0.5, (T - 1.2) / max(1, queue.length))
        queue.forEach((v, j) => { if (s.t > 0.5 + j * gap) once('v' + j, () => {
          const to = tally.querySelector<HTMLElement>(v.v ? '.up' : '.down'); if (to) fly(v.i >= 0 ? tagAt(v.i) : { x: stage.W / 2, y: stage.H * 0.75 }, to, v.i >= 0 ? petHtml(s.seats[v.i].slot, s.seats[v.i].color) : iconSvg('scale'), v.i >= 0 ? s.seats[v.i].color : '#fff')
          sfx('chips', 0.8); counts[v.v ? 0 : 1] += v.w
        }) })
        if (s.t > T) once('stamp', () => { counts = [...s.tally]; const a = nameOf(s.seats[s.accused]); if (s.spared) { sfx('clap'); sfx('heal', 0.8) } else { sfx('ooh'); sfx('thunder', 0.6) } nt.big(msg(s.spared ? '{0} ĐƯỢC THA' : '{0} ĐƯỢC MỜI LÊN TRỜI', a), msg('{0} phiếu treo, {1} phiếu tha', s.tally[0], s.tally[1]), { icon: ICONS[s.spared ? 'heart' : 'star'], tone: s.spared ? 'good' : 'bad', ms: s.spared ? 3900 : 2800 }) })
        if (lift > 0) once('lift', () => sfx('reel', 1))
        if (lift > 0.75) once('snug', () => sfx('boing', 0.7))
        if (lift > 1.7) once('yank', () => { sfx('launch', 1); sfx('jump', 1); sfx('gasp', 0.8) })
        if (lift > 2.5) once('ting', () => { sfx('bell', 0.9); const g = document.createElement('div'); g.className = 'wv-ting'; g.innerHTML = iconSvg('star'); flyEl.append(g); g.onanimationend = () => g.remove() })
      }
      set(tally, p === 'sentence' && s.accused >= 0 ? `<div class="up"><b>${counts[0]}</b>${esc(tr('Treo'))}</div><div class="down"><b>${counts[1]}</b>${esc(tr('Tha'))}</div>` : '')

      /* ----- Từng người ----- */
      const votes: number[][] = s.seats.map(() => [])
      if (p === 'name') s.picks.forEach((t, i) => { if (t >= 0) votes[t].push(i) })
      s.seats.forEach((x, i) => {
        const o = people[i], alive = o.dead < 0
        if (x.alive) o.dead = -1; else if (o.dead >= 0) o.dead += dt
        o.talk -= dt; if (o.talk <= 0 || night || ending) o.say.hidden = true
        const accused = s.accused === i && (trial || p === 'sentence'), up = accused && alive ? lift : 0
        // Người bị xử bước ra giữa sân; bị treo thì dây giật bay khỏi màn hình
        const goal = accused && alive ? at.set(0, 0, R * 0.42) : o.home
        if (o.hung && o.dead >= 0) o.root.position.copy(o.home); else o.root.position.lerp(goal, 1 - Math.exp(-5 * dt))
        o.root.rotation.y = accused && alive ? 0 : Math.atan2(-o.home.x, -o.home.z)
        // Dây thả xuống quấn bụng, khựng một nhịp cho kịp ngơ ngác, rồi giật vút lên trời.
        const fly = max(0, up - 1.7), h = up > 1.7 ? 2 * fly + 26 * fly * fly : up > 1.35 ? -0.1 * sin((up - 1.35) / 0.35 * Math.PI) : 0
        const sway = up > 0.75 && up < 1.7 ? 0.05 * sin(up * 34) : 0
        o.rope.visible = up > 0 && h < 30
        o.rope.position.set(sway, h + 5 * (1 - clamp(up / 0.75, 0, 1)) ** 2, 0)
        o.hero.root.rotation.z = -sway * 0.42; if (accused || o.hero.root.rotation.y) o.hero.root.rotation.y = fly * 14
        o.stool.visible = !accused && !(o.dead > 1.3)
        o.post.visible = !(accused && alive && lift > 0); o.lit.visible = alive && !(accused && p === 'sentence' && lift > 0)
        const rise = clamp((o.dead - 1.5) * 2.5, 0, 1); o.grave.visible = rise > 0; o.grave.position.y = (rise - 1) * 0.9
        o.hero.root.visible = (alive && h < 30) || (!alive && !o.hung && o.dead < 1.9)
        const t = time + i * 1.7
        if (!alive) o.hero.pose('limp', t, dt, 0, 6)
        // Đêm: ai cũng cúi đầu nhắm mắt như nhau
        else if (night) { const base = POSES.sit(t); o.hero.set({ ...base, h: [0.55 + sin(t * 0.9) * 0.03, 0, 0], b: [0.18, 0, 0, -0.34] }, dt, 6) }
        else if (s.win?.who.includes(i)) o.hero.pose('cheer', t, dt)
        else if (up > 1.7) o.hero.pose('flail', t, dt, 0, 20)
        else if (up > 0.75) o.hero.set({ ...POSES.idle(t), h: [-0.5, sin(up * 9) * 0.5, 0] }, dt, 14)
        else if (accused && p === 'sentence' && s.spared && s.t > s.dur * 0.5) o.hero.pose('cheer', t, dt)
        else if (accused) o.hero.pose(o.talk > 0 ? 'idle' : 'sad', t, dt)
        else if (o.talk > 3) o.hero.set({ ...POSES.sit(t), r: [-2.1 - sin(t * 9) * 0.3, 0.3, -0.5] }, dt)
        else o.hero.pose('sit', t, dt)
        // Ngã ngửa, bụi tan rồi bia mọc lên
        const lie = alive ? 0 : clamp((o.dead - 0.35) / 0.95, 0, 1)
        o.hero.root.rotation.x = -1.45 * lie; o.hero.root.position.set(sway, alive ? (accused ? h : 0.3) : 0.3 - lie * 0.1, lie * 0.5)
        o.hat.visible = x.mayor

        const dots = votes[i].slice(-6).map((v) => petHtml(s.seats[v].slot, s.seats[v].color)).join(''), sum = votes[i].reduce((a, v) => a + (s.seats[v].mayor ? 2 : 1), 0)
        const vote = p === 'verdict' ? (s.open && s.picks[i] >= 0 ? `<em class="${s.picks[i] ? 'up' : 'down'}">${iconSvg(s.picks[i] ? 'rope' : 'heart')}${esc(tr(s.picks[i] ? 'Treo' : 'Tha'))}</em>` : s.done[i] ? `<em class="ok">${iconSvg('check')}</em>` : '') : p === 'name' && s.done[i] && !votes[i].length ? `<em class="ok">${iconSvg('check')}</em>` : ''
        const shown = x.role && (x.alive || o.dead > 1.4)
        set(o.tag, `${vote}${dots ? `<div class="wv-dots">${dots}<u>${esc(tr('{0} phiếu', sum))}</u></div>` : ''}${shown ? mini(x.role!) : ''}<b>${alive ? '' : iconSvg('skull')}${esc(nameOf(x))}</b>`)
        o.tag.classList.toggle('off', !alive); o.tag.classList.toggle('hot', accused); o.tag.classList.toggle('gone', up > 0.9)
      })
      seatsEl.classList.toggle('many', n > 9)
      for (const o of people) { o.root.updateWorldMatrix(true, false); at.set(0, o.dead < 0 ? 1.95 : 1.25, 0); const v = o.root.localToWorld(at.clone()); project(v, o.tag); if (!o.say.hidden) { project(v, o.say); o.say.style.top = max(o.say.offsetHeight + stage.H * 0.2, parseFloat(o.say.style.top) - o.tag.offsetHeight - 6) + 'px' } }

      /* ----- Thanh mục tiêu và lời nhắc ----- */
      const living = people.filter((o) => o.dead < 0).length, day = msg('Ngày {0}', s.day), more = msg('còn {0} người', living), clock = mmss(s.time), prog = s.dur ? s.time / s.dur : 0, acc = s.seats[s.accused]
      const G: Partial<Record<Phase, [Text, Text, number?]>> = {
        guide: ['Hướng dẫn nhanh', s.watchers ? msg('Bỏ qua: {0}/{1}', s.skip, s.need) : '', prog], intro: ['Nhận vai: lật bài trên điện thoại', s.total ? msg('{0} · {1}/{2} đã xem', clock, s.ready, s.total) : clock, prog],
        dusk: [msg('Đêm {0}: cả làng đi ngủ', s.day), more], n1: [msg('Đêm {0}: người có phép ra tay', s.day), msg('{0} · {1}', clock, more), prog], n2: [msg('Đêm {0}: còn vài việc cuối', s.day), msg('{0} · {1}', clock, more), prog],
        dawn: [msg('Sáng ngày {0}', s.day), more], words: [msg('{0}: lời cuối', day), more, prog], talk: [msg('{0}: bàn xem ai là sói', day), msg('{0} · {1}', clock, more), prog],
        name: [msg('{0}: chọn người đưa ra xử', day), msg('{0} · {1}/{2} đã chọn', clock, s.ready, s.total), prog], defend: [msg('{0}: nghe {1} biện hộ', day, acc ? nameOf(acc) : ''), clock, prog],
        verdict: [msg('{0}: treo hay tha {1}?', day, acc ? nameOf(acc) : ''), msg('{0} · {1}/{2} đã bỏ phiếu', clock, s.ready, s.total), prog], sentence: [msg('{0}: đếm phiếu', day), more],
      }
      const g = G[p]; panel.hidden = !g; if (g) { set(head, `<b>${esc(tr(g[0]))}</b>${g[1] ? `<em>${esc(tr(g[1]))}</em>` : ''}`); fill.style.transform = `scaleX(${g[2] ?? 1})` }
      track.hidden = step < 0; if (step >= 0) [...track.querySelectorAll('span')].forEach((e, i) => { e.className = i === step ? 'on' : i < step ? 'past' : '' })
      const note = p === 'talk' && s.more + s.skip > 0 ? [s.skip ? tr('Xin đề cử luôn: {0}/{1}', s.skip, s.need) : '', s.more ? tr('Xin thêm giờ: {0}/{1}', s.more, s.need) : ''].filter(Boolean).join(' · ') : ''
      set(tip, p === 'guide' || ending ? '' : (TIP[p] ? `<p>${esc(tr(TIP[p]!))}</p>` : '') + (note ? `<p class="hi">${esc(note)}</p>` : '') + (s.matches > 1 && p === 'intro' ? `<p class="hi">${esc(tr('Trận {0}/{1}', s.match, s.matches))}</p>` : ''))
      shade.style.opacity = p === 'guide' ? '.8' : p === 'intro' ? '.62' : ending && !splash ? '1' : '0'; seatsEl.style.visibility = p === 'guide' || p === 'intro' || (ending && !splash) ? 'hidden' : ''

      /* ----- Đêm: bao nhiêu người đã xong, không nói là ai ----- */
      set(nightEl, '')

      // Bộ vai trong làng: ai cũng được biết có những gì, không biết của ai
      const count = new Map<Role, number>(); for (const r of s.deck) count.set(r, (count.get(r) ?? 0) + 1)
      const order = { lang: 0, soi: 1, rieng: 2 }
      set(deckEl, p === 'intro' ? `<h3>${esc(tr('Làng {0} người, trong đó có:', n))}</h3><div>${[...count].sort((a, b) => order[ROLES[a[0]].camp] - order[ROLES[b[0]].camp]).map(([r, c]) => `<span class="${ROLES[r].camp}">${roleArt(r)}<b>${esc(tr(ROLES[r].name))}${c > 1 ? ` ×${c}` : ''}</b></span>`).join('')}</div><p>${esc(tr('Muốn biết vai nào làm gì, bấm "Các vai" trên điện thoại.'))}</p>` : '')
      const speaking = p === 'talk' || trial || p === 'name' || p === 'words'
      set(logEl, speaking && flipT <= 0 ? s.claims.filter((c) => c.d === s.day).slice(-(stage.W / stage.H < 1.4 ? 6 : 4)).map((c) => `<p><i style="background:${s.seats[c.by].color}"></i><b>${esc(nameOf(s.seats[c.by]))}</b> ${esc(sayText(c, (i) => nameOf(s.seats[i])))}</p>`).join('') : '')

      /* ----- Hướng dẫn mở đầu ----- */
      if (p === 'guide') { const i = min(SLIDES.length - 1, floor((s.t / s.dur) * SLIDES.length)), x = SLIDES[i]; if (i !== slide) { slide = i; sfx('card') } set(guide, `<div class="wv-slide"><div class="wv-arts">${x.art.map((f) => `<span>${f()}</span>`).join('')}</div><h2>${esc(tr(x.t))}</h2><p>${esc(tr(x.s))}</p></div><div class="wv-pg">${SLIDES.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</div><small>${esc(tr('Biết chơi rồi? Bấm "Bỏ qua" trên điện thoại.'))}</small>`) } else set(guide, '')

      /* ----- Hết ván: ai thắng, rồi kể lại từng đêm ----- */
      let body = ''
      if (ending && s.win) {
        const team = s.win.team, title = `<h2 class="${team}">${esc(tr(s.line))}</h2>`
        if (splash) body = `<div class="wv-win">${teamArt(team)}${title}<p>${esc(tr(s.sub || { lang: 'Con sói cuối cùng đã bị lôi ra ánh sáng.', soi: 'Sói đã đông bằng người. Làng thất thủ.', rieng: 'Cả làng lẫn sói đều bị qua mặt.', yeu: 'Tình yêu thắng tất cả.', hoa: 'Không phe nào thắng.' }[team]))}</p></div>`
        else {
          const shown = p === 'over' ? s.recap!.length : max(0, floor((s.t - 4.8) / Math.min(1.65, (s.dur - 7) / max(1, s.recap!.length))) + 1), rows = stage.W / stage.H < 1.4 ? 7 : 9, list = s.recap!.slice(0, shown).slice(-rows)
          const who = (i: number) => { const x = s.seats[i]; return `<span class="${s.win!.who.includes(i) ? 'win' : ''}">${petHtml(x.slot, x.color)}<b>${esc(nameOf(x))}</b><small class="${ROLES[x.role!].camp}">${x.was ? esc(tr(ROLES[x.was].name)) + ' → ' : ''}${esc(tr(ROLES[x.role!].name))}</small></span>` }
          const ids = s.seats.map((_, i) => i), W = ids.filter((i) => s.win!.who.includes(i)), L = ids.filter((i) => !s.win!.who.includes(i))
          body = `${title}<div class="wv-end"><div class="wv-cols">${W.length ? `<h3>${iconSvg('star')}${esc(tr('Thắng'))}</h3><div class="wv-who">${W.map(who).join('')}</div>` : ''}<h3>${esc(tr('Thua'))}</h3><div class="wv-who">${L.map(who).join('')}</div>`
            + (s.titles.length ? `<h3>${esc(tr('Thành tích trong ván'))}</h3><div class="wv-titles">${s.titles.slice(0, 6).map((t) => `<span style="--c:${s.seats[t.i].color}"><b>${esc(nameOf(s.seats[t.i]))}</b> ${esc(tr(t.text))}</span>`).join('')}</div>` : '')
            + `</div><div class="wv-story"><h3>${iconSvg('book')}${esc(tr('Chuyện đã xảy ra'))}</h3><ol>${list.map((r) => `<li class="${r.night ? 'night' : ''}"><i>${esc(tr(r.night ? 'Đêm {0}' : 'Ngày {0}', r.d))}</i>${esc(tr(r.text))}</li>`).join('')}</ol>`
            + (p === 'recap' && s.watchers ? `<small>${esc(tr('Bấm "Xem điểm" trên điện thoại để qua'))}${s.skip ? ` ${s.skip}/${floor(s.watchers / 2) + 1}` : ''}</small>` : '') + '</div></div>'
        }
      }
      set(card, body); card.className = 'wv-card' + (body ? (splash ? ' splash' : ' full') : '') + (n > 12 ? ' crowd' : '')
      const spot = accusedLight(); spot.visible = trial || p === 'sentence'; if (spot.visible) spot.position.set(0, 3.4, R * 0.42 + 0.6)
      stage.render([cam], [{ x: 0, y: 0, w: stage.W, h: stage.H }], dt)
    },
    resize() { stage.resize(); layout() },
    dispose() { playMusic(null); nt.dispose(); stage.dispose() },
  }
  // Đèn rọi người đang bị xử, chỉ tạo một lần
  function accusedLight() { let l = scene.getObjectByName('spot') as THREE.PointLight | undefined; if (!l) { l = new THREE.PointLight('#fff0c0', 18, 7, 1.5); l.name = 'spot'; scene.add(l) } return l }
}
