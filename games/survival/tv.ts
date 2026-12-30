import { tr } from '@arcade/sdk'
import { weaponIcon, weaponName } from './arms'
import { GUNS } from '../fps/kit'
import { DOWN, OUT, PLATED, type Actor, type Match, held } from './sim'
import { pan } from './look'
import './tv.css'

/** Bàn điều khiển của người xem trên TV hay laptop: tự chọn cảnh, bám một người, hoặc bay tự do. */
export function booth(root: HTMLElement, canvas: HTMLElement, tag: (i: number) => string, tone: (i: number) => string, real: (i: number) => boolean) {
  const spec = { mode: 'auto' as 'auto' | 'one' | 'free', who: 0, map: false, x: 0, y: 60, z: 0, a: 0, p: -.45, fast: 1, seen: false }
  const box = document.createElement('div'); box.className = 'sr-tv'
  box.innerHTML = '<div class="sr-tools"></div><div class="sr-list"><header></header><ol></ol></div><div class="sr-card"></div><div class="sr-keys"></div>'
  root.append(box)
  const q = <T extends HTMLElement>(s: string) => box.querySelector(s) as T, tools = q('.sr-tools'), list = q('ol'), head = q('header'), card = q('.sr-card'), keys = q('.sr-keys')
  const down = new Set<string>(), gone = new Map<number, number>()
  let order: number[] = [], at = -9, here: Actor | undefined, drag = -1, px = 0, py = 0
  const button = (id: string, text: string, fn: () => void) => { const b = document.createElement('button'); b.dataset.id = id; b.textContent = text; b.onclick = () => { fn(); b.blur(); paint() }; tools.append(b); return b }
  const free = () => { spec.mode = 'free'; if (here) { spec.a = here.a; spec.x = here.x - Math.sin(here.a) * 9; spec.z = here.z - Math.cos(here.a) * 9; spec.y = here.y + 7; spec.p = -.4 } }
  const flip = (d: number) => { const live = order.filter((i) => !gone.has(i)); if (!live.length) return; spec.who = live[(Math.max(0, live.indexOf(spec.who)) + d + live.length) % live.length]; spec.mode = 'one' }
  const buttons = [button('auto', tr('Tự động'), () => (spec.mode = 'auto')), button('one', tr('Bám người'), () => (spec.mode = 'one')), button('free', tr('Tự do'), free), button('map', tr('Bản đồ'), () => (spec.map = !spec.map))]
  function paint() { for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.id === 'map' ? spec.map : b.dataset.id === spec.mode)); keys.textContent = spec.map ? tr('Lăn chuột để phóng, kéo để di chuyển, M để đóng') : spec.mode === 'free' ? tr('W A S D bay · kéo chuột để nhìn · Q E xuống, lên · Shift nhanh') : tr('← → đổi người · C tự do · M bản đồ') }
  list.onclick = (e) => { const i = (e.target as HTMLElement).closest('li')?.dataset.i; if (i !== undefined && !gone.has(+i)) { spec.who = +i; spec.mode = 'one'; paint() } }
  const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName ?? '')
  const key = (e: KeyboardEvent) => {
    if (typing() || e.ctrlKey || e.metaKey) return
    const k = e.code
    if (e.type === 'keyup') { down.delete(k); return }
    if (spec.mode === 'free' && /^Key[WASDQE]$|^Shift|^Arrow|^Space$/.test(k)) { down.add(k); e.preventDefault(); return }
    if (k === 'KeyM') spec.map = !spec.map
    else if (k === 'KeyC') { if (spec.mode === 'free') spec.mode = 'auto'; else free() }
    else if (k === 'ArrowRight') flip(1)
    else if (k === 'ArrowLeft') flip(-1)
    else return
    paint()
  }
  const press = (e: PointerEvent) => { drag = e.pointerId; px = e.clientX; py = e.clientY; canvas.setPointerCapture(e.pointerId) }
  const move = (e: PointerEvent) => {
    if (e.pointerId !== drag) return
    const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY
    if (spec.map) { const k = 1000 / (canvas.clientHeight * .91); pan(-dx * k, -dy * k); return }
    if (spec.mode !== 'free' && Math.hypot(dx, dy) > 2) { free(); paint() }
    spec.a -= dx * .0042; spec.p = Math.max(-1.45, Math.min(1.2, spec.p - dy * .0042))
  }
  const up = () => { drag = -1 }, wheel = (e: WheelEvent) => { if (spec.map) pan(0, 0, e.deltaY < 0 ? 1.18 : 1 / 1.18); else if (spec.mode === 'free') spec.fast = Math.max(.3, Math.min(4, spec.fast * (e.deltaY < 0 ? 1.2 : 1 / 1.2))) }, blur = () => down.clear()
  canvas.addEventListener('pointerdown', press); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('wheel', wheel, { passive: true })
  addEventListener('keydown', key); addEventListener('keyup', key); addEventListener('blur', blur); paint()
  return {
    spec,
    fly(dt: number, floor: (x: number, z: number) => number) {
      const has = (...k: string[]) => k.some((v) => down.has(v)) ? 1 : 0, v = 26 * spec.fast * (has('ShiftLeft', 'ShiftRight') ? 3 : 1) * dt, f = has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown'), r = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft'), s = Math.sin(spec.a), c = Math.cos(spec.a), h = Math.cos(spec.p)
      spec.x = Math.max(-470, Math.min(470, spec.x + (s * h * f - c * r) * v)); spec.z = Math.max(-470, Math.min(470, spec.z + (c * h * f + s * r) * v))
      spec.y = Math.max(floor(spec.x, spec.z) + 1, Math.min(330, spec.y + (Math.sin(spec.p) * f + has('KeyE', 'Space') - has('KeyQ')) * v))
    },
    draw(s: Match, i: number) {
      here = s.actors[i]
      s.actors.forEach((p, k) => { if (p.f === OUT) { if (!gone.has(k)) gone.set(k, s.time) } else gone.delete(k) })
      if (Math.abs(s.time - at) < .3) return
      at = s.time
      order = s.actors.map((_, k) => k).sort((a, b) => +gone.has(a) - +gone.has(b) || s.actors[b].k - s.actors[a].k || (gone.get(b) ?? 0) - (gone.get(a) ?? 0) || +real(b) - +real(a) || a - b)
      // Người thật luôn có mặt trong danh sách, dù đứng dưới xa
      const show = order.filter((k, n) => n < 40 || real(k))
      while (list.children.length < show.length) { const li = document.createElement('li'); li.innerHTML = '<i></i><span></span><s><u></u></s><b></b>'; list.append(li) }
      while (list.children.length > show.length) list.lastChild!.remove()
      show.forEach((k, n) => {
        const li = list.children[n] as HTMLElement, p = s.actors[k], [dot, name, bar, kills] = li.children as unknown as HTMLElement[]
        li.dataset.i = String(k); li.className = (p.f === OUT ? 'out' : p.f === DOWN ? 'down' : '') + (k === i && spec.mode !== 'free' ? ' on' : '') + (real(k) ? ' real' : '')
        dot.style.background = tone(k); name.textContent = tag(k); (bar.firstChild as HTMLElement).style.width = p.hp + '%'; kills.textContent = String(p.k)
      })
      head.textContent = tr('Còn {0} người · {1} đội', s.alive, s.teams)
      const p = here; card.hidden = spec.mode === 'free' || !p || p.f === OUT || !!s.over
      if (p && !card.hidden) {
        card.style.setProperty('--c', tone(i))
        card.innerHTML = '<strong></strong><em></em><svg viewBox="0 0 24 18"><path d="' + weaponIcon(held(p.m, p.g)) + '"/></svg><s><u style="width:' + p.hp + '%"></u></s>'
        card.querySelector('strong')!.textContent = tag(i)
        card.querySelector('em')!.textContent = [tr('{0} lần hạ', p.k), tr(weaponName(held(p.m, p.g))), ...(p.m & PLATED ? [tr('Giáp')] : [])].join(' · ')
      }
    },
    dispose() {
      removeEventListener('keydown', key); removeEventListener('keyup', key); removeEventListener('blur', blur)
      canvas.removeEventListener('pointerdown', press); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up); canvas.removeEventListener('wheel', wheel)
    },
  }
}
