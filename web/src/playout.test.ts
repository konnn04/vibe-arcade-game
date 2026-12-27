import { expect, test } from 'vitest'
import { Playout } from './playout'
import { realIp } from './rtc'

/** Chạy một phút với kiểu trễ cho trước, trả về phần khung hình bị đứng và độ trễ trung bình. */
function play(lag: (i: number) => number) {
  const p = new Playout(), at: { t: number; tm: number }[] = []
  let free = 0
  for (let i = 0; i < 1800; i++) { const tm = i * 33.3; free = Math.max(free, tm + lag(i)); at.push({ t: free, tm }) } // TCP: gói sau không vượt gói trước
  let k = 0, stuck = 0, n = 0, sum = 0, old = -1
  for (let now = 0; now < 59000; now += 16.7) {
    while (k < at.length && at[k].t <= now) { p.push(at[k].tm + 5000, at[k].tm, at[k].t); k++ }
    const q = p.at(now); if (!q || now < 8000) continue
    const v = q.a.s + (q.b.s - q.a.s) * q.k
    n++; sum += now - v; if (v - old < 3) stuck++; expect(v).toBeGreaterThanOrEqual(old - 30); old = v
  }
  return { stuck: stuck / n, delay: sum / n }
}
test('mạng êm thì trễ ít và không đứng hình', () => { const r = play(() => 4 + Math.random() * 4); expect(r.stuck).toBeLessThan(0.01); expect(r.delay).toBeLessThan(75) })
test('Wi-Fi ngủ từng nhịp 100 ms thì vẫn mượt', () => { const r = play((i) => 100 - ((i * 33.3) % 100)); expect(r.stuck).toBeLessThan(0.02); expect(r.delay).toBeLessThan(260) })
test('thỉnh thoảng khựng 150 ms thì ít đứng hình', () => { const r = play((i) => (i % 45 === 0 ? 150 : 5)); expect(r.stuck).toBeLessThan(0.05) })
test('thay tên .local bằng IP thật', () => { expect(realIp('a=candidate:1 1 udp 1 ab-12.local 500 typ host', '10.0.0.2')).toBe('a=candidate:1 1 udp 1 10.0.0.2 500 typ host') })
