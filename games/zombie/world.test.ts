import { expect, test } from 'vitest'
import { MISSIONS } from './campaign'
import { levelOf, spawnsOf, YARDS } from './levels'
import { FAR, Nav, Space } from './world'

const space = (o: Record<string, string>) => { const l = levelOf(o), sp = new Space(l); return { l, sp } }
test.each(Object.keys(YARDS))('sân %s: cửa zombie và mọi phòng đều tới được', (map) => {
  const { l, sp } = space({ mode: 'surv', map }), nav = new Nav(sp), f = nav.field([l.start], nav.make())
  for (const [x, z] of spawnsOf(map)) expect(f[nav.node({ x, y: 0, z })], x + ',' + z).toBeLessThan(FAR)
  for (const r of l.rooms) expect(nav.field([r], f)[nav.node(l.start)], `phòng ${r.x},${r.y},${r.z}`).toBeLessThan(FAR)
})
test.each(MISSIONS.map((m, i) => [m.name, i + 1] as const))('màn %s: đi suốt được, chỗ nhiệm vụ và phòng đều tới được', (_n, n) => {
  const { l, sp } = space({ mode: 'camp', mission: String(n) })
  l.areas.forEach((a, i) => {
    sp.open.clear(); sp.open.add(a.inDoor)
    const nav = new Nav(sp), f = nav.field([{ x: 0, y: 0, z: a.south - 1 }], nav.make())
    const at = (o: { x: number; y: number; z: number }) => f[nav.node(o)]
    // Cổng đóng thì không lọt sang khu sau được
    if (a.outDoor) { expect(at({ x: 0, y: 0, z: a.north - 4 }), 'cổng đóng mà vẫn lọt').toBe(FAR); expect(at({ x: 20, y: 0, z: a.north - 7 }), 'rào hở').toBe(FAR); sp.open.add(a.outDoor); nav.build(); nav.field([{ x: 0, y: 0, z: a.south - 1 }], f) }
    expect(at({ x: a.safe.x + 3, y: 0, z: a.safe.z }), `chặng ${i + 1} tới đích`).toBeLessThan(FAR)
    for (const [k, q] of a.open.entries()) expect(f[nav.walk(nav.node(q)) ? nav.node(q) : nav.near(nav.node(q))], `chặng ${i + 1} chỗ trống ${k}`).toBeLessThan(FAR)
    for (const q of a.posts) expect(f[nav.near(nav.node(q))], `chặng ${i + 1} nhiệm vụ`).toBeLessThan(FAR)
    const from = nav.node({ x: 0, y: 0, z: a.south - 1 })
    for (const q of a.rooms) expect(nav.field([q], f)[from], `chặng ${i + 1} phòng ${q.x},${q.y},${q.z} s=${a.south - q.z}`).toBeLessThan(FAR)
  })
})
test('leo thang bằng cách đi theo lưới', () => {
  const { l, sp } = space({ mode: 'surv', map: 'town' }), nav = new Nav(sp), up = l.rooms.find((r) => r.y > 2)!, f = nav.field([up], nav.make()), o = { ...l.start }
  for (let i = 0; i < 6000 && Math.hypot(o.x - up.x, o.z - up.z) + Math.abs(o.y - up.y) > 1.5; i++) {
    const [dx, dz] = nav.dir(f, o)
    o.x += dx * 0.06; o.z += dz * 0.06
    const s = sp.push(o, 0.42)
    if (s) { o.x += dx * 1.1; o.z += dz * 1.1 }
    o.y = sp.floor(o.x, o.y + 0.55, o.z)
  }
  expect(Math.abs(o.y - up.y)).toBeLessThan(0.1)
})
