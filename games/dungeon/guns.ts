import type { BulName } from './pat'
/** Vũ khí: đồ chơi, đồ bếp, đồ trong truyện cổ. Số liệu quyết định cách bắn, xem arms.ts. */
export type Elem = '' | 'fire' | 'ice' | 'shock' | 'bane' | 'wet'
export type GunKind = 'shot' | 'charge' | 'beam' | 'flame' | 'lob' | 'mine' | 'boomer' | 'chain' | 'sweep' | 'thrust' | 'slam' | 'summon' | 'home' | 'rail' | 'hole' | 'top' | 'pulse' | 'wind'
export type Hold = 'one' | 'two' | 'bow' | 'blade' | 'pole' | 'wand' | 'shoulder'
export interface Gun {
  id: string; name: string; note: string; q: number; k: GunKind; hold: Hold
  /** Năng lượng mỗi phát, giây giữa hai phát, sát thương mỗi viên. */ e: number; r: number; d: number
  b?: BulName; n?: number; arc?: number; jit?: number; gap?: number; sp?: number; acc?: number; w?: number; life?: number
  pierce?: number; bounce?: number; boom?: number; el?: Elem; crit?: number; /** Giây gồng đầy. */ chg?: number; /** Tầm đánh gần, tia, hay khoảng ném. */ reach?: number; push?: number; split?: number; ghost?: boolean; grow?: number; kick?: number; snd: string
  /** Chỗ tay trước nắm, tính theo nòng. */ fore?: number; len?: number
}
const g = (id: string, name: string, note: string, q: number, k: GunKind, hold: Hold, e: number, r: number, d: number, snd: string, o: Partial<Gun> = {}): Gun => ({ id, name, note, q, k, hold, e, r, d, snd, ...o })
export const GUNS: Gun[] = [
  // Trắng: đồ có sẵn trong nhà, không tốn năng lượng
  g('ong', 'Ống Thụt', 'Bắn hạt cơm nguội, đều tay, không tốn năng lượng', 0, 'shot', 'one', 0, 0.26, 5, 'pistol', { b: 'pea', sp: 19, jit: 0.04, life: 0.75, kick: 0.5, len: 0.6 }),
  g('na', 'Ná Thun', 'Giữ để kéo căng, thả ra bắn sỏi; căng hết cỡ thì xuyên', 0, 'charge', 'bow', 0, 0.22, 11, 'bow', { b: 'stone', sp: 20, chg: 0.65, life: 0.9, kick: 0.4 }),
  g('choi', 'Chổi Đót', 'Quét một vòng rộng, hất đạn quái bay đi', 0, 'sweep', 'pole', 0, 0.48, 11, 'swish', { arc: 2.7, reach: 2.7, push: 6 }),
  g('ghe', 'Ghế Nhựa Đỏ', 'Phang một cú choáng váng', 0, 'slam', 'blade', 0, 0.75, 20, 'hit', { reach: 2.1, boom: 1.5, push: 8 }),
  // Lục
  g('bap', 'Súng Bắp Rang', 'Nổ bung bảy hạt, càng gần càng đau', 1, 'shot', 'two', 2, 0.62, 5, 'shotgun', { b: 'corn', n: 7, arc: 0.55, jit: 0.12, sp: 19, acc: -26, life: 0.5, kick: 1.3, fore: 0.34, len: 0.8 }),
  g('may', 'Máy Khâu Bà Nội', 'Kim bay rào rào, bắn càng lâu càng toé', 1, 'shot', 'two', 1, 0.085, 3.4, 'smg', { b: 'needle', sp: 24, jit: 0.13, life: 0.6, kick: 0.3, fore: 0.3, len: 0.7 }),
  g('cao', 'Cào Cào Lá', 'Đạn lá dừa nảy tường ba lần', 1, 'shot', 'one', 1, 0.27, 7, 'boing', { b: 'hop', sp: 15, bounce: 3, life: 1.6, kick: 0.5, len: 0.6 }),
  g('dua', 'Đũa Bếp Đôi', 'Hai chiếc song song, xuyên một kẻ', 1, 'shot', 'one', 1, 0.3, 7, 'arrow', { b: 'stick', n: 2, arc: 0.07, sp: 23, pierce: 1, life: 0.7, kick: 0.5, len: 0.6 }),
  g('cung', 'Cung Trúc', 'Giữ để giương, mũi tên xuyên hết hàng', 1, 'charge', 'bow', 1, 0.2, 20, 'bow', { b: 'arrow', sp: 28, chg: 0.8, pierce: 9, life: 0.8, kick: 0.5 }),
  g('giao', 'Giáo Tre', 'Đâm xa thẳng tắp, nhanh tay', 1, 'thrust', 'pole', 0, 0.36, 13, 'stab', { reach: 3.8, push: 4, crit: 0.1 }),
  g('dep', 'Dép Tổ Ong', 'Ném đi rồi tự bay về, trúng cả hai lượt', 1, 'boomer', 'wand', 1, 0.55, 10, 'swish', { sp: 17, reach: 7.5, kick: 0.6 }),
  g('quat', 'Quạt Mo', 'Quạt một cơn gió thổi bay cả quái lẫn đạn', 1, 'wind', 'blade', 1, 0.6, 9, 'swish', { reach: 5, arc: 1.1, push: 14 }),
  g('nuoc', 'Súng Nước', 'Tia nước đẩy lùi, làm ướt quái cho đồng đội giật điện', 1, 'shot', 'two', 1, 0.09, 2.8, 'splash', { b: 'water', sp: 17, jit: 0.06, life: 0.55, el: 'wet', push: 2.2, fore: 0.3, len: 0.7 }),
  g('khoai', 'Khoai Nướng', 'Ném củ khoai nóng, nổ và cháy lan', 1, 'lob', 'wand', 2, 0.75, 16, 'fire', { reach: 8, boom: 2.1, el: 'fire', kick: 0.6 }),
  // Lam
  g('ot', 'Ớt Hiểm', 'Phun lửa liên tục ở tầm gần', 2, 'flame', 'two', 1, 0.075, 3.2, 'flame', { b: 'flame', sp: 13, acc: -11, jit: 0.24, life: 0.48, pierce: 3, el: 'fire', kick: 0.15, fore: 0.3, len: 0.75 }),
  g('kem', 'Súng Kem Que', 'Ba que kem làm chậm rồi đóng băng', 2, 'shot', 'two', 2, 0.42, 7, 'ice', { b: 'ice', n: 3, arc: 0.24, sp: 17, life: 0.75, el: 'ice', kick: 0.6, fore: 0.3, len: 0.7 }),
  g('bong', 'Súng Bong Bóng', 'Bong bóng trôi chậm, tự tìm quái, vỡ là nổ', 2, 'home', 'two', 2, 0.28, 10, 'gulp', { sp: 5.5, w: 3, life: 3, boom: 1.2, kick: 0.2, fore: 0.3, len: 0.7 }),
  g('set', 'Cột Thu Lôi', 'Sét nhảy qua bốn con quái, ướt thì đau gấp rưỡi', 2, 'chain', 'wand', 2, 0.42, 10, 'zap', { n: 4, reach: 8.5, el: 'shock', kick: 0.5, len: 0.9 }),
  g('rieng', 'Mìn Sầu Riêng', 'Đặt xuống đất, quái tới gần là gai bung', 2, 'mine', 'wand', 3, 0.6, 14, 'drop', { n: 12, boom: 2, b: 'spike', sp: 14, life: 0.45 }),
  g('ongm', 'Tổ Ong Cầm Tay', 'Thả ong vò vẽ đuổi theo quái, chích có độc', 2, 'home', 'two', 2, 0.24, 6.5, 'mag', { sp: 10, w: 9, life: 2.2, el: 'bane', kick: 0.2, fore: 0.3, len: 0.7 }),
  g('thuoc', 'Thước Gỗ Lim', 'Một phát xuyên suốt cả phòng', 2, 'rail', 'two', 4, 0.95, 42, 'sniper', { reach: 30, crit: 0.2, kick: 1.6, fore: 0.42, len: 1.1 }),
  g('kiem', 'Kiếm Gỗ', 'Ba nhát liên hoàn, nhát cuối chém rộng', 2, 'sweep', 'blade', 0, 0.27, 12, 'slash', { arc: 1.9, reach: 2.6, push: 4, crit: 0.08 }),
  g('riu', 'Rìu Bổ Củi', 'Giữ để vung, bổ xuống nứt đất', 2, 'slam', 'pole', 0, 0.62, 26, 'quake', { chg: 0.7, reach: 2.4, boom: 2.4, push: 9 }),
  g('phi', 'Phi Tiêu Lá Dứa', 'Ba phi tiêu, hay chí mạng', 2, 'shot', 'wand', 1, 0.34, 7, 'stab', { b: 'leaf', n: 3, arc: 0.34, sp: 21, life: 0.65, crit: 0.25, pierce: 1, kick: 0.4 }),
  g('quay', 'Con Quay', 'Quay tít trên đất, dội tường, húc ai trúng nấy', 2, 'top', 'wand', 3, 0.8, 8, 'spin', { sp: 9, life: 4.5 }),
  g('ken', 'Kèn Lá', 'Sóng âm to dần, đi xuyên tường', 2, 'shot', 'wand', 2, 0.5, 13, 'boost', { b: 'arc', sp: 12, life: 0.85, pierce: 99, ghost: true, push: 5, kick: 0.4 }),
  g('trong', 'Trống Cơm', 'Mỗi tiếng trống đẩy lùi mọi thứ quanh mình, xoá đạn', 2, 'pulse', 'wand', 3, 0.7, 15, 'hit', { reach: 3.6, push: 10 }),
  g('mam', 'Hũ Mắm Tôm', 'Ném vỡ thành vũng độc, quái đứng trong là ngất ngư', 2, 'lob', 'wand', 3, 0.85, 12, 'splat', { reach: 8.5, boom: 2.4, el: 'bane', kick: 0.5 }),
  // Tím
  g('lup', 'Kính Lúp Nắng', 'Tia nắng hội tụ, chiếu một chỗ càng lâu càng cháy', 3, 'beam', 'wand', 1, 0.1, 4.4, 'saw', { reach: 11, el: 'fire', grow: 2.4, len: 0.6 }),
  g('phao', 'Pháo Thăng Thiên', 'Tự đuổi mục tiêu, nổ một góc phòng', 3, 'home', 'shoulder', 4, 0.8, 32, 'launch', { sp: 13, w: 4.5, life: 2, boom: 2.6, kick: 1.5, fore: 0.3, len: 1 }),
  g('coi', 'Cối Giã Gạo', 'Phóng một chùm ba quả, rơi lộp bộp', 3, 'lob', 'shoulder', 5, 0.95, 19, 'cannon', { n: 3, arc: 0.4, reach: 10, boom: 2, kick: 1.6, fore: 0.3, len: 0.9 }),
  g('cauv', 'Cầu Vồng Bảy Sắc', 'Trúng quái thì tách thành năm tia nhỏ', 3, 'shot', 'wand', 3, 0.4, 13, 'magic', { b: 'rainbow', sp: 18, split: 5, life: 0.8, kick: 0.5, len: 0.7 }),
  g('bi', 'Súng Bi Ve', 'Nảy tám lần, mỗi lần nảy đau thêm', 3, 'shot', 'two', 2, 0.24, 8, 'ball', { b: 'marble', sp: 17, bounce: 8, grow: 0.22, life: 3, kick: 0.5, fore: 0.3, len: 0.75 }),
  g('but', 'Bút Lông Ông Đồ', 'Nét mực uốn lượn xuyên qua quái', 3, 'shot', 'wand', 2, 0.28, 7, 'swish', { b: 'ink', n: 2, arc: 0.02, sp: 14, w: 1.1, life: 1.05, pierce: 4, kick: 0.3, len: 0.8 }),
  g('phan', 'Hộp Phấn Bảng', 'Phấn bay ra lơ lửng rồi đồng loạt lao vào quái', 3, 'shot', 'wand', 3, 0.6, 7, 'stone', { b: 'chalk', n: 6, arc: 4, sp: 9, life: 1.9, kick: 0.3 }),
  g('vit', 'Vịt Cao Su', 'Nảy tưng tưng, kêu chít chít, rồi nổ', 3, 'lob', 'wand', 3, 0.7, 25, 'boing', { reach: 6, boom: 2.4, bounce: 3, kick: 0.5 }),
  g('ga', 'Gà Trống Gọi Nắng', 'Thả một con gà hăng máu chạy đi mổ quái', 3, 'summon', 'wand', 5, 1.1, 13, 'crowd', { n: 1, life: 7 }),
  g('den', 'Đèn Kéo Quân', 'Đặt đèn tự xoay bắn quanh trong mười giây', 3, 'summon', 'wand', 7, 1.6, 6, 'rack', { n: 2, life: 10 }),
  g('dieu', 'Diều Sáo', 'Con diều bay vòng quanh mình, chém quái và cản đạn', 3, 'summon', 'wand', 4, 1, 9, 'swish', { n: 3, life: 8 }),
  g('trang', 'Song Đao Trăng', 'Chém gần, mỗi nhát phóng một vầng trăng', 3, 'sweep', 'blade', 1, 0.3, 14, 'slash', { arc: 1.8, reach: 2.4, b: 'moon', sp: 16, life: 0.55, pierce: 3, push: 4, crit: 0.1 }),
  g('remote', 'Điều Khiển Ti Vi', 'Bấm một phát, đạn quái trước mặt tắt ngóm', 3, 'wind', 'wand', 3, 0.55, 14, 'beep', { reach: 6.5, arc: 1.3, push: 1, grow: 1 }),
  // Cam: đồ trong truyện cổ
  g('chum', 'Chum Không Đáy', 'Hút quái vào một chỗ rồi nổ tung', 4, 'hole', 'shoulder', 8, 1.7, 40, 'dark', { reach: 8, boom: 3.6, kick: 0.8, fore: 0.3, len: 0.8 }),
  g('lan', 'Đầu Lân Phun Lửa', 'Năm luồng lửa xoè như tua lân', 4, 'flame', 'shoulder', 3, 0.16, 6.5, 'flame', { b: 'flame', n: 5, arc: 0.75, sp: 16, acc: -13, life: 0.62, pierce: 4, el: 'fire', kick: 0.3, fore: 0.3, len: 0.7 }),
  g('gay', 'Tre Trăm Đốt', 'Đánh trúng thì gậy mọc thêm đốt, dài mãi', 4, 'sweep', 'pole', 0, 0.36, 21, 'swish', { arc: 2.2, reach: 2.6, grow: 0.22, push: 6, crit: 0.1 }),
  g('nieu', 'Niêu Cơm Thần', 'Gọi ba cục cơm nắm đánh hộ, cơm vỡ thì hồi máu', 4, 'summon', 'wand', 9, 2, 11, 'pot', { n: 4, life: 12 }),
  g('dan', 'Đàn Thạch Sanh', 'Nốt nhạc bay lượn, quái nghe xong đánh lẫn nhau', 4, 'shot', 'two', 3, 0.34, 12, 'bell', { b: 'note', n: 3, arc: 0.5, sp: 12, w: 0.8, life: 1.3, pierce: 2, crit: 0.1, kick: 0.2, fore: 0.35, len: 0.8 }),
  g('ca', 'Cá Chép Vượt Vũ Môn', 'Cá phóng ra, xuyên quái, đuổi mồi, để lại vệt nước', 4, 'home', 'shoulder', 5, 0.75, 27, 'splash', { sp: 12, w: 6, life: 2.4, pierce: 6, el: 'wet', kick: 1, fore: 0.3, len: 0.9 }),
  // Đỏ: thần khí
  g('no', 'Nỏ Thần Cổ Loa', 'Ba loạt, mỗi loạt bảy mũi tên đồng', 5, 'shot', 'two', 5, 0.7, 11, 'cannon', { b: 'bolt', n: 7, arc: 0.5, sp: 27, pierce: 2, life: 0.7, kick: 1.2, fore: 0.4, len: 1, split: -3 }),
  g('guom', 'Gươm Thuận Thiên', 'Chém ra sóng nước hồ, xuyên cả phòng', 5, 'sweep', 'blade', 1, 0.34, 26, 'slash', { arc: 2.3, reach: 3, b: 'arc', sp: 17, life: 0.9, pierce: 99, ghost: true, push: 7, crit: 0.15 }),
  g('trongd', 'Trống Đồng Ngọc Lũ', 'Tiếng trống gọi mười hai cánh chim Lạc', 5, 'pulse', 'shoulder', 6, 0.8, 24, 'bell', { reach: 4.6, push: 12, n: 12, b: 'paw', sp: 13, life: 0.8, pierce: 3, len: 0.6 }),
  g('mua', 'Hòn Ngọc Gọi Mưa', 'Mưa sét trút xuống đầu từng con quái', 5, 'chain', 'wand', 5, 0.75, 27, 'thunder', { n: 6, reach: 12, el: 'shock', grow: 1, len: 0.6 }),
]
export const GI = Object.fromEntries(GUNS.map((q, i) => [q.id, i])) as Record<string, number>
export const RARE = ['#e8e4d8', '#6fe06a', '#5ab4ff', '#c88aff', '#ffa63a', '#ff5a5a'], RARE_NAME = ['Mộc', 'Thường', 'Tốt', 'Quý', 'Cổ Tích', 'Thần Khí']
/** Súng có thể mang theo từ đầu: [mã, hạt sen]. */
export const STARTERS: [string, number][] = [['ong', 0], ['na', 0], ['choi', 0], ['dua', 60], ['bap', 90], ['giao', 90], ['dep', 120], ['nuoc', 120], ['cung', 150], ['may', 180], ['kem', 260], ['kiem', 260]]
/** Ghép ở lò rèn: hai món thành một. */
export const FUSE: [string, string, string][] = [
  ['ong', 'may', 'bi'], ['na', 'cung', 'no'], ['choi', 'giao', 'gay'], ['nuoc', 'dep', 'ca'], ['ot', 'khoai', 'lan'], ['kiem', 'quat', 'trang'], ['trang', 'nuoc', 'guom'], ['set', 'nuoc', 'mua'], ['trong', 'ken', 'trongd'],
  ['phao', 'bap', 'coi'], ['kem', 'cao', 'cauv'], ['mam', 'bong', 'chum'], ['ga', 'khoai', 'nieu'], ['but', 'ken', 'dan'], ['ongm', 'quay', 'dieu'], ['dua', 'thuoc', 'phan'],
]
export const FUSE_COST = 20
export const fuseOf = (a: number, b: number) => { const p = GUNS[a]?.id, q = GUNS[b]?.id, f = FUSE.find(([x, y]) => (x === p && y === q) || (x === q && y === p)); return f ? GI[f[2]] : -1 }
export const MAX_LV = 3
/** Sát thương theo số sao đã nâng. */
export const lvMul = (lv: number) => 1 + lv * 0.24
export const isMelee = (q: Gun) => q.k === 'sweep' || q.k === 'thrust' || q.k === 'slam'
/** Sát thương mỗi giây ước lượng, để so hai món. */
export const dps = (i: number, lv: number) => { const q = GUNS[i]; let v = (q.d * (q.k === 'shot' || q.k === 'flame' || (q.k === 'lob' && q.n) ? q.n ?? 1 : 1)) / (q.r + (q.chg ?? 0)); if (q.k === 'chain') v *= 1.6; if (q.k === 'charge') v *= 1.7; if (q.k === 'slam') v *= 1.5; if (q.k === 'mine') v *= 3; if (q.k === 'summon') v = q.d * 3.2; if (q.k === 'beam') v *= 1.5; if (q.k === 'top') v = 34; if (q.split && q.split < 0) v *= 2.6; return Math.round(v * lvMul(lv)) }
