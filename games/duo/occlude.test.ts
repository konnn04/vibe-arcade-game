/** Bắn tia từ đúng chỗ máy quay tới mọi thứ cần thấy, khi người chơi đứng ở các chỗ quanh đó. */
import { expect, test } from 'vitest'
import { BACK, camPose, cut, cuttable, hits, marks, RIG, type Rig, type V } from './cam'
import { FOCI } from './see'
import { buildLevel, LEVELS, type Level, type Solid } from './levels'

/** Khối đứng yên lúc bắt đầu; cửa tính là đang đóng. */
const walls = (L: Level) => L.solids.filter((s) => s.k !== 'glow' && s.k !== 'veil' && !s.push && !(s.mv && s.k !== 'gate'))
const floorAt = (S: Solid[], x: number, z: number, y: number) => S.some((s) => Math.abs(x - s.x) < s.w / 2 && Math.abs(z - s.z) < s.d / 2 && Math.abs(s.y - y) < 0.4)
const clear = (S: Solid[], x: number, z: number, y: number) => !S.some((s) => Math.abs(x - s.x) < s.w / 2 + 0.3 && Math.abs(z - s.z) < s.d / 2 + 0.3 && s.y > y + 0.5 && s.y - s.h < y + 1.2)

/** xray: tường bị khoét thì không còn che được. */
function hidden(L: Level, rig: Rig, xray = false) {
  const S = walls(L), out: string[] = []
  let total = 0
  for (const m of marks(L)) {
    const base = Math.max(-99, ...S.filter((s) => Math.abs(m.x - s.x) < s.w / 2 + 1.5 && Math.abs(m.z - s.z) < s.d / 2 + 1.5 && s.y < m.y + 0.3).map((s) => s.y))
    // Chỗ đứng: ngay đó và lùi lại vài bước
    const spots: V[] = []
    for (const [dx, dz] of [[0, 0], [0, 2], [0, 4], [0, 7], [-2.5, 3], [2.5, 3]]) { const x = m.x + dx, z = m.z + dz; if (floorAt(S, x, z, base) && clear(S, x, z, base)) spots.push({ x, y: base, z }) }
    const pts: V[] = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, j]) => ({ x: m.x + i * m.r, y: m.y, z: m.z + j * m.r }))
    for (const p of spots) for (const back of [BACK.joined, BACK.split]) {
      total++
      const cam = camPose(p, back, rig).pos
      const n = pts.filter((q) => S.some((s) => hits(cam, q, s) && !(xray && cuttable(s) && cut(cam, q, mid(cam, q, s))))).length
      if (n >= 3) out.push(`${m.k} (${m.x.toFixed(1)},${m.z.toFixed(1)}) từ (${p.x.toFixed(1)},${p.z.toFixed(1)}) ${back === BACK.split ? 'chia đôi' : 'chung'}`)
    }
  }
  return { out, total }
}
/** Một điểm trên tia nằm trong khối, để hỏi phép khoét. */
function mid(a: V, b: V, s: Solid) { for (let t = 0; t < 0.97; t += 0.005) { const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }; if (Math.abs(p.x - s.x) <= s.w / 2 && Math.abs(p.z - s.z) <= s.d / 2 && p.y <= s.y && p.y >= s.y - s.h) return p } return b }
/** Người đứng sát sau mỗi bức tường có bị che không. */
function heroes(L: Level, rig: Rig) {
  const S = walls(L); let n = 0, total = 0
  for (const w of S) if (w.k === 'wall' || w.k === 'gate') {
    const p = { x: w.x, y: w.y - w.h, z: w.z - w.d / 2 - 0.8 }
    if (!floorAt(S, p.x, p.z, p.y) || !clear(S, p.x, p.z, p.y)) continue
    total++
    if ([0.4, 0.9, 1.4].filter((h) => S.some((s) => hits(camPose(p, BACK.split, rig).pos, { ...p, y: p.y + h }, s))).length >= 2) n++
  }
  return { n, total }
}
const OLD: Rig = { up: 0.62, behind: 0.86, ly: 0.9, lz: -3.4 }

test('che khuất: không nút, sao, hồ, cửa nào bị khuất sau tường', () => {
  const sum = (rig: Rig, xray = false) => { let a = 0, t = 0, h = 0, ht = 0, most = 0; const list: string[] = []; for (let n = 1; n <= LEVELS; n++) { const L = buildLevel(n), r = hidden(L, rig, xray), q = heroes(L, rig); a += r.out.length; t += r.total; h += q.n; ht += q.total; list.push(...r.out.map((s) => n + ': ' + s)); const M = marks(L); for (const m of M) most = Math.max(most, M.filter((o) => Math.abs(o.z - m.z) < 9).length) } return { a, t, h, ht, list, most } }
  const old = sum(OLD), now = sum(RIG), after = sum(RIG, true)
  console.log(`CHE máy cũ ${old.a}/${old.t}, người sau tường ${old.h}/${old.ht}\nCHE máy mới ${now.a}/${now.t}, người ${now.h}/${now.ht}\nCHE có khoét tường ${after.a}/${after.t}, dày nhất ${after.most} điểm`)
  console.log(after.list.slice(0, 30).join('\n'))
  expect(after.list).toEqual([])
  expect(now.a).toBeLessThan(old.a)
  // Đủ chỗ trong shader cho mọi thứ quanh một người
  expect(after.most).toBeLessThan(FOCI)
})
