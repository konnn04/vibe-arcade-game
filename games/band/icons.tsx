import type { ReactNode } from 'react'
import type { Inst } from './music'
/** Hình nhỏ của từng nhạc cụ, khung 48. */
const P: Record<Inst, ReactNode> = {
  piano: <><path d="M6 12h36v24H6z" fill="#fffaf0" /><path d="M15 36V26M24 36V26M33 36V26" /><path d="M12 12h6v13h-6zM21 12h6v13h-6zM30 12h6v13h-6z" fill="#1b1230" /></>,
  organ: <><path d="M8 28V14h5v14M16 28V8h5v20M27 28V8h5v20M35 28V14h5v14" fill="#ffb61e" /><path d="M5 28h38v12H5z" fill="#fffaf0" /><path d="M14 28v7M24 28v7M34 28v7" /></>,
  violin: <><path d="M16 22c-9 2-9 9-6 10-3 4 1 11 7 7 1 3 8 3 10-6l1-4 13-13-5-5-13 13z" fill="#c85a28" /><path d="M8 12l32 26" stroke="#ffb61e" /></>,
  nhi: <><path d="M23 6v28" /><path d="M14 32h18v10H14z" fill="#c85a28" /><path d="M17 12h12M18 18h11M8 30l34-10" stroke="#ffb61e" /></>,
  trumpet: <><path d="M5 24h26l11-9v20l-11-8H5z" fill="#ffb61e" /><path d="M14 24v12h14V24M17 24v-7M21 24v-7M25 24v-7" fill="none" /></>,
  sax: <><path d="M10 8l9 3-1 21c0 6 8 6 9 0l1-10h13l-5 13c-3 9-25 11-25-3l1-20-5-2z" fill="#ffb61e" /></>,
  flute: <><path d="M5 33L39 9l4 5L9 39z" fill="#d8deea" /><path d="M20 28h.1M25 24h.1M30 21h.1M36 16h.1" strokeWidth="4" /></>,
  sao: <><path d="M5 33L39 9l4 5L9 39z" fill="#e0b850" /><path d="M20 28h.1M25 24h.1M30 21h.1M36 16h.1" strokeWidth="4" /><path d="M8 38v7" stroke="#e23a2e" /></>,
  guitar: <><path d="M20 20c-7-1-8 4-8 6-8 3-7 16 3 16 8 0 9-5 9-8 3-1 5-4 3-8l14-13-5-5-13 13z" fill="#e0a050" /><circle cx="19" cy="30" r="3.4" fill="#1b1230" /></>,
  bass: <><path d="M9 25c4-1 4-5 9-6l4 4 15-16 5 4-16 16 3 4c-2 4-6 3-6 8-6 5-17 2-14-14z" fill="#12b5a6" /></>,
  tranh: <><path d="M4 30l34-18 6 8-34 18z" fill="#c07a3e" /><path d="M10 31l30-16M12 34l30-16" stroke="#fff4dc" strokeWidth="1.8" /><path d="M10 38v5M40 22v8" /></>,
  drums: <><ellipse cx="24" cy="22" rx="16" ry="7" fill="#fffaf0" /><path d="M8 22v14c0 9 32 9 32 0V22c0 9-32 9-32 0z" fill="#e23a2e" /><path d="M12 5l10 14M38 5L27 19" stroke="#ffb61e" /></>,
  hoi: <><path d="M12 10c-8 9-8 21 0 30h24c8-9 8-21 0-30z" fill="#e23a2e" /><ellipse cx="24" cy="11" rx="13" ry="5" fill="#ffe7b0" /><path d="M6 25h36" stroke="#ffb61e" /></>,
}
export const Icon = ({ i }: { i: Inst }) => <svg viewBox="0 0 48 48" fill="none" stroke="#1b1230" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden>{P[i]}</svg>
