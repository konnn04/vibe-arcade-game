import type { Save } from '@arcade/sdk'
/** Đồ mặc: mở bằng xu tích luỹ (xu) hoặc số vương miện đã giành (vm). Không tiêu xu, đủ mốc là dùng được. */
export interface Item { name: string; xu?: number; vm?: number }
export const HATS: Item[] = [{ name: 'Đầu trần' }, { name: 'Nón lá' }, { name: 'Khăn rằn', xu: 40 }, { name: 'Vòng hoa sen', xu: 120 }, { name: 'Nón quai thao', xu: 250 }, { name: 'Đầu lân', xu: 450 }, { name: 'Vương miện', vm: 1 }]
export const SUITS: Item[] = [{ name: 'Đồ thường' }, { name: 'Áo phao', xu: 70 }, { name: 'Áo bà ba', xu: 180 }, { name: 'Yếm đào', xu: 320 }, { name: 'Áo choàng quán quân', vm: 3 }]
export const PATS: Item[] = [{ name: 'Vải trơn' }, { name: 'Sọc ngang', xu: 60 }, { name: 'Chấm bi', xu: 150 }, { name: 'Ca rô', xu: 300 }, { name: 'Vảy rồng', vm: 2 }]
export const SLOTS = [HATS, SUITS, PATS]
/** Một bộ đồ gói trong một số: mũ + 10 × áo + 100 × hoạ tiết. */
export const parts = (w: number) => [w % 10, Math.floor(w / 10) % 10, Math.floor(w / 100) % 10]
export const pack = (v: number[]) => v[0] + v[1] * 10 + v[2] * 100
export const open = (it: Item, xu: number, vm: number) => (it.vm ? vm >= it.vm : xu >= (it.xu ?? 0))
export const allowed = (w: number, xu: number, vm: number) => Number.isInteger(w) && w >= 0 && w < 1000 && parts(w).every((n, i) => !!SLOTS[i][n] && open(SLOTS[i][n], xu, vm))
/** Lưu theo tên người chơi để đổi điện thoại vẫn còn đồ. */
export const keys = (name: string) => { const n = name.trim().toLowerCase(); return { xu: 'xu:' + n, vm: 'vm:' + n, wr: 'do:' + n } }
export const load = (s: Save, name: string) => { const k = keys(name), xu = Number(s[k.xu]) || 0, vm = Number(s[k.vm]) || 0, wr = Number(s[k.wr] ?? 1); return { xu, vm, wr: allowed(wr, xu, vm) ? wr : 1 } }
