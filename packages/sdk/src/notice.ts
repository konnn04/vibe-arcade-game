import './notice.css'
import { tr, type Text } from './i18n'

export type Tone = 'info' | 'good' | 'bad' | 'gold'
export interface NoticeOpt { tone?: Tone; /** Đường vẽ SVG khung 24x24, nét. */ icon?: string; ms?: number }
const el = (c: string, t = '') => { const e = document.createElement('div'); e.className = c; e.textContent = t; return e }
const pic = (d: string) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', d); s.append(p); return s }

/**
 * Thông báo dùng chung cho mọi game, trên TV lẫn điện thoại:
 * goal() là thanh mục tiêu luôn hiện, big() là băng lớn giữa màn (xếp hàng), toast() là dòng tin nhỏ.
 * pad = true khi đặt trong tay cầm, để chừa nút tạm dừng ở giữa mép trên.
 */
export class Notice {
  readonly root = el('nt g-hud')
  private bar = el('nt-goal'); private barText = el('nt-goal-t'); private barRight = el('nt-goal-r'); private fill = el('nt-goal-f')
  private mid = el('nt-mid'); private list = el('nt-list')
  private wait: [Text, Text | undefined, NoticeOpt][] = []; private timers = new Set<ReturnType<typeof setTimeout>>(); private busy = false; private key = ''
  constructor(box: HTMLElement, pad = false) {
    if (pad) this.root.classList.add('pad-nt')
    this.bar.append(this.fill, this.barText, this.barRight); this.bar.hidden = true
    this.root.append(this.bar, this.list, this.mid); box.append(this.root)
  }
  private later(f: () => void, ms: number) { const t = setTimeout(() => { this.timers.delete(t); f() }, ms); this.timers.add(t) }
  /** Gọi mỗi khung hình cũng được, chỉ vẽ lại khi chữ đổi. k: tiến độ 0..1, bỏ trống thì không có thanh. */
  goal(text: Text | null, k?: number, right: Text = '') {
    const a = text === null ? '' : tr(text), b = tr(right), f = k === undefined ? -1 : Math.round(Math.min(1, Math.max(0, k)) * 100), key = `${a}|${b}|${f}`
    if (key === this.key) return
    this.key = key; this.bar.hidden = !a; this.barText.textContent = a; this.barRight.textContent = b; this.barRight.hidden = !b; this.fill.hidden = f < 0; this.fill.style.width = `${f}%`
  }
  /** Tin quan trọng. Nhiều tin tới cùng lúc thì hiện lần lượt; hàng chờ dài quá thì bỏ tin cũ. */
  big(title: Text, sub?: Text, o: NoticeOpt = {}) { this.wait.push([title, sub, o]); if (this.wait.length > 3) this.wait.shift(); if (!this.busy) this.next() }
  private next() {
    const w = this.wait.shift()
    if (!w) { this.busy = false; return }
    this.busy = true
    const [title, sub, o] = w, b = el('nt-big ' + (o.tone ?? 'info')), t = el('nt-big-in')
    if (o.icon) b.append(pic(o.icon))
    t.append(el('nt-big-t', tr(title))); if (sub) t.append(el('nt-big-s', tr(sub)))
    b.append(t); this.mid.replaceChildren(b)
    const ms = o.ms ?? 2200
    this.later(() => b.classList.add('out'), ms)
    this.later(() => { b.remove(); this.next() }, ms + 260)
  }
  toast(text: Text, o: NoticeOpt = {}) {
    const b = el('nt-toast ' + (o.tone ?? 'info'))
    if (o.icon) b.append(pic(o.icon))
    b.append(el('', tr(text))); this.list.append(b)
    while (this.list.children.length > 4) this.list.firstChild!.remove()
    this.later(() => b.classList.add('out'), o.ms ?? 3200)
    this.later(() => b.remove(), (o.ms ?? 3200) + 260)
  }
  clear() { this.wait = []; this.mid.replaceChildren(); this.list.replaceChildren(); this.goal(null) }
  dispose() { this.timers.forEach(clearTimeout); this.timers.clear(); this.wait = []; this.root.remove() }
}
