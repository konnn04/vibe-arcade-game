import type { Wp } from './sim'
export interface Cls { name: string; desc: string; sp: string; spd: string; arm: Wp; hp: number; cd: number; dmg: number; v: number; n?: number; spread?: number; life?: number; boom?: number; g?: number; pierce?: boolean; melee?: number; kick?: number; col: string }
export const CLS: Cls[] = [
  { name: 'Xạ Thủ Đậu', desc: 'Bắn liên thanh, dễ dùng', sp: 'Bom dưa', spd: 'Ném một trái dưa nổ rất to', arm: 'smg', hp: 3, cd: 0.1, dmg: 1, v: 24, spread: 0.06, kick: 0.4, col: '#8af07a' },
  { name: 'Thợ Nổ Bắp', desc: 'Áp sát thì quét sạch cả nhóm', sp: 'Rang bắp', spd: 'Tung mười hạt bắp nổ lách tách', arm: 'shotgun', hp: 4, cd: 0.52, dmg: 1.1, v: 24, n: 7, spread: 0.26, life: 0.34, kick: 5, col: '#ffd23f' },
  { name: 'Pháo Thủ Dưa', desc: 'Phá công trình nhanh nhất', sp: 'Mưa dưa', spd: 'Gọi tám trái dưa rơi phía trước', arm: 'rocket', hp: 3, cd: 0.72, dmg: 4.5, v: 17, boom: 2, kick: 4, col: '#5ac05a' },
  { name: 'Kiếm Khách', desc: 'Chém đạn bật ngược, máu dày', sp: 'Lao chém', spd: 'Xuyên thẳng qua mọi bức tường', arm: 'sword', hp: 5, cd: 0.27, dmg: 3.2, v: 0, melee: 2, col: '#e8b06a' },
  { name: 'Kỹ Sư Tia', desc: 'Một phát xuyên cả hàng', sp: 'Tia hồng', spd: 'Quét chùm tia cắt đôi đất đá', arm: 'rail', hp: 3, cd: 0.78, dmg: 6, v: 60, pierce: true, kick: 5, col: '#ff6ad8' },
  { name: 'Thợ Lò Trứng', desc: 'Bắn vòng cung qua đầu vật cản', sp: 'Ụ trứng', spd: 'Đặt một ụ súng bạn trong 15 giây', arm: 'nade', hp: 4, cd: 0.48, dmg: 3, v: 15, g: 24, boom: 1.7, col: '#ffe27a' },
]
export type Perk = 'dmg' | 'rate' | 'hp' | 'jump' | 'spec' | 'regen' | 'blast' | 'pet' | 'swift' | 'thorn'
export const PERKS: Record<Perk, [string, string]> = {
  dmg: ['Đạn nặng', 'Sát thương tăng 25%'], rate: ['Tay nhanh', 'Tốc độ đánh tăng 20%'], hp: ['Áo dày', 'Thêm một tim'], jump: ['Giày lò xo', 'Thêm một lần nhảy trên không'], spec: ['Túi to', 'Mang thêm một lượt chiêu'],
  regen: ['Cơm nắm', 'Hồi một tim mỗi khi cứu bạn'], blast: ['Thuốc nổ xịn', 'Vụ nổ rộng thêm 25%'], pet: ['Ruồi hộ tống', 'Một chú ruồi bay theo bắn phụ'], swift: ['Chân chạy', 'Chạy nhanh hơn 12%'], thorn: ['Áo gai', 'Bị đánh thì nổ ngược lại'],
}
