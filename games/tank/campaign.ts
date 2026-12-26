import type { MapId } from './maps'
import type { Kind } from './sim'

export type Up = 'armor' | 'load' | 'shell' | 'bounce' | 'engine' | 'mine' | 'guard' | 'fix'
export const UPS: Record<Up, { name: string; note: string; max: number }> = {
  armor: { name: 'Giáp dày', note: 'Thêm 1 máu tối đa', max: 3 },
  load: { name: 'Nạp nhanh', note: 'Bắn nhanh hơn 18%', max: 3 },
  shell: { name: 'Đạn vọt', note: 'Đạn bay nhanh hơn, thêm một viên cùng lúc', max: 3 },
  bounce: { name: 'Đạn nảy', note: 'Đạn dội thêm một lần', max: 2 },
  engine: { name: 'Máy khoẻ', note: 'Chạy nhanh hơn 14%', max: 3 },
  mine: { name: 'Túi mìn', note: 'Đầu ải thêm 2 mìn, mìn nổ rộng hơn', max: 2 },
  guard: { name: 'Khiên sẵn', note: 'Đầu mỗi ải có một lớp khiên', max: 1 },
  fix: { name: 'Thợ máy', note: 'Cứ hạ 3 xe thì hồi 1 máu', max: 2 },
}
export const UP_IDS = Object.keys(UPS) as Up[]
export const CHAPTERS = ['Sân sau nhà', 'Đường ra biển', 'Lò rèn đỏ', 'Pháo đài băng']
export const PER = 6
/** Hai mươi bốn ải, sáu ải một chương; số lượng tăng theo số người. */
export const STAGES: { map: MapId; foes: Partial<Record<Kind, number>> }[] = [
  { map: 'yard', foes: { gray: 3 } }, { map: 'yard', foes: { gray: 3, rush: 2 } }, { map: 'desert', foes: { gray: 2, sniper: 2 } }, { map: 'desert', foes: { heavy: 2, gray: 2 } }, { map: 'toy', foes: { rush: 5 } }, { map: 'toy', foes: { boss: 1, gray: 2 } },
  { map: 'port', foes: { mortar: 2, gray: 2 } }, { map: 'port', foes: { miner: 3, sniper: 2 } }, { map: 'desert', foes: { split: 3, rush: 1 } }, { map: 'yard', foes: { mortar: 2, heavy: 2 } }, { map: 'port', foes: { split: 2, sniper: 2, gray: 2 } }, { map: 'port', foes: { siege: 1, rush: 2 } },
  { map: 'forge', foes: { medic: 1, heavy: 2, gray: 1 } }, { map: 'forge', foes: { ghost: 3, gray: 1 } }, { map: 'toy', foes: { split: 3, miner: 2 } }, { map: 'desert', foes: { medic: 2, rush: 4 } }, { map: 'forge', foes: { mortar: 3, ghost: 2 } }, { map: 'forge', foes: { hive: 1, medic: 1 } },
  { map: 'snow', foes: { ghost: 3, sniper: 3 } }, { map: 'snow', foes: { heavy: 3, medic: 2 } }, { map: 'port', foes: { mortar: 3, split: 3 } }, { map: 'forge', foes: { heavy: 2, ghost: 2, miner: 2, medic: 1 } }, { map: 'snow', foes: { boss: 1, siege: 1 } }, { map: 'snow', foes: { hive: 1, siege: 1, ghost: 1 } },
]
export const BOSSY: Kind[] = ['boss', 'siege', 'hive']
export const chapterOf = (o: Record<string, string>) => Math.min(CHAPTERS.length, Math.max(1, Math.floor(Number(o.chap)) || 1))
