import { expect, test } from 'vitest'
import { Swing, toScreen, Trigger, zone } from './pose'
import { CamWait } from './wait'
test('giữa khung cam là giữa màn hình, tay sang phải thì tâm sang phải', () => {
  for (const [W, H] of [[640, 480], [480, 640], [1280, 720]]) { const z = zone(W, H), [x, y] = toScreen({ x: 0.5, y: z.y }, W, H); expect(Math.abs(x) + Math.abs(y)).toBeLessThan(1e-9); expect(toScreen({ x: 0.4, y: z.y }, W, H)[0]).toBeGreaterThan(0); expect(z.w).toBeLessThan(0.9); expect(z.y + z.h / 2).toBeLessThan(0.9); expect((z.w * W) / (z.h * H)).toBeCloseTo(16 / 9) }
})
test('gập ngón cái bắn đúng một phát, phải dựng lên mới bắn tiếp, rung nhẹ không nổ', () => {
  const t = new Trigger(); let n = 0; const go = (...v: number[]) => { for (const q of v) if (t.step(q, 0.05)) n++ }
  go(0.38, 0.4); expect(n).toBe(0); go(0.8, 0.84, 0.76, 0.72, 0.8); expect(n).toBe(0); go(0.45, 0.39, 0.38, 0.42); expect(n).toBe(1); expect(t.down).toBe(true); go(0.78, 0.43); expect(n).toBe(2)
})
test('đưa tay chậm là rê, vung nhanh là chém, mất dấu một thoáng vẫn liền nhát', () => {
  const s = new Swing(); let t = 0, cut = 0, up = 0; const go = (x: number) => { const r = s.step(x, 0, (t += 0.04)); cut += r.pts.length; if (r.up) up++ }
  for (let i = 0; i < 10; i++) go(i * 0.01); expect(cut).toBe(0); go(0.3); expect(cut).toBe(2); expect(s.lost(t + 0.08)).toBe(false); t += 0.08; go(0.8); expect(cut).toBe(3); go(0.81); expect(up).toBe(1); go(1.1); expect(s.lost(t + 0.3)).toBe(true)
})
test('chờ đủ người bật cam, quá một phút thì vào luôn', () => {
  const P = [{ id: 'a', bot: false, online: true }, { id: 'b', bot: false, online: true }, { id: 'm', bot: true, online: true }], w = new CamWait(true, P); expect(w.step(1)).toBe(2); w.note('a', { w: 1 }); w.note('a', { w: 0 }); expect(w.step(1)).toBe(1); w.drop('b'); expect(w.step(1)).toBe(0)
  const q = new CamWait(true, P); expect(q.step(61)).toBe(0); expect(new CamWait(false, P).step(0)).toBe(0)
})
