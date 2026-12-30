import { tr } from '@arcade/sdk'
import { sfx } from '@arcade/sdk/audio'
import './slain.css'

const SKULL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M12 1.500c5.500 0 9.500 3.800 9.500 9 0 3-1.300 5.200-3.500 6.700V21a1.500 1.500 0 0 1-1.500 1.500h-9A1.500 1.500 0 0 1 6 21v-3.800c-2.200-1.500-3.500-3.700-3.500-6.700 0-5.200 4-9 9.500-9zM8.300 9a2.400 2.400 0 1 0 0 4.800 2.400 2.400 0 0 0 0-4.800zm7.400 0a2.400 2.400 0 1 0 0 4.800 2.400 2.400 0 0 0 0-4.800zM12 14.200l-1.500 2.600h3z"/></svg>'
/** Báo mình vừa hạ ai, và tấm thẻ cho biết ai vừa hạ mình trong đoạn phim ngắn. Dùng cho mọi game bắn súng. */
export function slain(root: HTMLElement) {
  const box = document.createElement('div'); box.className = 'ks'; root.append(box)
  let card: HTMLElement | null = null, key = ''
  const text = (e: Element, q: string, v: string) => { e.querySelector(q)!.textContent = v }
  return {
    /** down: mới đánh gục, chưa loại hẳn. */
    kill(name: string, color: string, o: { head?: boolean; down?: boolean; n?: number } = {}) {
      const e = document.createElement('div'); e.className = 'ks-kill' + (o.head ? ' head' : '') + (o.down ? ' down' : ''); e.setAttribute('role', 'status')
      e.innerHTML = SKULL + '<span><small></small><b></b></span><em></em>'
      text(e, 'small', o.down ? tr('Đánh gục') : o.head ? tr('Trúng đầu! Bạn hạ') : tr('Bạn hạ')); text(e, 'b', name); text(e, 'em', o.n && o.n > 1 ? '×' + o.n : ''); e.style.setProperty('--c', color)
      box.querySelectorAll('.ks-kill').forEach((x) => x.remove()); box.append(e); setTimeout(() => e.remove(), 2400)
      if (o.down) sfx('stab', .8); else { sfx('bell', .75); sfx('stab', .9); if (o.head) sfx('shatter', .4) }
    },
    /** Gọi mỗi khung hình trong lúc diễn; null để cất đi. */
    death(d: { name: string; color: string; path?: string; how: string; hp: number } | null) {
      if (!d) { if (card) { card.remove(); card = null; key = '' } return }
      const k = d.name + d.how
      if (k !== key) {
        card?.remove(); key = k; card = document.createElement('div'); card.className = 'ks-death'
        card.innerHTML = '<div class="ks-card"><small></small><b></b><span>' + (d.path ? '<svg viewBox="0 0 24 18" aria-hidden="true"><path d="' + d.path + '"/></svg>' : '') + '<em></em></span><i><u></u></i></div>'
        card.style.setProperty('--c', d.color); text(card, 'small', tr('Bị hạ bởi')); text(card, 'b', d.name); text(card, 'em', d.how); box.append(card)
      }
      const bar = card!.querySelector('i')!; bar.hidden = d.hp <= 0; (bar.firstChild as HTMLElement).style.width = Math.min(100, d.hp) + '%'
    },
  }
}
