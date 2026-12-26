/** Con nước, cá, trùm và mười sáu chặng của mùa nước nổi. Khung sông 32 × 18. */
export const W = 32, H = 18
export type Kind = 'linh' | 'ro' | 'sac' | 'loc' | 'tre' | 'tom' | 'cua' | 'luon' | 'tra' | 'vang' | 'rua' | 'dien' | 'oc' | 'ho' | 'sau' | 'luontinh' | 'hochua' | 'rong'
/** v: điểm, hp: sức, s: bơi, r: bán kính, wig: độ lượn, w: độ hay gặp. */
export interface Spec { name: string; v: number; hp: number; s: number; r: number; wig: number; boss?: 1 }
export const FISH: Record<Kind, Spec> = {
  linh: { name: 'Cá linh', v: 2, hp: 1, s: 2.6, r: 0.4, wig: 0.5 },
  ro: { name: 'Cá rô', v: 4, hp: 3, s: 2.2, r: 0.54, wig: 0.7 },
  sac: { name: 'Cá sặc', v: 5, hp: 5, s: 1.9, r: 0.59, wig: 0.6 },
  loc: { name: 'Cá lóc', v: 14, hp: 12, s: 3.6, r: 0.78, wig: 0.4 },
  tre: { name: 'Cá trê', v: 16, hp: 15, s: 2, r: 0.8, wig: 0.9 },
  tom: { name: 'Tôm càng xanh', v: 18, hp: 11, s: 2.3, r: 0.71, wig: 0.3 },
  cua: { name: 'Cua đồng', v: 16, hp: 13, s: 1.5, r: 0.68, wig: 0.2 },
  luon: { name: 'Lươn đồng', v: 26, hp: 20, s: 2.8, r: 0.71, wig: 1.6 },
  tra: { name: 'Cá tra', v: 34, hp: 34, s: 1.7, r: 1.12, wig: 0.4 },
  vang: { name: 'Chép vàng', v: 70, hp: 26, s: 4.2, r: 0.85, wig: 1.1 },
  rua: { name: 'Rùa ngủ gật', v: 24, hp: 24, s: 1.2, r: 1, wig: 0.3 },
  dien: { name: 'Cá trê điện', v: 20, hp: 15, s: 2.4, r: 0.8, wig: 1 },
  oc: { name: 'Ốc nổ', v: 12, hp: 9, s: 1, r: 0.71, wig: 0.2 },
  ho: { name: 'Cá hô', v: 150, hp: 150, s: 1.3, r: 1.6, wig: 0.3 },
  sau: { name: 'Sấu Đầu Đàn', v: 500, hp: 330, s: 1.7, r: 1.9, wig: 0.5, boss: 1 },
  luontinh: { name: 'Lươn Tinh', v: 550, hp: 340, s: 2.3, r: 1.5, wig: 1.6, boss: 1 },
  hochua: { name: 'Hô Trăm Tuổi', v: 600, hp: 400, s: 1.4, r: 2.4, wig: 0.3, boss: 1 },
  rong: { name: 'Chép Hoá Rồng', v: 800, hp: 430, s: 2.4, r: 1.7, wig: 1.2, boss: 1 },
}
export const BOSSES: Kind[] = ['sau', 'luontinh', 'hochua', 'rong']
/** Vật trôi trên mặt nước, chắn đạn. hp 0: không phá được, đạn dội ra. */
export type Drift = 'lucbinh' | 'go' | 'ghe' | 'phao'
export const DRIFT: Record<Drift, { r: number; hp: number; s: number }> = { lucbinh: { r: 1.15, hp: 6, s: 0.7 }, go: { r: 1, hp: 0, s: 0.55 }, ghe: { r: 1.35, hp: 0, s: 1.1 }, phao: { r: 0.8, hp: 10, s: 0.9 } }
export interface Region { id: 'sen' | 'cho' | 'tram' | 'bien'; name: string; drift: Drift; n: number; pool: [Kind, number][] }
export const REGIONS: Region[] = [
  { id: 'sen', name: 'Đồng Sen', drift: 'lucbinh', n: 2, pool: [['linh', 9], ['ro', 8], ['sac', 7], ['loc', 4], ['tre', 3], ['cua', 3], ['tra', 1.5], ['rua', 1], ['oc', 1.4], ['dien', 0.8], ['vang', 0.7], ['ho', 0.4]] },
  { id: 'cho', name: 'Chợ Nổi', drift: 'ghe', n: 2, pool: [['linh', 7], ['ro', 8], ['tra', 4], ['tom', 4], ['loc', 4], ['tre', 3], ['oc', 1.6], ['rua', 1], ['dien', 1], ['vang', 1], ['ho', 0.6]] },
  { id: 'tram', name: 'Rừng Tràm', drift: 'go', n: 3, pool: [['ro', 7], ['sac', 7], ['loc', 6], ['luon', 5], ['tre', 5], ['linh', 5], ['cua', 3], ['dien', 1.6], ['rua', 1], ['oc', 1.6], ['vang', 0.9], ['ho', 0.6]] },
  { id: 'bien', name: 'Cửa Biển', drift: 'phao', n: 3, pool: [['tom', 7], ['cua', 6], ['linh', 7], ['tra', 5], ['luon', 4], ['loc', 4], ['sac', 4], ['dien', 1.6], ['rua', 1.4], ['oc', 1.8], ['vang', 1.2], ['ho', 1]] },
]
/** Mục tiêu của một chặng: gom điểm, bắt đúng loài, giữ bè cá, hạ trùm. */
export type Goal = { t: 'pts'; n: number } | { t: 'kind'; k: Kind; n: number } | { t: 'raft' } | { t: 'boss'; k: Kind }
export interface Stage { reg: number; time: number; goal: Goal }
const S = (reg: number, time: number, goal: Goal): Stage => ({ reg, time, goal })
export const STAGES: Stage[] = [
  S(0, 80, { t: 'pts', n: 420 }), S(0, 80, { t: 'kind', k: 'ro', n: 16 }), S(0, 60, { t: 'raft' }), S(0, 120, { t: 'boss', k: 'sau' }),
  S(1, 80, { t: 'pts', n: 560 }), S(1, 80, { t: 'kind', k: 'tom', n: 11 }), S(1, 65, { t: 'raft' }), S(1, 120, { t: 'boss', k: 'hochua' }),
  S(2, 80, { t: 'kind', k: 'luon', n: 11 }), S(2, 80, { t: 'pts', n: 700 }), S(2, 70, { t: 'raft' }), S(2, 125, { t: 'boss', k: 'luontinh' }),
  S(3, 80, { t: 'pts', n: 820 }), S(3, 80, { t: 'kind', k: 'cua', n: 18 }), S(3, 75, { t: 'raft' }), S(3, 140, { t: 'boss', k: 'rong' }),
]
/** Ba cỡ lưới: sức, hao đạn, bán kính bung. */
export const NETS = [{ d: 1, c: 1, r: 0.75 }, { d: 2.3, c: 2.6, r: 1.05 }, { d: 4.4, c: 5.5, r: 1.45 }]
export const AMMO = 60, SPEAR_CD = 6, BAIT_CD = 13, SHOT = 21
/** Chỗ neo xuồng: bốn chiếc đầu ở bờ dưới, bốn chiếc sau ở bờ trên. */
export const seatOf = (i: number, n: number) => { const up = i >= 4, k = up ? n - 4 : Math.min(4, n), j = up ? i - 4 : i; return { x: (W * (j + 0.5)) / k, y: up ? 0.35 : H - 0.35, up } }
