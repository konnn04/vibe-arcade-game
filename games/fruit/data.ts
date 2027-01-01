/** Khung chơi: y từ -1 (mép dưới) tới 1, x từ -ASP tới ASP. */
export const ASP = 1.72
export type Kind = 'tao' | 'cam' | 'xoai' | 'long' | 'dua' | 'thom' | 'chanh' | 'dh' | 'sr' | 'vua' | 'bom' | 'da' | 'vang' | 'phao'
export interface Def {
  name: string; /** Bán kính trong khung chơi. */ r: number; p: number; hp?: number; /** Món đặc biệt, rơi mất cũng không sao. */ gift?: boolean
  skin: string; skin2?: string; juice: string; /** Các vòng trên mặt cắt: tỉ lệ bán kính, màu. */ flesh: [number, string][]; seeds?: [number, string, number]; shape?: [number, number, number]
}
export const FRUIT: Record<Kind, Def> = {
  tao: { name: 'Táo', r: 0.135, p: 10, skin: '#d8282a', juice: '#fff0b8', flesh: [[1, '#d8282a'], [0.92, '#fff6d8']], seeds: [3, '#5a3018', 0.22] },
  cam: { name: 'Cam', r: 0.135, p: 10, skin: '#ff8a1e', juice: '#ffb03a', flesh: [[1, '#ff8a1e'], [0.93, '#fff0c8'], [0.84, '#ffa63a']], seeds: [8, '#fff0c8', 0.46] },
  xoai: { name: 'Xoài', r: 0.145, p: 10, skin: '#ffc02e', skin2: '#f59a2a', juice: '#ffc83a', flesh: [[1, '#f5a82a'], [0.93, '#ffcf4a'], [0.42, '#f0e0a8']], shape: [0.86, 1.22, 0.86] },
  long: { name: 'Thanh long', r: 0.16, p: 15, skin: '#e8307a', juice: '#ffe0ee', flesh: [[1, '#e8307a'], [0.9, '#ffffff']], seeds: [26, '#2a2030', 0.6], shape: [0.9, 1.15, 0.9] },
  dua: { name: 'Dừa', r: 0.17, p: 30, hp: 2, skin: '#6a4226', skin2: '#7c5030', juice: '#eefaff', flesh: [[1, '#6a4226'], [0.9, '#ffffff'], [0.7, '#dceef2']] },
  thom: { name: 'Thơm', r: 0.17, p: 15, skin: '#e0952a', skin2: '#c87a1e', juice: '#ffe04a', flesh: [[1, '#c87a1e'], [0.9, '#ffe04a'], [0.25, '#f5c832']], shape: [0.82, 1.2, 0.82] },
  chanh: { name: 'Chanh', r: 0.1, p: 25, skin: '#5ab82e', juice: '#d8ff6a', flesh: [[1, '#5ab82e'], [0.9, '#f4ffd8'], [0.8, '#b8e85a']], seeds: [8, '#f4ffd8', 0.44], shape: [1, 1.12, 1] },
  dh: { name: 'Dưa hấu', r: 0.215, p: 10, skin: '#2f8a3a', skin2: '#1c5a28', juice: '#ff4a4a', flesh: [[1, '#1c5a28'], [0.95, '#eaffd8'], [0.87, '#f23c42']], seeds: [14, '#2a1418', 0.56], shape: [1, 1.1, 1] },
  sr: { name: 'Sầu riêng', r: 0.21, p: 60, hp: 3, skin: '#8a9a34', juice: '#fff0a0', flesh: [[1, '#6a7a28'], [0.86, '#fdf8dc'], [0.6, '#ffe07a']], shape: [0.95, 1.1, 0.95] },
  vua: { name: 'Sầu Riêng Vua', r: 0.4, p: 100, hp: 10, skin: '#a8a02e', juice: '#ffe86a', flesh: [[1, '#6a7a28'], [0.86, '#fdf8dc'], [0.6, '#ffd84a']], shape: [0.95, 1.08, 0.95] },
  bom: { name: 'Bom', r: 0.14, p: -40, skin: '#26222e', juice: '#ffb03a', flesh: [] },
  da: { name: 'Xoài đá', r: 0.145, p: 20, gift: true, skin: '#7ad8ff', skin2: '#c8f2ff', juice: '#c8f2ff', flesh: [[1, '#4ab0e8'], [0.9, '#e8fbff']], shape: [0.86, 1.22, 0.86] },
  vang: { name: 'Cam vàng', r: 0.135, p: 30, gift: true, skin: '#ffd23f', skin2: '#fff0a0', juice: '#fff0a0', flesh: [[1, '#e8a81e'], [0.9, '#fff6c8'], [0.8, '#ffd23f']] },
  phao: { name: 'Táo pháo', r: 0.135, p: 20, gift: true, skin: '#ff3a8a', skin2: '#ffe04a', juice: '#ff8ac0', flesh: [[1, '#ff3a8a'], [0.9, '#ffe0f0']] },
}
export const COMMON: [Kind, number][] = [['tao', 10], ['cam', 10], ['xoai', 9], ['dh', 9], ['long', 7], ['thom', 7], ['chanh', 5], ['dua', 4], ['sr', 2]]
/** Thưởng chém nhiều trái trong một nhát. */
export const comboPts = (n: number) => (n < 3 ? 0 : (5 * n * (n - 1)) / 2)
