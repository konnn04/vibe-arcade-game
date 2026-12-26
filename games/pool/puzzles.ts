/** Thế bi: một đội cùng dọn bàn trong số cú có hạn. Toạ độ mét, gốc ở giữa bàn. */
export interface Puzzle {
  name: string
  cue: [number, number]
  /** Bi 1 đến 7 phải ăn hết; bi 8 trở lên là bi cản, rơi lỗ thì bị phạt. */
  balls: [number, number, number][]
  par: number
  /** Phải ăn từ số nhỏ tới số lớn. */
  order?: boolean
  /** Cú cuối bi cái phải dừng trong vòng này: x, z, bán kính. */
  ring?: [number, number, number]
  /** Chỉ tính khi bi cái hoặc bi mục tiêu có chạm băng trước lúc rơi lỗ. */
  bank?: boolean
}
export const PUZZLES: Puzzle[] = [
  { name: 'Cú mở màn', cue: [0.2, 0.1], balls: [[1, 0.8, 0.4]], par: 1 },
  { name: 'Hai góc xa', cue: [0, 0], balls: [[1, -0.9, -0.32], [2, 0.9, 0.36]], par: 2 },
  { name: 'Lỗ giữa', cue: [-0.35, 0.05], balls: [[1, 0.02, 0.44], [2, 0.86, 0.06]], par: 2 },
  { name: 'Ba phương', cue: [0, 0], balls: [[1, -1, 0.42], [2, 1, 0.42], [3, 1, -0.42]], par: 3 },
  { name: 'Hàng ngang', cue: [0, 0.42], balls: [[1, -0.6, 0], [2, -0.2, 0], [3, 0.2, 0], [4, 0.6, 0]], par: 4 },
  { name: 'Sát băng', cue: [-0.2, -0.2], balls: [[1, 0.6, 0.6], [2, -0.7, -0.6], [3, 1.23, 0.1]], par: 3 },

  { name: 'Vướng một viên', cue: [-0.6, 0], balls: [[1, 0.9, 0.34], [9, 0.15, 0.17]], par: 2 },
  { name: 'Cổng hẹp', cue: [-0.9, 0], balls: [[1, 0.7, 0], [2, 1.05, -0.4], [9, -0.1, 0.07], [10, -0.1, -0.07]], par: 2 },
  { name: 'Bi đen giữ lỗ', cue: [0, 0.2], balls: [[1, 0.8, 0.3], [2, 0.8, -0.3], [8, 1.17, 0.54]], par: 2 },
  { name: 'Vườn cọc', cue: [-1, 0.3], balls: [[1, 0.9, 0.35], [2, 0.4, -0.4], [3, -0.5, -0.35], [9, 0, 0], [10, 0.4, 0.1], [11, -0.4, 0.1], [12, 0.75, -0.1]], par: 3 },
  { name: 'Hai lính gác', cue: [0.6, 0], balls: [[1, -0.95, 0.38], [2, -0.95, -0.38], [3, -0.6, 0], [8, -0.75, 0.12], [9, -0.75, -0.12]], par: 3 },
  { name: 'Khu phố đông', cue: [0, -0.45], balls: [[1, -0.7, 0.3], [2, -0.35, 0.3], [3, 0.35, 0.3], [4, 0.7, 0.3], [9, -0.52, 0.1], [10, 0, 0.12], [11, 0.52, 0.1]], par: 4 },

  { name: 'Đếm một hai', cue: [0.1, 0.1], balls: [[1, 0.7, -0.35], [2, -0.7, 0.35]], par: 2, order: true },
  { name: 'Đếm tới ba', cue: [0.6, 0.2], balls: [[1, 1, -0.3], [2, 0.3, -0.4], [3, -0.7, -0.4]], par: 3, order: true },
  { name: 'Thang cuốn', cue: [-1, 0], balls: [[1, -0.7, 0.4], [2, -0.25, 0.42], [3, 0.3, 0.4], [4, 0.85, 0.36]], par: 4, order: true },
  { name: 'Vòng quanh bàn', cue: [0, 0], balls: [[1, 0.9, 0.35], [2, 0.9, -0.35], [3, 0, -0.42], [4, -0.9, -0.35], [5, -0.9, 0.35]], par: 5, order: true },

  { name: 'Đậu xe', cue: [-0.2, 0], balls: [[1, 0.8, 0.38]], par: 1, ring: [0.5, 0.2, 0.3] },
  { name: 'Lùi về nhà', cue: [0, 0], balls: [[1, 0.45, 0.225]], par: 1, ring: [0, 0, 0.32] },
  { name: 'Đậu giữa bàn', cue: [0.7, 0.3], balls: [[1, 1, -0.3], [2, 0.3, 0.45]], par: 2, ring: [0, 0, 0.26] },
  { name: 'Ga cuối', cue: [-0.6, 0.2], balls: [[1, -0.95, -0.3], [2, 0.1, -0.45], [3, 0.95, 0.3]], par: 3, order: true, ring: [0.6, 0, 0.3] },

  { name: 'Mượn băng', cue: [-0.3, 0.35], balls: [[1, 0.35, -0.3]], par: 1, bank: true },
  { name: 'Đi đường vòng', cue: [-0.7, -0.35], balls: [[1, 0.95, -0.4], [9, 0.1, -0.38]], par: 1, bank: true },
  { name: 'Hai lần mượn băng', cue: [0, 0], balls: [[1, 0.5, 0.35], [2, -0.6, -0.3]], par: 2, bank: true },
  { name: 'Bậc thầy', cue: [0, 0], balls: [[1, 0.75, 0.3], [2, 0.95, -0.35], [3, -0.05, -0.4], [4, -0.9, -0.3], [5, -0.8, 0.4], [8, 0.4, 0], [9, -0.4, 0]], par: 5, order: true, ring: [0, 0, 0.35] },
]
export const slack = (p: Puzzle) => Math.max(2, p.par)
export const starsOf = (p: Puzzle, used: number) => (used <= p.par ? 3 : used <= p.par + Math.ceil(slack(p) / 2) ? 2 : 1)
