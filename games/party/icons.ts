/** Hình vẽ chỉ cách điều khiển, dùng chung cho TV và điện thoại. */
const hand = '<path d="M27 52c-6-6-12-13-11-16 2-4 7 1 9 3V16c0-6 8-6 8 0v13l11 3c5 2 4 8 2 20z" fill="#fff4dc" stroke="#1b1530" stroke-width="3" stroke-linejoin="round"/>'
const arrows = (d: string) => `<path d="${d}" fill="none" stroke="#ffd23f" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`
const phone = (r: number) => `<g transform="rotate(${r} 32 32)"><rect x="20" y="10" width="24" height="44" rx="5" fill="#fff4dc" stroke="#1b1530" stroke-width="3"/><rect x="24" y="16" width="16" height="30" fill="#4ab0e8"/></g>`
const G: Record<string, string> = {
  stick: '<circle cx="32" cy="40" r="20" fill="#fff4dc" stroke="#1b1530" stroke-width="3"/><circle cx="32" cy="26" r="11" fill="#e8402e" stroke="#1b1530" stroke-width="3"/>' + arrows('M6 36l-3 4 3 4M58 36l3 4-3 4'),
  tap: hand + arrows('M14 12l5 5M44 12l-5 5M29 3v6'),
  two: '<circle cx="18" cy="38" r="14" fill="#e8402e" stroke="#1b1530" stroke-width="3"/><circle cx="46" cy="38" r="14" fill="#ffc12e" stroke="#1b1530" stroke-width="3"/>' + arrows('M18 8v12M46 8v12'),
  swipe: hand + arrows('M6 12h48M46 4l9 8-9 8'),
  pick: '<g fill="#fff4dc" stroke="#1b1530" stroke-width="3"><rect x="7" y="9" width="23" height="21" rx="5"/><rect x="34" y="9" width="23" height="21" rx="5" fill="#ffc12e"/><rect x="7" y="34" width="23" height="21" rx="5"/><rect x="34" y="34" width="23" height="21" rx="5"/></g>',
  drag: hand + arrows('M8 8c14-6 18 8 6 14M9 17l5 6 7-3'),
  trace: arrows('M8 48c8-30 20 4 28-20s16-14 20-16') + '<g transform="translate(14 8) scale(.75)">' + hand + '</g>',
  tilt: phone(-28) + arrows('M6 18c2-6 6-10 12-12M58 46c-2 6-6 10-12 12'),
  shake: phone(0) + arrows('M10 18l-5 6 5 6-5 6M54 18l5 6-5 6 5 6'),
  hold: hand + '<circle cx="29" cy="17" r="13" fill="none" stroke="#ffd23f" stroke-width="4" stroke-dasharray="6 5"/>',
  circle: arrows('M50 32a18 18 0 1 1-9-16M40 6l3 11-11 3') + '<circle cx="32" cy="32" r="6" fill="#fff4dc"/>',
  eye: '<path d="M4 32c14-22 42-22 56 0-14 22-42 22-56 0z" fill="#fff4dc" stroke="#1b1530" stroke-width="3"/><circle cx="32" cy="32" r="10" fill="#4a7ac8" stroke="#1b1530" stroke-width="3"/><circle cx="32" cy="32" r="4" fill="#1b1530"/>',
}
export const icon = (k: string) => `<svg viewBox="0 0 64 64">${G[k] ?? G.tap}</svg>`
