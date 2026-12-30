import { tr } from '@arcade/sdk'
import { BOMBICON } from '../fps/icons'
import { weaponIcon, weaponName } from './arms'
import { GUNS } from './guns'
import { AMMOS, FEED, TILE } from './items'
import { DOWN, OUT, held, stuffOf, type Match, type Stuff, type Unit } from './sim'
import './tv.css'

const ICON = {
  plate: 'M6 2h12l3 4v10l-6.500 6h-5L3 16V6z',
  kit: 'M9 2h6v7h7v6h-7v7H9v-7H2V9h7z',
  drink: 'M7.500 1.500h9L18 4v16l-1.500 2.500h-9L6 20V4z',
}
/** Thẻ nhỏ về người đang được quan sát: máu, từng mảnh giáp, súng kèm đạn, súng phụ và đồ mang theo. */
export function dossier(box: HTMLElement, tag: (i: number) => string, tone: (i: number) => string) {
  const seen = new Map<number, Stuff>(); let was = ''
  box.className = 'sr-card'; box.hidden = true
  return (s: Match, i: number, show: boolean) => {
    for (const q of s.stuff ?? []) seen.set(q[0], q)
    const p = s.actors[i], u = p as Partial<Unit> | undefined
    // Máy chủ xem thẳng ván đấu nên có đủ đồ của mọi người, các máy khác thì chờ tới lượt trong bản chụp
    const q = u?.slots ? stuffOf(u as Unit) : seen.get(i)
    if (box.hidden === (show && !!p && p.f !== OUT)) box.hidden = !box.hidden
    if (box.hidden) return
    // TV nội suy máu giữa hai lần nhận nên phải làm tròn
    const hp = Math.ceil(p.hp - 1e-6), w = held(p.m, p.g), key = [i, hp, p.f, p.k, w, q].join()
    if (key === was) return
    was = key
    const gun = (k: number, c = '') => { const d = weaponIcon(k); return d ? `<svg class="${c}" viewBox="0 0 24 18"><path fill-rule="evenodd" d="${d}"/></svg>` : '' }
    const chip = (d: string, n: number, c: string) => n > 0 ? `<span style="color:${c}"><svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="${d}"/></svg>${n}</span>` : ''
    const [, armor = 0, slots = 0, plates = 0, mag = 0, ammo = 0, alt = -1, kits = 0, drinks = 0, fire = 0, smoke = 0] = q ?? []
    box.style.setProperty('--c', tone(i))
    box.innerHTML = `<header><strong></strong><em></em></header>
      <div class="life ${p.f === DOWN ? 'down' : hp < 35 ? 'low' : ''}"><i>${Array.from({ length: slots }, (_, k) => `<u><s style="width:${Math.max(0, Math.min(1, armor / TILE - k)) * 100}%"></s></u>`).join('')}</i><u><s style="width:${hp}%"></s></u><b>${hp}</b></div>
      <div class="gear">${gun(w, 'main')}${w >= 0 && q ? `<b>${mag}</b><small style="color:${AMMOS[FEED[w]].color}">${ammo}</small>` : ''}${gun(w >= 0 ? alt : p.g, 'alt')}<p>${chip(ICON.plate, plates, '#7cc8ff')}${chip(ICON.kit, kits, '#7dffb9')}${chip(ICON.drink, drinks, '#6ff1ff')}${chip(BOMBICON[0], fire, '#ffa45c')}${chip(BOMBICON[1], smoke, '#e3eaf0')}</p></div>`
    box.querySelector('strong')!.textContent = tag(i)
    box.querySelector('em')!.textContent = (p.f === DOWN ? tr('Ngã') : tr(w >= 0 ? GUNS[w].name : weaponName(w))) + ' · ' + tr('{0} lần hạ', p.k)
  }
}
