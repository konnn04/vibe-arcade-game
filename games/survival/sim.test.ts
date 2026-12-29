import { expect, test } from 'vitest'
import type { GameResult } from '@arcade/sdk'
import { drops, houses, land, route, stations } from './island'
import { ABOARD, DIVE, DOWN, GLIDE, LIVE, neutral, OUT, Survival } from './sim'
const make = (humans = 0, mode = 'solo', size = '64', level = 'mid') => {
  const result = { value: null as GameResult | null }
  const sim = new Survival({
    players: Array.from({length: Math.max(1,humans)},(_,i) => ({id:'p'+i, name:'P'+i, slot:i, online:true, bot:i>=humans, color:'#fff'})),
    options: { mode, size, level }, seed: 179, vibrate() {}, sound() {}, setSave() {}, end(value) { result.value = value },
  })
  const run = (s: number) => { for (let k=0;k<Math.round(30*s);k++) sim.step(1/30) }
  return { sim, run, result }
}
test('đủ quân số, một mình đấu đội không ghép người thật với máy', () => {
  const {sim} = make(3,'lone','100')
  expect(sim.units.length).toBe(100)
  expect(sim.units.slice(0,8).map(u=>u.team)).toEqual([0,1,2,3,3,3,3,4])
  expect(sim.units.filter(u=>u.bot)).toHaveLength(97)
  expect(sim.units[0].f).toBe(ABOARD)
  expect(JSON.stringify(sim.snapshot()).length).toBeLessThan(16000)
})
test('nhảy, bung, cắt và bung lại dù rồi đáp xuống đảo', () => {
  const {sim,run}=make(1), p=sim.units[0]
  run(12)
  for (const [i,f] of [DIVE,GLIDE,DIVE,GLIDE].entries()) {
    sim.input('p0',{...neutral(),jump:i+1});run(.15);expect(p.f).toBe(f)
  }
  // Check touchdown before enemies can shoot the stationary player.
  for (let frame=0;frame<30*30 && p.f===GLIDE;frame++) run(1/30)
  expect(p.f).toBe(LIVE)
  expect(p.y).toBeGreaterThanOrEqual(land(p.x,p.z)-.1)
})
test('cứu người ngã, gọi lại đồng đội đúng một lần ở mỗi trạm', () => {
  const {sim,run}=make(2,'squad'), [a,b]=sim.units
  for(const p of [a,b]) Object.assign(p,stations[0],{y:land(stations[0].x,stations[0].z),f:LIVE})
  Object.assign(b,{f:DOWN,bleed:15})
  sim.input('p0',{use:true});run(2);expect(b.f).toBe(DOWN)
  run(1.2);expect(b.f).toBe(LIVE)
  b.f=OUT;run(5.2)
  expect(b.f).toBe(GLIDE);expect(sim.state.used).toEqual([0])
  b.f=OUT;run(6);expect(b.f).toBe(OUT)
})
test('tên lửa làm sập nhà và bỏ vật cản của nhà đó', () => {
  const {sim,run}=make()
  run(43)
  const red=sim.state.red!, h=houses.find(h=>h.x===red.x && h.z===red.z)!, w=h.boxes.find(b=>b.y1-b.y0>2 && b.x1-b.x0<.4)!, X=(w.x0+w.x1)/2, Z=(w.z0+w.z1)/2
  expect(sim.world.hit(X,w.y0+.1,Z,1)).toBeTruthy()
  run(9);expect(sim.state.ruins).toContain(houses.indexOf(h))
  expect(sim.world.hit(X,w.y0+.1,Z,1)).toBeNull()
})
test.each([['64','solo','easy'],['100','squad','hard']])('máy chơi hết %s người %s', (size, mode, level) => {
  const {sim,run,result}=make(0,mode,size,level)
  run(80)
  expect(sim.units.some(u=>u.k>0)).toBe(true)
  expect(sim.state.zone.r).toBeLessThan(435)
  run(240)
  expect(result.value).toBeTruthy()
  expect(sim.state.teams).toBe(1)
  expect(sim.units.every(u=>Number.isFinite(u.x + u.z + u.y))).toBe(true)
})


test('bấm nhanh vẫn bắn, có vật chắn thì sơn không xuyên qua nhà', () => {
  const {sim,run}=make(2), [a,b]=sim.units, h=houses.find(h=>h.kind==='ong'&&h.r===0)!
  for (const p of [a,b]) Object.assign(p,{x:h.x-1.2,y:h.y+.12,z:h.z+1,f:LIVE})
  b.x=h.x+4.2
  sim.input('p0',{...neutral(),fire:true,aim:true})
  sim.input('p0',{...neutral(),fire:false,aim:true})
  run(.05)
  expect(a.mag).toBe(11)
  expect(b.hp).toBe(100)
  b.x=h.x+1.8
  sim.input('p0',{...neutral(),fire:true,aim:true})
  run(.55)
  expect(b.hp).toBeLessThan(100)
})
test('nhặt đồ, leo từng tầng rồi trở về tầng trệt', () => {
  const {sim,run}=make(1), p=sim.units[0], n=houses.findIndex(h=>h.kind==='ong'&&h.levels>=3), h=houses[n]
  const i=drops.findIndex(d=>d.house===n)
  Object.assign(p,{x:drops[i].x,z:drops[i].z,y:drops[i].y,f:LIVE})
  const use=()=>{sim.input('p0',{use:true});sim.input('p0',{use:false});run(.1)}
  use()
  expect(sim.state.taken).toContain(i)
  Object.assign(p,h.stops[0])
  for(const q of [...h.stops.slice(1),h.stops[0]]) {use();expect(p.y).toBeCloseTo(q.y,1)}
})
test('đổi từ đi bộ sang lái xe và xuống xe an toàn', () => {
  const {sim,run}=make(1), u=sim.units[0], c=sim.state.cars[0]
  Object.assign(u,{x:c.x,y:land(c.x,c.z),z:c.z,f:LIVE})
  c.a=0
  const z=c.z
  sim.input('p0',{use:true});run(.1)
  expect(c.driver).toBe(0)
  sim.input('p0',{z:-1});run(.2)
  expect(c.z).toBeGreaterThan(z+3)
  sim.input('p0',{use:true});run(.1)
  expect(c.driver).toBe(-1)
  expect(u.v).toBe(-1)
  expect(Math.hypot(u.x-c.x,u.z-c.z)).toBeGreaterThan(1.6)
})

test('mọi cửa, thang và món đồ trên đảo đều tới được, không kẹt trong tường', () => {
  const {sim}=make(), w=sim.world
  expect(houses.flatMap(h=>h.stops.filter(q=>w.hit(q.x,q.y+.05,q.z,1.6)).map(q=>h.kind+' thang '+h.stops.indexOf(q)))).toEqual([])
  const stuck = drops.filter(d=>w.hit(d.x,d.y+.1,d.z,1.5)).map(d=>`${d.house===undefined?'đất':houses[d.house].kind} ${d.x.toFixed(1)},${d.y.toFixed(1)},${d.z.toFixed(1)}`)
  expect(stuck).toEqual([])
  const over: string[] = []
  houses.forEach((h,i)=>houses.slice(0,i).forEach(o=>{ if ([h,o].every(q=>!['ngocson','thehuc'].includes(q.kind)) && Math.abs(h.x-o.x)<(h.w+o.w)/2-1.6 && Math.abs(h.z-o.z)<(h.d+o.d)/2-1.6) over.push(`${h.kind}@${h.x},${h.z} đè ${o.kind}@${o.x},${o.z}`) }))
  expect(over).toEqual([])
  expect(Math.max(...houses.flatMap(h=>h.boxes.map(b=>b.y1)))).toBeLessThan(route(9).y-20)
})
test('lái xe qua cầu Long Biên và nhặt thùng tiếp tế', () => {
  const {sim,run}=make(1), u=sim.units[0], c=sim.state.cars[0], b=houses.find(h=>h.kind==='longbien')!
  Object.assign(c,{x:b.x,z:b.z+40,y:land(b.x,b.z+40),a:Math.PI}); Object.assign(u,{x:c.x,y:c.y,z:c.z,f:LIVE,hp:1e6})
  sim.input('p0',{use:true});run(.1);expect(c.driver).toBe(0)
  sim.input('p0',{z:-1});run(1.5)
  expect(c.y).toBeCloseTo(b.y+.15,1);run(1.6);expect(c.z).toBeLessThan(b.z-31)
  sim.input('p0',{use:true});run(.1)
  sim.state.crates.push({x:u.x,z:u.z,y:u.y+3,open:false});sim.input('p0',{use:false});run(1);sim.input('p0',{use:true});run(.1)
  expect(sim.state.crates[0].open).toBe(true);expect(u.armor).toBeGreaterThan(90)
})
