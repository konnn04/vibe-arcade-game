/** Hình vẽ nét cho từng vai, khung 24×24. Dùng chung cho tay cầm và bảng trên TV. */
export const ICONS: Record<string, string> = {
  non: 'M2 17L12 5l10 12zM2 17c4 3 16 3 20 0M12 5v12', mat: 'M2 12c3-5 6.500-7 10-7s7 2 10 7c-3 5-6.500 7-10 7s-7-2-10-7zM12 9a3 3 0 1 0 .1 0M12 2v1M5 4l1 2M19 4l-1 2',
  khien: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM12 8v8M8 12h8', thuoc: 'M9 3h6M10 3v5l-5 9c-1 2 0 4 2 4h10c2 0 3-2 2-4l-5-9V3M7.500 15h9',
  no: 'M5 19L19 5M19 5h-5M19 5v5M4 8c6-1 13 6 12 12M4 8l12 12', tim: 'M12 20C4 14 3 10 4 7.500 5.500 4 10 4 12 8c2-4 6.500-4 8-.5 1 2.500 0 6.500-8 12.500z',
  gay: 'M8 22V7a4 4 0 0 1 8 0v2M5 12h6', trang: 'M15 3a9 9 0 1 0 6 13A8 8 0 0 1 15 3zM8 11h.1M11 16h.1', nhang: 'M9 21V9M15 21V9M12 21V7M5 21h14M9 6c-2-1 1-2 0-4M15 6c-2-1 1-2 0-4',
  cua: 'M5 22V3h14v19M5 22h14M9 3v19M12 12a2 2 0 1 0 .1 0', trien: 'M8 13h8l1 5H7zM10 13V8a3 3 0 1 1 4 0v5M5 21h14', but: 'M20 4c-8 1-12 6-13 12l-3 5 5-3c6-1 10-6 11-14zM7 17l8-8',
  soi: 'M4 3l5 5h6l5-5-1 10-7 9-7-9zM9 12h.1M15 12h.1M10 17l2 2 2-2', vuong: 'M4 9l4 3 4-7 4 7 4-3-2 10H6zM6 22h12', chan: 'M12 12c-4 0-6 4-5 7 1 2 3 1 5 1s4 1 5-1c1-3-1-7-5-7zM5 10h.1M9 6h.1M15 6h.1M19 10h.1',
  cao: 'M3 4l6 3h6l6-3-2 9-7 7-7-7zM8 12l2 1M16 12l-2 1M12 17h.1', khung: 'M12 3a9 9 0 1 0 .1 0M8 9h.1M15 8l2 2M7 14c2 4 8 4 10 0M9 17l1-2', dao: 'M14 3c5 4 4 10-1 12l-3-3zM10 12l-6 7 2 2 6-6', sao: 'M3 21L19 5M17 3l4 4M8 16h.1M11 13h.1M14 10h.1M15 18v-5l4-1v4M15 18a1.500 1.500 0 1 1-.1 0',
}
export const iconSvg = (k: string, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[k] ?? ICONS.non}"/></svg>`
