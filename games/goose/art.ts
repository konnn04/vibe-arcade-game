/** Chân dung và mũ vẽ bằng SVG, dùng chung cho tay cầm và màn họp trên TV. */
import { tr } from '@arcade/sdk'
const HAT: string[] = [
  '',
  '<path d="M22 30 50 6l28 24q-28 8-56 0z" fill="#e8cf8a"/><path d="M36 22q14 4 28 0" fill="none"/>',
  '<path d="M29 24q21-18 42 0l-2 9q-19-7-38 0z" fill="#d8453a"/><path d="M36 17l4 12M50 13v14M64 17l-4 12" stroke="#fff4dc" fill="none"/>',
  '<ellipse cx="50" cy="28" rx="34" ry="8" fill="#c9a04a"/><path d="M34 27q0-20 16-20t16 20z" fill="#d9b45c"/>',
  '<path d="M50 4q10 10 0 24-10-14 0-24zM32 14q14 2 18 14-16 2-18-14zM68 14q-14 2-18 14 16 2 18-14z" fill="#ff7fb8"/>',
  '<path d="M28 30q-2-24 22-24t22 24q-22-9-44 0z" fill="#26346e"/><path d="M32 22q18-9 36 0" fill="none" stroke="#c9a04a"/>',
  '<path d="M33 36h13v9H35zM54 36h13l-2 9H54zM46 39h8" fill="#1b1530"/>',
  '<path d="M34 28v-8q-10-2-8-12t14-7q4-6 10-6t10 6q12-3 14 7t-8 12v8z" fill="#fff"/>',
  '<path d="M50 20 34 10v20zM50 20l16-10v20z" fill="#e23b4e"/><circle cx="50" cy="20" r="6" fill="#e23b4e"/>',
  '<path d="M28 27q6-14 12-4 2-18 10-18t10 18q6-10 12 4-22-7-44 0z" fill="#7ac04a"/>',
]
export function birdSvg(color: string, hat = 0, o: { dead?: boolean; mute?: boolean; ghost?: boolean } = {}) {
  const eye = o.dead ? '<path d="M38 37l8 8M46 37l-8 8M55 37l8 8M63 37l-8 8" fill="none"/>' : '<circle cx="42" cy="40" r="4.5" fill="#1b1530" stroke="none"/><circle cx="59" cy="40" r="4.5" fill="#1b1530" stroke="none"/>'
  return `<svg viewBox="0 0 100 100" aria-hidden="true"${o.ghost ? ' opacity=".55"' : ''}><g stroke="#1b1530" stroke-width="3.500" stroke-linejoin="round" stroke-linecap="round"><path d="M14 99q0-34 36-34t36 34z" fill="${color}"/><path d="M38 70q-6-10-8-24-1-22 20-22t20 22q-2 14-8 24-12 7-24 0z" fill="#fff8ea"/>${eye}<path d="M39 52q11-6 23 0-3 10-11 11-9-1-12-11z" fill="#ffa02e"/><path d="M41 55h19" fill="none"/>${HAT[hat] ?? ''}${o.mute ? '<path d="M34 50h32v15H34z" fill="#8a8fa8"/><path d="M40 54l20 8M60 54l-20 8" fill="none"/>' : ''}</g></svg>`
}
export const esc = (t: string) => t.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`)
/** Hình nét trên nút, bản đồ và thông báo, khung 24x24. */
export const ICON: Record<string, string> = {
  use: 'M14 6a4 4 0 0 0 5 5l-9 9a2.1 2.1 0 0 1-3-3zM14 6l3-3a5 5 0 0 1 4 4l-3 3', kill: 'M5 21l3-3M6 16l3 3M8 17L19 4l1 1-9 14zM7 15l4 4', report: 'M4 10v4h3l7 5V5L7 10zM17 9q2 3 0 6M20 6q4 6 0 12', abil: 'M12 3l2.5 6 6.5.5-5 4.3 1.6 6.2L12 16.6 6.4 20l1.6-6.2-5-4.3 6.5-.5z',
  vent: 'M4 9q8-6 16 0M4 9v7q8 5 16 0V9M4 9q8 6 16 0M12 13v6', up: 'M12 20V5M6 11l6-6 6 6', hide: 'M3 12h18M5 12l2 8h10l2-8M7 12q0-7 5-7t5 7M9 15v3M15 15v3', call: 'M6 17v-6a6 6 0 0 1 12 0v6l2 2H4zM10 21h4M12 5V3', sab: 'M13 2L5 14h6l-1 8 9-13h-6z', map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
  pass: 'M4 12h13M12 6l6 6-6 6', lever: 'M6 20h12M12 20L17 6M17 6h.1', hold: 'M7 12V6a2 2 0 0 1 4 0v5-7a2 2 0 0 1 4 0v7-5a2 2 0 0 1 4 0v9c0 4-3 7-7 7s-6-3-8-7c1-2 3-1 3 0', ghost: 'M5 21V11a7 7 0 0 1 14 0v10l-2.5-2-2.3 2-2.2-2-2.2 2-2.3-2zM9.5 11h.1M14.5 11h.1',
  thamtu: 'M10 4a6 6 0 1 0 .1 0zM14.5 14.5L21 21M7.5 10q2.5-3 5 0', thaylang: 'M4 20Q4 6 20 4q0 16-14 14M4 20q4-8 10-10', hove: 'M12 3l8 3v5c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6zM8.5 12l2.5 2.5 4.5-5', landau: 'M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11zM12 8a2.2 2.2 0 1 0 .1 0z', thoong: 'M14 6a4 4 0 0 0 5 5l-9 9a2.1 2.1 0 0 1-3-3z',
  khoamo: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 14v3', hoatrang: 'M3 7q9-4 18 0-1 11-9 12Q4 18 3 7zM7.5 11h3M13.5 11h3M9.5 15q2.5 1.5 5 0', donxac: 'M14 3l-4 10M5 13h10l1 8H4zM8 17v4M12 17v4', phaotep: 'M8 10h7v11H8zM11.5 10q0-5 5-5M18 3l1 1M20 6h1M16 2V1', namvung: 'M2 12q10-13 20 0-10 13-20 0zM12 9a3 3 0 1 0 .1 0z', tatden: 'M3 14q3-7 8-6 1-4 5-2 6 1 4 7 1 6-7 6-10 1-10-5zM8 13h.1M13 15h.1', cuvo: 'M4 14q8 6 16 0M4 14q0 7 8 7t8-7M8 11l4-7 4 7M12 4v8',
  ok: 'M5 13l5 5L20 7', door: 'M5 21V3h11v18M3 21h18M12 12h.1', clock: 'M12 3a9 9 0 1 0 .1 0zM12 7v5l3 3', note: 'M5 3h11l3 3v15H5zM8 9h8M8 13h8M8 17h5', vote: 'M4 11h16v10H4zM8 11V4h8v7M10 7.5l1.5 1.5L14 6', chat: 'M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5', star: 'M12 3l2.5 6 6.5.5-5 4.3 1.6 6.2L12 16.6 6.4 20 8 13.8 3 9.5 9.5 9z', task: 'M6 4h12v17H6zM9 4V2h6v2M9 10l1.5 1.5L14 8M9 16h6', warn: 'M12 3l10 18H2zM12 10v5M12 18h.1', hat: 'M3 17L12 5l9 12q-9 5-18 0z',
}
export const icon = (n: string) => `<svg class="gx-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n] ?? ICON.abil}"/></svg>`
const FEATHER = '<svg viewBox="0 0 20 40" aria-hidden="true"><path d="M10 38V12M10 2q9 10 6 20-2 7-6 9-4-2-6-9Q1 12 10 2z" fill="#fff8ea" stroke="#1b1530" stroke-width="2"/></svg>'
/** Lông bay tứ tung, chỉ dùng CSS nên máy yếu vẫn chạy. */
export const feathers = (n: number) => `<div class="gx-fea">${Array.from({ length: n }, (_, i) => { const a = i * 2.4, d = 24 + ((i * 37) % 26); return `<i style="--x:${Math.round(Math.cos(a) * d)}vmin;--y:${Math.round(Math.sin(a) * d * 0.7 - 6)}vmin;--r:${(i * 97) % 720 - 360}deg;--w:${(i % 5) * 0.06}s">${FEATHER}</i>` }).join('')}</div>`
/** Chiếc dép tổ ong, hung khí số một của làng. */
export const SLIPPER = '<svg viewBox="0 0 60 100" aria-hidden="true"><g stroke="#1b1530" stroke-width="4" stroke-linejoin="round"><path d="M30 4q24 0 22 32-1 14-4 26 4 34-18 34T12 62Q9 50 8 36 6 4 30 4z" fill="#ffe9b0"/><path d="M8 34q22-20 44 0l-2 20Q30 36 10 54z" fill="#ff8a3a"/></g><g fill="#1b1530" opacity=".35"><circle cx="24" cy="70" r="3"/><circle cx="36" cy="70" r="3"/><circle cx="30" cy="80" r="3"/><circle cx="30" cy="16" r="3"/></g></svg>'
type Mini = { name: string; col: string; hat: number }
/** Màn báo động toàn khung khi có con báo xác hay gõ kẻng, giống hệt nhau trên TV và điện thoại. */
export function splash(by: Mini, body: Mini | null, self: boolean, room: string) {
  const title = body ? tr('PHÁT HIỆN XÁC!') : tr('HỌP KHẨN!'), who = (m: Mini, dead: boolean, t: string, c: string) => `<figure class="${c}">${birdSvg(m.col, m.hat, { dead })}<figcaption><b>${esc(m.name)}</b><small>${esc(t)}</small></figcaption></figure>`
  return `<div class="gx-splash ${body ? 'body' : 'call'}"><i class="gx-rays"></i><h1>${icon(body ? 'report' : 'call')}<span>${esc(title)}</span></h1><div class="gx-row">${body ? who(body, true, tr('gục ở {0}', tr(room)), 'v') : ''}${self ? '' : who(by, false, body ? tr('là con báo tin') : tr('gõ kẻng gọi cả làng'), 'b')}</div><p>${esc(self ? tr('{0} hót vang trước khi gục nên cả làng nghe thấy', by.name) : body ? tr('Cả làng về sân họp. Ai làm chuyện này?') : tr('Cả làng về sân họp. Có con thấy chuyện lạ'))}</p></div>`
}
/** Cảnh tống khỏi làng: cả làng đứng trên bờ nhìn con bị đuổi bay đi. */
export const kickOut = (map: string, out: { col: string; hat: number }, rest: { col: string; hat: number }[], why: string) => `<div class="gx-out ${map}"><div class="gx-pier">${rest.map((w) => birdSvg(w.col, w.hat)).join('')}</div><div class="gx-fly">${birdSvg(out.col, out.hat)}</div><i class="gx-hit"></i><i class="gx-hit b"></i><div class="gx-puff">${feathers(14)}</div><h1>${esc(why)}</h1></div>`
