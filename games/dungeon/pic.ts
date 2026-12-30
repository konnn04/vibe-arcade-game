import sheet from '../../web/src/assets/pets.webp?url'
import guns from './assets/guns.png?url'
import { COLORS, PETS } from '../../web/src/colors'
/** Ảnh con thú theo màu người chơi, cắt từ tấm chụp sẵn; và ảnh vũ khí. */
export const petCss = (k: number, col: string) => `background-image:url(${sheet});background-size:800% ${PETS.length * 100}%;background-position:${(Math.max(0, COLORS.indexOf(col)) / 7) * 100}% ${(k / (PETS.length - 1)) * 100}%`
export const gunCss = (g: number) => `background-image:url(${guns});background-size:800% 700%;background-position:${((g % 8) / 7) * 100}% ${(((g / 8) | 0) / 6) * 100}%`
/** Dạng dùng cho React. */
export const css = (s: string) => Object.fromEntries(s.split(/;(?=background)/).map((q) => { const i = q.indexOf(':'); return [q.slice(0, i).replace(/-(\w)/g, (_, c) => c.toUpperCase()), q.slice(i + 1)] })) as Record<string, string>
