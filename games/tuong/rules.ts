import type { LadderTable } from '@arcade/sdk'
/** Mười bậc trình độ: số thế xem tối đa, độ sâu, tỉ lệ đi lỡ tay. */
export const SKILL = [[2500, 1, 0.4], [5000, 2, 0.3], [9000, 2, 0.16], [20000, 3, 0.12], [40000, 3, 0.05], [80000, 4, 0.03], [150000, 5, 0], [240000, 6, 0], [360000, 7, 0], [560000, 9, 0]] as const
export const TABLES: LadderTable[] = [
  { foes: 1, skill: 0, note: 'Mới học đi quân' }, { foes: 1, skill: 0, note: 'Hay quên nhìn Pháo' }, { foes: 1, skill: 0, note: 'Cờ úp cho vui', o: { kind: 'up' } }, { foes: 1, skill: 1, note: 'Thích đổi quân' }, { foes: 1, skill: 1, note: 'Giữ nhà rất chắc' },
  { foes: 1, skill: 1, note: 'Cờ úp, lật là đánh', o: { kind: 'up' } }, { foes: 1, skill: 2, note: 'Đánh nhanh, năm phút mỗi bên', o: { clock: '5' } }, { foes: 1, skill: 2, note: 'Tính trước nhiều nước' }, { foes: 1, skill: 2, note: 'Cờ úp bậc cao', o: { kind: 'up' } }, { foes: 1, skill: 2, note: 'Cao thủ sân đình' },
]
