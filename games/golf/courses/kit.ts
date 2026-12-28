/** Viết lỗ cho gọn: đường, đĩa, hộp, khoét và vùng mặt sân. */
import type { HoleDef, Obj, P3, Shape, Zone, ZoneKind } from '../geo'
export type { HoleDef, Obj, Shape }
export const P = (w: number, ...p: P3[]): Shape => ({ k: 'path', w, p })
/** Đường lòng máng: hai mép cong lên. */
export const U = (w: number, u: number, ...p: P3[]): Shape => ({ k: 'path', w, p, u })
export const D = (x: number, y: number, r: number, h = 0, grade?: [number, number]): Shape => ({ k: 'disc', x, y, r, h, grade })
export const R = (x: number, y: number, w: number, d: number, h = 0, grade?: [number, number], a = 0): Shape => ({ k: 'box', x, y, w, d, h, grade, a })
export const cut = (s: Shape): Shape => ({ ...s, cut: true })
export const Z = (k: ZoneKind, s: Shape, dx?: number, dy?: number): Zone => ({ k, s, dx, dy })
export const bumper = (x: number, y: number, r = 0.35, look?: string): Obj => ({ k: 'bumper', x, y, r, look })
export const post = (x: number, y: number, r = 0.25, look?: string): Obj => ({ k: 'post', x, y, r, look })
export const spin = (x: number, y: number, len: number, n: number, v: number, look?: string, ph = 0): Obj => ({ k: 'spin', x, y, len, n, v, ph, look })
export const slide = (x1: number, y1: number, x2: number, y2: number, len: number, a: number, T: number, look?: string, ph = 0): Obj => ({ k: 'slide', x1, y1, x2, y2, len, a, T, ph, look })
export const gate = (x1: number, y1: number, x2: number, y2: number, T: number, duty: number, ph = 0, look?: string): Obj => ({ k: 'gate', x1, y1, x2, y2, T, duty, ph, look })
export const walker = (look: string, v: number, r: number, p: [number, number][], ph = 0): Obj => ({ k: 'walker', look, v, r, p, ph })
export const boat = (x1: number, y1: number, x2: number, y2: number, w: number, d: number, T: number, ph = 0, h = 0, look?: string): Obj => ({ k: 'boat', x1, y1, x2, y2, w, d, h, T, ph, look })
export const pipe = (x: number, y: number, ox: number, oy: number, dir: number, t = 0.9, keep?: number): Obj => ({ k: 'pipe', x, y, ox, oy, dir, t, keep })
export const loop = (x: number, y: number, dir = 0, r = 0.9, vmin = 5.2): Obj => ({ k: 'loop', x, y, dir, r, vmin })
export const cannon = (x: number, y: number, tx: number, ty: number, sweep = 0.35, T = 3.2, t = 1.1): Obj => ({ k: 'cannon', x, y, tx, ty, sweep, T, t })
export const link = (x: number, y: number, tx: number, ty: number): Obj => ({ k: 'link', x, y, tx, ty })
export const RIGHT = Math.PI / 2, LEFT = -Math.PI / 2, BACK = Math.PI
