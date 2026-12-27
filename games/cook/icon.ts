import { EXT, PAN, PLATE, POT } from './maps'
/** Ô hình trong icons.webp: 0..14 nguyên liệu, 15 đĩa, 16.. món, rồi nồi, chảo, bình, đĩa dơ, dao. */
export const icoOf = (k: number) => (k < 15 ? k : k === PLATE ? 15 : k === POT ? 27 : k === PAN ? 28 : k === EXT ? 29 : 30), dishIco = (d: number) => 16 + d
export const at = (n: number) => `${((n % 8) / 7) * 100}% ${(Math.floor(n / 8) / 3) * 100}%`
