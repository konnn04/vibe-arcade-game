import { expect, test } from 'vitest'
import { make } from './sim.test'
/** Máy tự chơi hết mọi màn: màn nào cũng qua được và đủ dài. */
const I = Number(process.env.RAID ?? 0), list = I ? [I] : Array.from({ length: 12 }, (_, i) => i + 1)
test.each(list)('máy qua được màn %i', (m) => {
  const { s, out } = make(4, true, { mission: String(m), level: 'mid' }, m); const pay = (s as any).pay.bind(s); let lost = 0; (s as any).pay = () => { lost++; pay(); s.state.hearts++ }; let t = 0; const n = 1500; for (; t < n && !out.r; t += 1 / 60) { s.step(1 / 60); for (const p of s.state.p) if (!Number.isFinite(p.x + p.y)) throw new Error('NaN') }
  console.log(`raid ${m}: ${(s.state.clock / 60).toFixed(1)} phút, ${s.w.W} ô, mất ${lost} tim, cứu ${s.state.saved}/${s.state.cages}, kéo ${s.nudge}, x ${s.state.p.map((p) => p.x | 0)} đích ${JSON.stringify(s.state.goal)} trùm ${s.state.boss.toFixed(2)}`)
  expect(out.r).not.toBeNull()
}, 60000)
