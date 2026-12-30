import { expect, test } from 'vitest'
import type { GameResult } from '@arcade/sdk'
import { AMMO, ARMOR, FEED, has, KIT, LONG, SIGHT } from './items'
import { drops, houses, land, route, stations } from './island'
import { ABOARD, DIVE, DOWN, GLIDE, LIVE, neutral, OUT, Survival } from './sim'
const make = (humans = 0, mode = 'solo', size = '64', level = 'mid') => {
  const result = { value: null as GameResult | null }
  const sim = new Survival({
    players: Array.from({length: Math.max(1,humans)},(_,i) => ({id:'p'+i, name:'P'+i, slot:i, online:true, bot:i>=humans, color:'#fff'})),
    options: { mode, size, level, length: 'short' }, seed: 179, vibrate() {}, sound() {}, setSave() {}, end(value) { result.value = value },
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
  run(20)
  for (const [i,f] of [DIVE,GLIDE,DIVE,GLIDE].entries()) {
    sim.input('p0',{...neutral(),jump:i+1});run(.15);expect(p.f).toBe(f)
  }
  // Check touchdown before enemies can shoot the stationary player.
  for (let frame=0;frame<30*75 && p.f===GLIDE;frame++) run(1/30)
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
  for(let i=0;i<120&&!sim.state.red;i++)run(1)
  const red=sim.state.red!, h=houses.find(h=>h.x===red.x && h.z===red.z)!, w=h.boxes.find(b=>b.y1-b.y0>2 && b.x1-b.x0<.4)!, X=(w.x0+w.x1)/2, Z=(w.z0+w.z1)/2
  expect(sim.world.hit(X,w.y0+.1,Z,1)).toBeTruthy()
  run(9);expect(sim.state.ruins).toContain(houses.indexOf(h))
  expect(sim.world.hit(X,w.y0+.1,Z,1)).toBeNull()
})
test.each([['64','solo','easy'],['100','squad','hard']])('máy chơi hết %s người %s', (size, mode, level) => {
  const {sim,run,result}=make(0,mode,size,level)
  for(let i=0;i<60&&!result.value;i++)run(10)
  expect(result.value).toBeTruthy()
  expect(sim.units.some(u=>u.k>0)).toBe(true)
  // Có đội thắng thì vòng bo và khói biến mất
  expect(sim.state.zone.r).toBe(9999);expect(sim.state.field).toEqual([])
  expect(sim.state.teams).toBe(1)
  expect(sim.units.every(u=>Number.isFinite(u.x + u.z + u.y))).toBe(true)
}, 120000) // cả trận 100 người, máy CI chạy chậm hơn máy thường vài lần


test('bấm nhanh vẫn bắn, có vật chắn thì sơn không xuyên qua nhà', () => {
  const {sim,run}=make(2), [a,b]=sim.units, h=houses.find(h=>h.kind==='ong'&&h.r===0)!
  for (const p of [a,b]) Object.assign(p,{x:h.x-1.2,y:h.y+.12,z:h.z+1,f:LIVE})
  b.x=h.x+4.2;b.armor=0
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
  const i=drops.findIndex(d=>d.house===n&&d.type<ARMOR)
  Object.assign(p,{x:drops[i].x,z:drops[i].z,y:drops[i].y,f:LIVE})
  const use=()=>{sim.input('p0',{use:true});sim.input('p0',{use:false});run(.1)}
  run(.1);const list=(sim.hud('p0') as any).near,mine=list.find((q:any)=>q[0]==='d'+i);expect(mine).toBeTruthy()
  sim.input('p0',{ask:1,cmd:'take '+mine[0]});run(.1);sim.input('p0',{ask:1})
  expect(has(sim.state.taken,i)).toBe(true);expect(p.g).toBe(drops[i].type)
  // Tháp cao thì dùng thang, bấm lần lượt qua từng chặng rồi về chỗ cũ
  const tall=houses.find(h=>h.stops.length>2)!
  Object.assign(p,tall.stops[0])
  for(const q of [...tall.stops.slice(1),tall.stops[0]]) {use();expect(p.y).toBeCloseTo(q.y,1)}
})
test('cầu thang trong nhà đi bộ được từ tầng trệt lên tới nơi', () => {
  // [kiểu, chỗ bắt đầu, hướng đi (dx, dz), cao mỗi tầng, đi tới đâu]
  for (const [kind,x,y,z,dx,dz,H,L] of [['ong',1.78,.12,2.6,0,-1,3.6,4.4],['chungcu',-6.05,.15,3,0,-1,3.6,4.4],['hoian',3.05,.12,2.4,0,-1,3.4,4.4],['haidang',6.15,.3,1.5,0,-1,3.5,4.4],['buudien',23,.3,-7.5,-1,0,10.4,12.4]] as const) {
    const h=houses.find(h=>h.kind===kind&&(kind!=='hoian'||h.levels>1)); if(!h) continue
    const {sim,run}=make(1), u=sim.units[0], put=(a:number,b:number)=>h.r%4===1?{x:b,z:-a}:h.r%4===2?{x:-a,z:-b}:h.r%4===3?{x:-b,z:a}:{x:a,z:b}, s=put(x,z), g=put(dx,dz)
    Object.assign(u,{x:h.x+s.x,z:h.z+s.z,y:h.y+y,f:LIVE,vx:0,vy:0,vz:0})
    expect(sim.world.hit(u.x,u.y+.05,u.z,1.6),kind+' chỗ bắt đầu').toBeNull()
    sim.input('p0',{z:-1,a:Math.atan2(g.x,g.z)})
    for(let i=0;i<140&&Math.hypot(u.x-h.x-s.x,u.z-h.z-s.z)<L;i++) run(.05)
    expect(u.y,kind+' lên tới tầng trên').toBeCloseTo(h.y+y+H,1)
  }
})
test('đổi từ đi bộ sang lái xe và xuống xe an toàn', () => {
  const {sim,run}=make(1), u=sim.units[0], c=sim.state.cars[0]
  Object.assign(u,{x:c.x,y:land(c.x,c.z),z:c.z,f:LIVE})
  c.a=0
  const z=c.z
  sim.input('p0',{use:true});run(.1)
  expect(c.driver).toBe(0)
  sim.input('p0',{z:-1});run(1.2)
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
  expect(c.y).toBeCloseTo(b.y+.15,1);for(let i=0;i<60&&c.z>=b.z-31;i++)run(.1);expect(c.z).toBeLessThan(b.z-31)
  sim.input('p0',{use:true});run(.1)
  sim.state.crates.push({x:u.x,z:u.z,y:u.y+3,open:false});sim.input('p0',{use:false});run(1);sim.input('p0',{use:true});run(.1)
  expect(sim.state.crates[0].open).toBe(true);expect(u.slots).toBe(2)
  const near=()=>(sim.hud('p0') as any).near as any[]
  sim.input('p0',{ask:1,cmd:'take '+near().find(q=>q[1]===ARMOR&&q[3]===-2)[0]});expect(u.slots).toBe(4);expect(u.g).toBe(5)
})
test('súng ăn đạn dự trữ, hết đạn thì phải nhặt hộp đạn', () => {
  const {sim,run}=make(1), u=sim.units[0], i=drops.findIndex(d=>d.type===AMMO+FEED[1]&&d.house===undefined), d=drops[i]
  const fire=()=>{for(let k=0;k<4&&u.mag;k++){sim.input('p0',{...neutral(),fire:true});run(2)}sim.input('p0',neutral())}
  Object.assign(u,{x:d.x+30,z:d.z,y:land(d.x+30,d.z),f:LIVE,g:1,mag:3,ammo:[0,10,0,0],hp:1e6})
  fire();run(4);expect(u.mag).toBe(10);expect(u.ammo[1]).toBe(0)
  fire();run(3);expect(u.mag).toBe(0)
  Object.assign(u,{x:d.x,z:d.z,y:d.y});run(.1);expect(u.ammo[1]).toBe(0)
  sim.input('p0',{ask:1,cmd:'take d'+i})
  expect(u.ammo[1]).toBeGreaterThan(0);expect(has(sim.state.taken,i)).toBe(true)
})
test('nước tăng lực cần vài giây, trúng đạn thì hỏng; người bị loại để lại hòm đồ', () => {
  const {sim,run}=make(2), [u,v]=sim.units, d=drops.find(q=>q.type===KIT&&q.house===undefined)!
  Object.assign(u,{x:d.x,z:d.z,y:d.y,f:LIVE,hp:50,drinks:1});Object.assign(v,{x:d.x+1.5,z:d.z,y:d.y,f:LIVE,g:3,mag:5,ammo:[0,0,0,20],kits:2,bot:false})
  sim.input('p0',{drink:1});run(1);expect(u.using).toBe('drink')
  ;(sim as any).damage(u,5,1);expect(u.using).toBe('');expect(u.drinks).toBe(1)
  sim.input('p0',{drink:2});run(3);expect(u.drinks).toBe(0);const hp=u.hp;run(3);expect(u.hp).toBeGreaterThan(hp+2)
  ;(sim as any).eliminate(v)
  expect(sim.state.piles.at(-1)).toMatchObject({who:1,g:3,kits:2})
  const near=()=>{const q=sim.state.piles.at(-1)!;Object.assign(u,{x:q.x,z:q.z,y:q.y})}
  near();run(.1);sim.input('p0',{ask:1,cmd:'all'});run(.1)
  expect([u.g,u.alt]).toContain(3);expect(u.ammo[3]).toBeGreaterThanOrEqual(20)
})
test('túi đồ có sức chứa, vứt ra nhặt lại được từng món', () => {
  const {sim,run}=make(1), u=sim.units[0], near=()=>(sim.hud('p0') as any).near as any[]
  let n=0;const act=(cmd:string)=>sim.input('p0',{ask:++n,cmd})
  Object.assign(u,{x:-290,z:150,y:land(-290,150),f:LIVE,hp:1e6,kits:2,drinks:1,ammo:[60,90,0,0],g:1,mag:7,alt:3,altMag:2});sim.units.slice(1).forEach(v=>v.f=OUT)
  act('drop kit 1');act('drop a1 30');act('drop g');run(.1)
  expect([u.kits,u.ammo[1],u.g,u.mag,u.alt]).toEqual([1,60,3,2,-1])
  const gun=near().find(q=>q[1]===1&&q[3]===-1&&q[2]===7);expect(gun).toBeTruthy()
  act('take '+gun[0]);expect([u.g,u.mag,u.alt]).toEqual([1,7,3]);expect(near().some(q=>q[0]===gun[0])).toBe(false)
  u.ammo=[330,0,0,0];act('take '+near().find(q=>q[1]===AMMO+1&&q[2]===30)[0]);expect(u.ammo[1]).toBeLessThan(30)
})
test('thắng trận: tự đi ra trực thăng, lên máy bay rồi trận mới kết thúc', () => {
  const {sim,run,result}=make(1), u=sim.units[0]
  Object.assign(u,{x:-20,z:100,y:land(-20,100),f:LIVE,hp:100});sim.units.slice(1).forEach(v=>{v.f=OUT;sim['teams'].delete(v.team)})
  run(.2);const o=sim.state.over!;expect(o).toBeTruthy()
  run(9);expect(result.value).toBeNull();if(u.v!==-2)Object.assign(u,{x:o.x+1,z:o.z,y:o.y});run(.2)
  expect(u.v).toBe(-2);run(9);expect(u.y).toBeGreaterThan(o.y+15);run(4);expect(result.value?.rows[0].rank).toBe(1)
})
test('lái xe tông vào nhà: không lọt vào tường, không nhảy vọt, vẫn trượt đi được', () => {
  const {sim,run}=make(1), u=sim.units[0], s=sim as any; sim.units.slice(1).forEach(v=>v.f=OUT); s.teams.add(99); s.hazards=()=>{}
  let moved=0
  for (const k of [0,1]) for (let i=0;i<14;i++) {
    const c=sim.state.cars[k], h=houses.filter(h=>h.kind==='ong')[i*3], a=i*.45
    Object.assign(c,{x:h.x+Math.sin(a)*13,z:h.z+Math.cos(a)*13,a:a+Math.PI+.5,s:0,vy:0,driver:0,hp:1e6});c.y=land(c.x,c.z)
    if(!s.fits(c.x,c.y,c.z,c.a,k===1)||c.y<1)continue
    Object.assign(u,{f:LIVE,v:k,hp:1e6,x:c.x,z:c.z,y:c.y+.65});sim.input('p0',{z:-1,x:i%3-1})
    const x=c.x,z=c.z;let far=0
    for(let n=0;n<150;n++){const y=c.y;run(1/30);expect(s.fits(c.x,c.y,c.z,c.a,k===1)).toBe(true);expect(Math.abs(c.y-y)).toBeLessThan(.7);far=Math.max(far,Math.hypot(c.x-x,c.z-z))}
    if(far>8)moved++
  }
  expect(moved).toBeGreaterThan(12)
})

test('đổi bản đồ ngay trận đầu thì va chạm phải theo đúng bản đồ đó', () => {
  const players=[{id:'a',name:'A',slot:0,online:true,bot:false,color:'#fff',team:2},{id:'b',name:'B',slot:1,online:true,bot:false,color:'#fff',team:2},{id:'c',name:'C',slot:2,online:true,bot:false,color:'#fff',team:0}]
  const make=(o:Record<string,string>)=>new Survival({players,options:o,seed:5,vibrate(){},sound(){},setSave(){},end(){}})
  for(const map of ['gio','dao','gio']){
    const sim=make({map,mode:'squad',size:'32',level:'mid',length:'short'})
    for(const h of houses)for(const b of h.boxes.slice(0,3))expect(sim.world.hit((b.x0+b.x1)/2,(b.y0+b.y1)/2-.1,(b.z0+b.z1)/2,.2)).toBeTruthy()
    expect(sim.units).toHaveLength(32);expect(sim.units.slice(0,3).map(u=>u.team)).toEqual([2,2,0])
    for(let t=0;t<8;t++)expect(sim.units.filter(u=>u.team===t)).toHaveLength(4)
  }
  const own=make({map:'gio',mode:'squad',size:'32',fill:'off'});expect(own.units.filter(u=>u.team===2)).toHaveLength(2)
  const few=make({map:'gio',mode:'squad',size:'none'});expect(few.units).toHaveLength(3)
  for(let k=0;k<300;k++)few.step(1/30);expect(few.state.over).toBeNull()
  make({map:'dao'})
})
test('tay không, chảo đỡ đạn sau lưng, phụ kiện tăng đam, thêm đạn, chuyển súng', () => {
  const {sim,run}=make(2), [u,v]=sim.units, at={x:-290,z:150,y:land(-290,150)}; let n=0;const act=(cmd:string)=>sim.input('p0',{...neutral(),a:0,ask:++n,cmd})
  sim.units.slice(2).forEach(o=>o.f=OUT);v.bot=false;Object.assign(u,{...at,f:LIVE,hp:1e6,g:1,mag:26,ammo:[0,90,0,0]});Object.assign(v,{...at,z:at.z+1.4,f:LIVE,a:0,hp:1e6,armor:0})
  const hurt=(f:()=>void)=>{const h=v.hp;f();return h-v.hp}, hit=()=>hurt(()=>{sim.input('p0',{...neutral(),a:0,p:Math.atan2(v.y-u.y-.45,v.z-u.z),ask:n,fire:true});run(.05);sim.input('p0',{...neutral(),a:0,ask:n});run(1)})
  act('hold 2');expect(sim.hud('p0')!.fist).toBe(true);run(.5);expect(hit()).toBeCloseTo(17,0);expect(u.mag).toBe(26)
  u.mel=3;expect(hit()).toBeCloseTo(48,0);u.mel=0;act('hold 0');expect(u.fist).toBe(false);run(.5)
  v.z=at.z+4;run(.2);const shot=()=>{let s=0;for(let i=0;i<8;i++){u.mag=20;s=Math.max(s,hit())}return s}, plain=shot();expect(plain).toBeGreaterThan(10)
  ;(sim as any).equip(u,SIGHT);expect(shot()).toBeCloseTo(plain*1.18,0)
  v.mel=1;v.input={...v.input,a:0};run(.1);expect(shot()).toBe(0);expect(sim.state.blows.at(-1)!.k).toBe(9);v.input={...v.input,a:Math.PI};run(.1);expect(shot()).toBeGreaterThan(10)
  ;(sim as any).equip(u,LONG);u.mag=39;expect(sim.hud('p0')!.cap).toBe(39);u.alt=3;u.altMag=5;act('mod g 1');expect([u.at,u.altAt,u.mag]).toEqual([1,2,26])
  act('hold 1');expect([u.g,u.at,u.alt,u.altAt]).toEqual([3,2,1,1]);act('mod alt 0');expect([u.at,u.altAt]).toEqual([3,0]);act('mod g 0');act('mod alt 0');act('drop g');run(.1)
  expect(sim.hud('p0')!.near.some(q=>q[1]===3)).toBe(true)
})
test('giáp chia mảnh: vỡ dần, thay được, nâng ngăn; đạn vừa vứt không tự nhặt lại', () => {
  const {sim,run}=make(1), u=sim.units[0];let n=0;const act=(cmd:string)=>sim.input('p0',{...neutral(),ask:++n,cmd})
  sim.units.slice(1).forEach(v=>v.f=OUT)
  Object.assign(u,{x:-290,z:150,y:land(-290,150),f:LIVE,armor:60,slots:2,plates:3,ammo:[0,90,0,0],g:1,mag:9,protection:0})
  ;(sim as any).damage(u,40,2);expect([u.armor,u.hp]).toEqual([20,100]);(sim as any).damage(u,30,2);expect([u.armor,u.hp]).toEqual([0,90])
  sim.input('p0',{...neutral(),plate:1});run(.5);expect(u.using).toBe('plate')
  sim.input('p0',{...neutral(),plate:1,fire:true});run(.1);expect(u.using).toBe('');expect(u.armor).toBe(0)
  sim.input('p0',{...neutral(),plate:2});run(4);expect(u.armor).toBe(60);expect(u.plates).toBe(1)
  u.slots=4;sim.input('p0',{...neutral(),plate:3});run(2);expect(u.armor).toBe(90)
  sim.input('p0',{...neutral(),auto:1});act('drop a1 30');sim.input('p0',{auto:1});run(1);expect(u.ammo[1]).toBe(60)
  u.shun={};run(1);expect(u.ammo[1]).toBe(60)
  sim.input('p0',{...neutral(),prone:true,auto:1});run(1);expect(sim.state.actors[0].m&262144).toBeTruthy()
})
