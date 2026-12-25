import type { Item } from './sim'
const w = (s: string) => `<svg viewBox="0 0 64 64" stroke="#1b1530" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${s}</svg>`
const flame = '<path d="M32 6c14 14 18 24 18 34a18 18 0 0 1-36 0c0-8 5-12 8-18 3 4 5 6 6 8 4-8 5-14 4-24z" fill="#ff7a1a"/><path d="M32 34c6 6 8 10 8 14a8 8 0 0 1-16 0c0-4 4-7 8-14z" fill="#ffe27a"/>'
export const ICON: Record<Item, string> = {
  boost: w(flame),
  triple: w(`<g transform="translate(0 14) scale(.62)">${flame}</g><g transform="translate(24 14) scale(.62)">${flame}</g><g transform="translate(12 -2) scale(.62)">${flame}</g>`),
  oil: w('<ellipse cx="32" cy="46" rx="26" ry="11" fill="#3a2c6e"/><path d="M32 8c9 12 13 18 13 25a13 13 0 0 1-26 0c0-7 4-13 13-25z" fill="#5b46a8"/>'),
  rocket: w('<path d="M46 10c8-2 10 0 8 8L34 42 22 30z" fill="#ff4b3e"/><path d="M22 30l-12 4 8-12 12-2zM34 42l-4 12 12-8 2-12z" fill="#fff4dc"/><path d="M20 38l-10 16 16-10z" fill="#ffb61e"/>'),
  shield: w('<path d="M32 6l22 8c0 22-6 34-22 44C16 48 10 36 10 14z" fill="#19c8d6"/><path d="M32 16v30" stroke="#fff4dc"/>'),
  bolt: w('<path d="M38 4L12 36h16l-4 24 28-34H36z" fill="#ffd83a"/>'),
  star: w('<path d="M32 5l8 17 19 2-14 13 4 19-17-10-17 10 4-19L5 24l19-2z" fill="#ffd83a"/><path d="M26 28v6M38 28v6"/>'),
  thief: w('<path d="M16 56V30q0-6 5-6V14q0-5 5-5t5 5v-3q0-5 5-5t5 5v5q0-4 5-4t5 5v20q0 17-17 17z" fill="#fff4dc"/><path d="M14 44h36v14H14z" fill="#8a5ae0"/>'),
}
export const ITEM_NAME: Record<Item, string> = { boost: 'Tăng tốc', triple: 'Ba lần tăng tốc', oil: 'Vũng dầu', rocket: 'Tên lửa', shield: 'Khiên', bolt: 'Sấm sét', star: 'Ngôi sao bất tử', thief: 'Móc túi' }
