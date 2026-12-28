import type { Role } from './rules'

/**
 * Tranh vai, khung 200×200, cùng một lối vẽ: nền theo phe, vầng trăng sau lưng, người nửa thân, viền mực đậm, một món đồ nhận ra vai.
 * Trả chuỗi SVG để TV và điện thoại dùng chung.
 */
const K = '#1b1530'
const p = (d: string, f = 'none', w = 5) => `<path d="${d}" fill="${f}" stroke-width="${w}"/>`
const c = (x: number, y: number, r: number, f: string, w = 5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke-width="${w}"/>`
const e = (x: number, y: number, a: number, b: number, f: string, w = 5) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" stroke-width="${w}"/>`
/** Mảng màu không viền. */
const n = (d: string, f: string, o = 1) => `<path d="${d}" fill="${f}" stroke="none" opacity="${o}"/>`
const dot = (x: number, y: number, r: number, f: string, o = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="none" opacity="${o}"/>`

const SKIN = '#f3c9a0', OLD = '#e8b68c'
const coat = (f: string, trim = '#fff4dc') => p('M22 204c0-44 28-60 78-60s78 16 78 60z', f) + p('M80 145l20 30 20-30', trim) + p('M100 175v30')
const head = (s = SKIN) => p('M86 126h28v20c-6 9-22 9-28 0z', s) + c(60, 100, 9, s) + c(140, 100, 9, s) + e(100, 96, 40, 43, s) + dot(76, 112, 8, '#e8705a', 0.35) + dot(124, 112, 8, '#e8705a', 0.35)
const eye = (x: number, y = 97, r = 5.5) => dot(x, y, r, K) + dot(x + 1.8, y - 2, 1.8, '#fff')
const eyes = (y = 97) => eye(84, y) + eye(116, y)
const brow = (l = 0, y = 84) => p(`M74 ${y + l}l18 ${-l}M126 ${y + l}l-18 ${-l}`)
const smile = p('M88 117c7 8 17 8 24 0'), flat = p('M90 119h20')
const shut = p('M76 97c4 5 12 5 16 0M108 97c4 5 12 5 16 0')
/** Nón lá. */
const cone = (f = '#ecd08a') => p('M26 78L100 14l74 64c-34 15-114 15-148 0z', f) + p('M52 72l48-56 48 56M80 80l20-62 20 62', 'none', 2.500)
/** Khăn xếp. */
const turban = (f: string) => p('M58 82c-6-48 90-48 84 0-22-13-62-13-84 0z', f) + p('M60 72c22-15 58-15 80 0M66 60c20-13 48-13 68 0', 'none', 3)
const wolf = (f: string, inner: string, muzzle: string, look: string, s = '') =>
  p('M46 74L38 18l40 26zM154 74l8-56-40 26z', f) + p('M52 58l-5-24 18 13zM148 58l5-24-18 13z', inner, 0) +
  p('M100 36c36 0 56 22 56 52 0 12 10 20 12 30l-20 1-6 14-16-3c-8 14-16 20-26 20s-18-6-26-20l-16 3-6-14-20-1c2-10 12-18 12-30 0-30 20-52 56-52z', f) +
  p('M100 88c14 0 26 14 28 30 1 16-14 30-28 30s-29-14-28-30c2-16 14-30 28-30z', muzzle) + e(100, 104, 11, 8, K, 0) + p('M100 112v10M82 122c6 8 14 6 18 0 4 6 12 8 18 0') + n('M86 127l4 12 5-10zM114 127l-4 12-5-10z', '#fff') + look + s
const slit = (f: string) => p('M62 84c8-10 20-8 26 4-10 6-20 4-26-4zM138 84c-8-10-20-8-26 4 10 6 20 4 26-4z', f, 4) + e(77, 85, 2.600, 5, K, 0) + e(123, 85, 2.600, 5, K, 0)

const PIC: Record<Role, string> = {
  dan: coat('#9a6a42') + head() + cone() + eyes() + brow(0, 86) + smile + p('M112 119c14 2 24-4 34-12', 'none', 3) + n('M140 112c4-10 14-12 18-8-2 8-10 12-18 8z', '#f0c040'),
  tientri: coat('#6a4aa8', '#f0d070') + head(OLD) + turban('#4a2f86') + c(100, 58, 9, '#5fe0e0', 4) + shut + brow(-3, 86) + smile + c(100, 174, 29, '#bff2f2') + p('M78 174c12-16 32-16 44 0-12 16-32 16-44 0z', '#fff', 4) + c(100, 174, 8, '#2f7fd0', 4) + dot(100, 174, 3.500, K),
  baove: p('M34 200V30', 'none', 9) + p('M34 6l11 28H23z', '#dfe6ee') + coat('#b8372e', '#f0d070') + head() + p('M42 76L100 32l58 44c-30 13-86 13-116 0z', '#e8b050') + c(100, 30, 9, '#e8372e') + eyes() + brow(-6, 87) + flat + p('M142 128l36 11v24c0 20-14 32-36 40-22-8-36-20-36-40v-24z', '#4f8fe0') + p('M142 142v44M122 160h40', 'none', 6),
  phuthuy: c(100, 40, 19, '#d8d4dc') + coat('#4f8f52') + head(OLD) + p('M58 98c-6-60 90-60 84 0-6-24-20-36-42-38-22 2-36 14-42 38z', '#e6e2ea') + p('M84 40c10 6 22 6 32 0', 'none', 4) + eyes() + p('M70 108l6 3M130 108l-6 3', 'none', 3) + smile + p('M36 140h20v12c14 6 18 16 18 26 0 14-12 24-28 24s-28-10-28-24c0-10 4-20 18-26z', '#5fd07a') + p('M39 178h14M46 171v14', '#fff', 5) + p('M34 134h24', 'none', 9) + p('M148 142h18v12l14 36c2 8-2 12-8 12h-30c-6 0-10-4-8-12l14-36z', '#d0506a') + p('M145 137h24', 'none', 9) + dot(152, 182, 4, K) + dot(163, 182, 4, K),
  thosan: coat('#6a7a3a', '#c89a5a') + head() + p('M54 80c4-40 88-40 92 0l10 3c-30 10-82 10-112 0z', '#7a4a2c') + p('M136 60c4-24 14-36 28-42-2 22-10 36-24 46z', '#e8483a', 4) + eyes() + brow(-5, 86) + p('M100 112c-10-6-22 0-26 9 12 2 20 0 26-4 6 4 14 6 26 4-4-9-16-15-26-9z', '#6a4226', 4) + p('M30 150c40-20 100-20 140 0', 'none', 9) + p('M30 150l70 30 70-30', 'none', 3) + p('M100 134v66', 'none', 11) + p('M100 128v64', 'none', 5).replace('/>', ' stroke="#e8cf8a"/>') + p('M100 116l9 17H91z', '#dfe6ee', 4),
  cupid: coat('#d8415a', '#ffd66b') + head(OLD) + p('M56 88c-14-52 102-52 88 0 6-52-94-60-88 0z', '#3a2030') + p('M52 74c0-46 96-46 96 0-24-18-72-18-96 0z', '#b0304a') + eyes() + brow(4, 82) + p('M90 115c6 9 14 9 20 0-6-4-14-4-20 0z', '#c8263e', 4) + dot(120, 118, 3.500, K) + p('M100 202c-34-20-40-38-33-50 7-11 26-10 33 4 7-14 26-15 33-4 7 12 1 30-33 50z', '#ff7fa8') + n('M78 160c2-6 8-8 12-5-4 2-8 6-9 11z', '#fff', 0.8),
  gialang: p('M166 200V56c0-26-30-26-30-4', 'none', 11) + p('M166 200V56c0-26-30-26-30-4', 'none', 4).replace('/>', ' stroke="#b07a44"/>') + coat('#a8803a') + head(OLD) + p('M62 78c0-36 76-36 76 0-20-9-56-9-76 0z', '#8a5a2c') + p('M72 90c5-7 14-7 19 0M109 90c5-7 14-7 19 0', '#fff', 5) + eyes(101) + p('M66 114c10-4 22-4 34 0 12-4 24-4 34 0 0 34-14 62-34 76-20-14-34-42-34-76z', '#f6f2ec') + p('M90 124c6 5 14 5 20 0M86 146c2 12 4 18 8 26M114 146c-2 12-4 18-8 26', 'none', 4),
  nguyen: coat('#6f7c94') + head() + n('M100 53c-24 0-42 18-42 43s18 43 42 43z', '#7b7f90') + p('M66 72L52 26l36 26z', '#7b7f90') + p('M60 104l-10 4 11 4-7 8 12 0', '#7b7f90', 4) + p('M100 52l-6 14 9 12-8 14 8 14-7 14 5 18', 'none', 4) + p('M74 92c6-7 14-6 18 2-6 5-14 4-18-2z', '#ffd23f', 4) + dot(84, 93, 3, K) + eye(116) + p('M110 82c6-6 14-6 20-1', 'none') + p('M100 52c24-6 42 14 42 36-10-16-24-26-42-28z', '#4a3040') + p('M84 118c8 5 18 3 28-1') + n('M85 119l4 10 5-8z', '#fff') + p('M152 40a18 18 0 1 0 14 28 15 15 0 0 1-14-28z', '#ffe9a0', 4),
  codong: coat('#f6efe2', '#e8483a') + head() + p('M50 124c-18-90 118-90 100 0-2-30-12-46-26-54-16-6-32-6-48 0-14 8-24 24-26 54z', '#d8362e') + p('M64 66c22-14 50-14 72 0', 'none', 4) + shut + brow(4, 84) + e(100, 119, 5, 6, '#7a2a2a', 3) + p('M84 204v-46M100 204v-54M116 204v-46', 'none', 6) + dot(84, 156, 5, '#ff7a20') + dot(100, 148, 5, '#ff7a20') + dot(116, 156, 5, '#ff7a20') + p('M36 128c-14-14 10-22-4-40M166 128c14-14-10-22 4-40', 'none', 5).replace('/>', ' stroke="#fff" opacity=".8"/>'),
  rinh: c(44, 84, 17, '#4a2c22') + c(156, 84, 17, '#4a2c22') + coat('#e88aa8') + head() + p('M58 92c-6-54 90-54 84 0-12-22-24-28-42-28s-30 6-42 28z', '#4a2c22') + p('M56 76l-10 6 8 6zM144 76l10 6-8 6z', '#ffd23f', 4) + eye(84, 98, 8) + eye(116, 98, 8) + e(100, 121, 5, 5, '#a83a3a', 4) + p('M-6-6h62v212H-6z', '#a8703c') + p('M14-6v212M36-6v212', 'none', 4) + c(47, 122, 6, '#f0c040', 4) + p('M50 142c14-4 18 4 12 8 8 2 6 10-2 10 4 6-2 10-10 8z', SKIN, 4),
  lytruong: coat('#2f5fae', '#f0d070') + c(50, 180, 10, '#f0d070', 3) + head() + turban('#2a2440') + eyes() + brow(-7, 88) + p('M100 113c-6-4-14 0-24 8M100 113c6-4 14 0 24 8', 'none', 5) + flat + p('M140 138c-8-20 24-20 16 0l-4 18h20v30h-48v-30h20z', '#d8362e') + p('M118 186h60v12h-60z', '#a8261e') + p('M136 170h24', 'none', 4).replace('/>', ' stroke="#ffd66b"/>'),
  ongdo: coat('#e9e4d8', '#c9b48a') + head(OLD) + turban('#2f2a44') + c(83, 98, 14, '#fff', 4) + c(117, 98, 14, '#fff', 4) + p('M97 97c2-2 4-2 6 0', 'none', 4) + eyes(98) + p('M90 118c6 4 14 4 20 0') + p('M92 128c2 16 4 22 8 28 4-6 6-12 8-28z', '#8a8494', 4) + p('M124 168l50-10 8 36-52 10z', '#fffaf0', 4) + p('M138 178l10-2M142 190l22-5M156 174l8-1', 'none', 4) + p('M162 148L186 104', 'none', 10) + p('M162 148l24-44', 'none', 4).replace('/>', ' stroke="#c8483a"/>') + p('M156 164c-2-10 2-16 6-18l6 4c-2 8-6 12-12 14z', K, 3),
  soi: coat('#7a5236') + wolf('#8d93a6', '#e8a0a0', '#d9dce6', slit('#ffd23f')) + p('M58 62l20 8M142 62l-20 8', 'none'),
  soichua: coat('#7a1f2b', '#ffd66b') + wolf('#4c4a62', '#b04a5a', '#9a98ac', slit('#ff5a3e')) + p('M66 48l-6-34 22 16 18-24 18 24 22-16-6 34z', '#ffcf3a') + c(100, 34, 6, '#e8372e', 4) + p('M132 66l12 38M126 80l20-4', 'none', 4),
  soicon: coat('#7fb0d8', '#fff') + `<g transform="translate(14 22) scale(.86)">${wolf('#b9b2bc', '#ffb0b8', '#f4eff2', eye(76, 82, 13) + eye(124, 82, 13))}</g>` + p('M96 60c-2-14 8-18 14-12M100 58c4-12 16-12 18-4', 'none', 4) + p('M68 172c-8-8-18 2-10 8-8 6 2 16 10 8l64 0c8 8 18-2 10-8 8-6-2-16-10-8z', '#fff'),
  caotinh: p('M30 200C-14 150 8 96 38 84c-8 30 10 60 34 90zM170 200c44-50 22-104-8-116 8 30-10 60-34 90z', '#ff9a3e') + n('M20 110c4-12 10-18 16-22-2 10 0 18 3 26zM180 110c-4-12-10-18-16-22 2 10 0 18-3 26z', '#fff') + coat('#c8405a', '#ffd66b') + p('M52 74L44 12l40 34zM148 74l8-62-40 34z', '#ff8a32') + n('M56 54l-4-24 17 16zM144 54l4-24-17 16z', '#5a2a30') + p('M100 40c34 0 54 20 54 46 0 20-22 34-54 60-32-26-54-40-54-60 0-26 20-46 54-46z', '#ff8a32') + p('M48 92c18-2 34 8 40 26l12 8 12-8c6-18 22-28 40-26-4 18-24 32-52 54-28-22-48-36-52-54z', '#fff6ea', 4) + p('M64 86c8 6 18 6 24-2M136 86c-8 6-18 6-24-2', 'none', 6) + e(100, 124, 9, 7, K, 0) + p('M88 134c6 6 18 6 24 0', 'none', 4) + p('M100 48l6 10-6 10-6-10z', '#ffd23f', 4),
  khung: coat('#e8b040') + p('M22 204c0-44 28-60 78-60v60z', '#4fa88a') + p('M80 145l20 30 20-30', '#fff4dc') + head() + p('M56 82c-24-6-40-28-32-50 14 16 30 14 42 4 4-14 20-22 34-22s30 8 34 22c12 10 28 12 42-4 8 22-8 44-32 50-24-12-64-12-88 0z', '#c84a9a') + n('M100 14c14 0 30 8 34 22 12 10 28 12 42-4 8 22-8 44-32 50-12-6-28-9-44-9z', '#5a6ae0') + p('M100 14v59', 'none', 4) + c(24, 32, 8, '#ffd23f', 4) + c(176, 32, 8, '#ffd23f', 4) + c(82, 97, 13, '#fff', 4) + dot(86, 100, 5, K) + c(118, 97, 9, '#fff', 4) + dot(115, 94, 3.500, K) + p('M80 114c10 14 30 14 40 0z', '#7a2030') + p('M98 122c0 18 16 18 15 1z', '#ff8a9a', 4),
  satnhan: p('M16 204c0-50 20-72 34-90C40 50 66 14 100 14s60 36 50 100c14 18 34 40 34 90z', '#3a2a44') + p('M100 38c-28 0-40 24-38 52 2 26 18 46 38 46s36-20 38-46c2-28-10-52-38-52z', '#120c1e') + p('M74 88c6-8 16-6 20 2-8 4-14 3-20-2zM126 88c-6-8-16-6-20 2 8 4 14 3 20-2z', '#ff4b3e', 0) + p('M84 116c10 6 22 6 32 0', 'none', 4).replace('/>', ' stroke="#ff4b3e"/>') + p('M128 196l-10-10 12-12 10 10z', '#8a5a34') + p('M116 160l28 28', 'none', 9) + p('M132 170l38-56c10 14 6 38-22 72z', '#e6edf4') + p('M142 170l24-42', 'none', 3),
  thoisao: coat('#1f8f8c', '#ffe9a0') + head() + p('M56 96c-10-58 98-58 88 0-6-20-14-28-26-32-14 6-34 6-44 0-8 6-14 16-18 32z', '#2f2438') + p('M56 72c26-12 62-12 88 0v11c-26-11-62-11-88 0z', '#f0b030') + shut + brow(3, 88) + p('M54 134L170 104l4 12L58 146z', '#d8a050') + dot(126, 122, 3.500, K) + dot(140, 118, 3.500, K) + dot(154, 114.500, 3.500, K) + e(97, 119, 5, 4, '#a83a3a', 3) + p('M112 138c8-10 18-10 20-2M134 132c8-8 16-8 18-2', SKIN, 4) + p('M30 74V48l16-5v24M178 80V54', 'none', 5).replace('/>', ' stroke="#fff"/>') + dot(25, 74, 7, '#fff') + dot(41, 68, 7, '#fff') + dot(172, 81, 7, '#fff'),
}
const BG = { lang: ['#2f7a62', '#58b08c'], soi: ['#6e1f30', '#b8443e'], rieng: ['#4d3488', '#8a68c8'] }
const SOI: Role[] = ['soi', 'soichua', 'soicon', 'caotinh'], RIENG: Role[] = ['khung', 'satnhan', 'thoisao']
const wrap = (bg: string[], body: string, label = '') => `<svg class="art" viewBox="0 0 200 200" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}><rect width="200" height="200" fill="${bg[0]}"/><circle cx="100" cy="96" r="84" fill="${bg[1]}"/><g stroke="${K}" stroke-linecap="round" stroke-linejoin="round" fill="none">${body}</g></svg>`
const memo = new Map<string, string>()
/** Tranh của một vai. */
export function roleArt(r: Role) {
  let s = memo.get(r)
  if (!s) memo.set(r, (s = wrap(SOI.includes(r) ? BG.soi : RIENG.includes(r) ? BG.rieng : BG.lang, PIC[r])))
  return s
}
/** Lưng lá bài: trăng khuyết, mắt sói. Dùng khi bài còn úp hoặc máy đang che. */
export const backArt = () => wrap(['#1e2250', '#2c3272'], c(100, 96, 58, '#ffe9a0') + c(122, 84, 46, '#2c3272', 0) + p('M64 150l12-34 24 16 24-16 12 34c-10 24-62 24-72 0z', '#12142e') + n('M80 146c6-5 13-4 16 2-6 3-12 2-16-2zM120 146c-6-5-13-4-16 2 6 3 12 2 16-2z', '#ffd23f') + dot(40, 40, 3, '#fff') + dot(166, 52, 3, '#fff') + dot(158, 150, 2.500, '#fff') + dot(34, 134, 2.500, '#fff') + p('M8 8h184v184H8z', 'none', 6).replace('/>', ' stroke="#ffcf5a"/>'))
/** Bia đá cho người đã chết. */
export const graveArt = () => wrap(['#262a48', '#414a78'], p('M20 186c30-12 130-12 160 0v20H20z', '#4a6a4a') + p('M54 184V84c0-62 92-62 92 0v100z', '#b9b4c4') + p('M100 78v52M80 96h40', 'none', 9) + p('M54 150l18 8-6 12', 'none', 4) + p('M36 184c-2-14 4-20 10-22M160 184c2-16-4-22-10-26', 'none', 5) + c(44, 158, 7, '#ffd66b', 4) + c(152, 152, 7, '#ff9ab0', 4))
/** Cảnh thắng theo phe. */
export const teamArt = (t: string) => (t === 'lang' ? roleArt('dan') : t === 'soi' ? roleArt('soichua') : t === 'yeu' ? roleArt('cupid') : t === 'hoa' ? graveArt() : roleArt('khung'))
