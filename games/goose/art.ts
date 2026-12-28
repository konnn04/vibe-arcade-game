/** Chân dung và mũ vẽ bằng SVG, dùng chung cho tay cầm và màn họp trên TV. */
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
