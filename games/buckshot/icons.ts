import type { Item } from './sim'
const w = (s: string) => `<svg viewBox="0 0 64 64" stroke="#1b1530" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${s}</svg>`
export const ICON: Record<Item, string> = {
  glass: w('<path d="M40 40l16 16" stroke-width="10"/><circle cx="26" cy="26" r="18" fill="#bff3ff"/><path d="M16 24q3-8 10-9" fill="none" stroke="#fff"/>'),
  patch: w('<rect x="4" y="22" width="56" height="20" rx="10" fill="#f2b98a" transform="rotate(-35 32 32)"/><rect x="22" y="22" width="20" height="20" fill="#fff4dc" transform="rotate(-35 32 32)"/>'),
  soda: w('<path d="M18 14h28l3 7v30l-4 7H19l-4-7V21z" fill="#ff4b3e"/><path d="M15 28h34v14H15z" fill="#fff4dc"/><path d="M28 12h8"/>'),
  saw: w('<path d="M6 30h38v6l-5 7-5-7-5 7-5-7-5 7-5-7-5 7-3-7z" fill="#cfd6e2"/><path d="M44 22h10q6 0 6 8v8q0 8-8 8h-8z" fill="#a8733f"/>'),
  cuffs: w('<circle cx="19" cy="38" r="13" fill="none" stroke-width="10"/><circle cx="45" cy="38" r="13" fill="none" stroke-width="10"/><circle cx="19" cy="38" r="13" fill="none" stroke="#cfd6e2"/><circle cx="45" cy="38" r="13" fill="none" stroke="#cfd6e2"/><path d="M26 18h12" stroke-width="6"/>'),
  flip: w('<rect x="8" y="14" width="48" height="36" rx="6" fill="#12b5a6"/><path d="M20 27h20l-6-6M44 38H24l6 6" fill="none" stroke="#fff4dc" stroke-width="5"/>'),
  pill: w('<rect x="6" y="22" width="52" height="22" rx="11" fill="#fff4dc" transform="rotate(-35 32 32)"/><path d="M26 23l13 18" /><circle cx="20" cy="41" r="4" fill="#8ad24a"/><circle cx="43" cy="24" r="4" fill="#ff4b3e"/>'),
  steal: w('<path d="M16 56V30q0-6 5-6V14q0-5 5-5t5 5v-3q0-5 5-5t5 5v5q0-4 5-4t5 5v20q0 17-17 17z" fill="#5a4a7a"/><path d="M14 44h36v14H14z" fill="#ffb61e"/>'),
  phone: w('<rect x="17" y="4" width="30" height="56" rx="6" fill="#3a3654"/><rect x="22" y="12" width="20" height="18" fill="#b9f27c"/><path d="M24 40h2M31 40h2M38 40h2M24 48h2M31 48h2M38 48h2" stroke="#fff4dc" stroke-width="5"/>'),
}
