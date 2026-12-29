import * as T from 'three'
import { clamp, lerp, tr, wrapAngle, type GameView, type ViewCtx } from '@arcade/sdk'
import { Builder, Hero, label, blobShadow, Particles, POSES, Stage, type Pose } from '@arcade/kit3d'
import { EngineSound, sfx } from '@arcade/sdk/audio'
import { GUNS } from '../fps/kit'
import { cars, clear, dist, FLY, ground, INTRO, land, lift, route, SPEED, terrain, yacht } from './island'
import { flights } from './cine'
import { garage } from './rides'
import { ABOARD, AIMING, CROUCH, DIVE, DOWN, GLIDE, LIVE, LOADING, OUT, PACKED, PLATED, SLIDE, SPRINT, USING, type Actor, type Match } from './sim'
import { cabinModel, canShape, crateModel, figure, gunMesh, gunShape, hands, HOLD, material, offer, packShape, parachute, planeModel, plate, TIP } from './craft'
import { gear } from './models'
import { booth } from './tv'
import { scenery } from './scenery'
import { overlay } from './hud'
import { look } from './look'

const palette=['#ff5247','#44bfff','#e0c44d','#da70f2','#0bcdb8','#ff8848','#f397bd','#b5d851']
const pi=Math.PI
const ease=(a:number,b:number,t:number)=>{const u=clamp((t-a)/(b-a),0,1);return u*u*(3-2*u)}
export function createView(el:HTMLElement,ctx:ViewCtx):GameView<Match>{
  const phone=ctx.mode==='phone', mine=ctx.players.findIndex(p=>p.id===ctx.focus)
  const stage=new Stage(el,{maxDpr:phone?1.15:1.4,shadows:true}), sc=stage.scene
  const cam=new T.PerspectiveCamera(72,1,.15,1750)
  sc.add(cam)
  if(new URLSearchParams(location.search).has('dev'))(window as any).__gl={r:stage.renderer,sc}
  let cover=terrain([]), collapsed=0
  const env=scenery(sc,phone), draw=overlay(stage.hud,phone,i=>!!ctx.players[i]&&!ctx.players[i].bot)
  const fog=new T.FogExp2(0xc4dfe6,.002)
  sc.fog=fog
  const jet=planeModel(), cabin=cabinModel()
  const lamp=new T.PointLight(0xffc783,70,13)
  cabin.add(lamp);lamp.position.set(4,3.4,0);lamp.intensity=26
  sc.add(jet,cabin)
  const tag=(i:number)=>ctx.players[i]?.name??tr('Máy {0}',i+1)
  const tone=(i:number)=>ctx.players[i]?.color??palette[i%8]
  const trip=flights(sc,cabin,i=>({slot:ctx.players[i]?.slot??i%8,color:tone(i)})), rides=garage(sc,cars.length,!phone), sack=packShape()
  const engine=new EngineSound()
  const held=new T.Group(), arm=new T.Group(), tint=ctx.players[mine]?.color??palette[0]
  const mineGun=gunMesh(5,tint);arm.rotation.y=pi;arm.add(mineGun);held.add(arm);cam.add(held)
  let grips:readonly T.Mesh[]=[]
  // Đồ đang dùng cầm trước mặt
  const cloth=new T.MeshLambertMaterial({vertexColors:true}), can=new T.Mesh(canShape(),cloth), pack=new T.Mesh(gear.med,cloth), item=new T.Group();pack.scale.setScalar(.5);pack.position.y=-.1;can.scale.setScalar(.42);can.position.y=-.1;item.add(can,pack,offer(tint));cam.add(item)
  const glow=new T.MeshBasicMaterial({color:0xffd66a,transparent:true,opacity:.95,blending:T.AdditiveBlending,depthWrite:false}), star=new Builder().cone(.05,.34,'#fff',[0,0,.17],[pi/2,0,0],6).cone(.035,.2,'#fff',[.09,0,.05],[0,0,-pi/2],5).cone(.035,.2,'#fff',[-.09,0,.05],[0,0,pi/2],5).cone(.035,.2,'#fff',[0,.09,.05],undefined,5).ball(.05,'#fff',[0,0,.02],undefined,6).build()
  const flash=new T.Mesh(star,glow);arm.add(flash)
  const fx=new Particles(phone?260:500);sc.add(fx.points)
  const sights=new Map<number,number>(), sight=(g:number)=>{ let h=sights.get(g); if(h===undefined){const q=gunShape(g,tint);q.computeBoundingBox();h=q.boundingBox!.max.y;sights.set(g,h)} return h }
  const wasAt=new T.Vector3(),wasTurn=new T.Quaternion(),eyeAt=new T.Vector3(),eyeTurn=new T.Quaternion()
  let lastShotKind='',lastWho=-1,slid=0,slide=0,boom=9,sat=-1
  let holding=-1, sway=0, raise=1, loadAt=-9, tall=1.35, roll=0, lastHp=100
  /** Mức chuyển của từng dáng tay: chạy, thay đạn, dùng đồ, ngắm. */
  const mix={run:0,load:0,use:0,aim:0,slide:0}
  const platedMat=new T.MeshLambertMaterial({vertexColors:true})
  const rigs=Array.from({length:phone?14:24},(_,i)=>{
    const color=tone(i), hero=new Hero(ctx.players[i]?.slot??i%8,color,{shadow:false}), group=new T.Group(), gun=gunMesh(1,color)
    const shadow=blobShadow(.7), vest=new T.Mesh(plate(color),platedMat), fire=new T.Mesh(star,glow)
    gun.scale.setScalar(1.5);gun.rotation.order='YXZ';gun.add(fire);hero.body.add(vest);const pack=new T.Mesh(sack,platedMat);pack.position.set(0,-.12,-.33);pack.rotation.y=pi;pack.scale.setScalar(.8);hero.body.add(pack);hero.root.rotation.order='YXZ'
    hero.root.traverse(o=>{o.castShadow=!phone});gun.castShadow=!phone
    group.add(hero.root,shadow,gun)
    const ally = label('◆','#50ffe3',.65); ally.position.y=2.4;group.add(ally)
    sc.add(group)
    return {hero,group,gun,shadow,ally,vest,pack,fire,color,g:1,last:-1,x:0,z:0,v:0,run:0,kick:0,dead:-1,load:-9,m:0,at:new T.Vector3(-.13,.9,.3),rot:new T.Vector3(.3,0,0)}
  })
  type Rig=typeof rigs[number]
  const grip=new T.Vector3(),to=new T.Vector3(),turn=new T.Vector3()
  /** Dáng cả người và khẩu súng, chuyển êm giữa sẵn sàng, ngắm, chạy nhanh, thay đạn, trượt, dùng đồ. */
  function act(o:Rig,q:Actor,t:number,dt:number,near:boolean){
    const k=Math.min(1,o.v/6), low=q.m&CROUCH&&!(q.m&SLIDE), sprint=q.m&SPRINT&&o.v>3, slide=q.m&SLIDE, busy=q.m&USING, load=q.m&LOADING, aim=(q.m&AIMING||o.kick>0)&&!load&&!busy
    if(load&&!(o.m&LOADING))o.load=t
    o.m=q.m;o.run+=o.v*dt*1.75
    const legs=o.v>.4?POSES.run(o.run,low?.45:.35+k*.6):POSES.idle(t+o.last), sit=POSES.crouch()
    const pose:Pose={b:[legs.b![0]*.6-q.p*.22,aim?.16:0,0,legs.b![3]],h:[-q.p*.5-.04,aim?-.12:0,aim?-.1:0],ll:legs.ll,rl:legs.rl,l:[-1.3,-.4,-.5],r:[-1.1,.05,-.6]}
    if(low){pose.b=[.26-q.p*.2,pose.b![1],0,-.17];pose.h=[-.22-q.p*.5,0,0];if(o.v<.5){pose.ll=sit.ll;pose.rl=sit.rl}else{pose.ll=[legs.ll![0]-.7,0,legs.ll![2]+.9];pose.rl=[legs.rl![0]-.7,0,legs.rl![2]+.9]}}
    if(slide){pose.b=[-.42,0,0,-.3];pose.h=[.3,0,0];pose.ll=[-1.5,.05,.15];pose.rl=[-.8,.2,1.5]}
    if(sprint)pose.b=[.3,Math.sin(o.run)*.16,0,legs.b![3]]
    const drop=slide?-.3:low?-.22:(legs.b![3]??0)*.6, bob=Math.sin(o.run*2)*.02*k
    if(busy){to.set(-.2,.62+drop,.2);turn.set(1.1,.2,0)}
    else if(load){const u=Math.min(1,(t-o.load)/(GUNS[q.g].load*1.15));to.set(-.1,1.0+drop+Math.sin(u*9)*.015,.3);turn.set(-.42-q.p*.4,.25,.42)}
    else if(sprint){to.set(-.08,.92+drop+bob*2,.36);turn.set(-.45,.95,.15)}
    else if(aim){to.set(-.12,1.1+drop,.42-o.kick*.1);turn.set(-q.p-o.kick*.07,0,0)}
    else{to.set(-.15,.94+drop+bob,.33);turn.set(.2-q.p*.5,.42,0)}
    const e=1-Math.exp(-(aim?20:12)*dt);o.at.lerp(to,e);o.rot.lerp(turn,e)
    o.gun.position.copy(o.at);o.gun.rotation.set(o.rot.x,o.rot.y,o.rot.z)
    o.hero.set(pose,dt,18)
    if(!near)return
    // Hai tay bám đúng vào súng; lúc thay đạn tay trái rời súng, xuống thắt lưng lấy băng
    o.group.updateMatrixWorld(true)
    grip.set(0,-.06,-.03);o.hero.reach(1,busy?o.group.localToWorld(grip.set(-.08,1.16+drop+Math.sin(t*3)*.03,.36)):o.gun.localToWorld(grip))
    const u=load?Math.min(1,(t-o.load)/(GUNS[q.g].load*1.15)):0, belt=load?Math.max(0,Math.sin(Math.min(1,u*1.35)*pi)):0
    o.gun.localToWorld(grip.set(.01,-.03-(load?.09:0),load?.14:HOLD[q.g]))
    if(belt>0)grip.lerp(o.group.localToWorld(to.set(.24,.6+drop,.16)),belt)
    if(busy)o.group.localToWorld(grip.set(.16,.96+drop,.3))
    o.hero.reach(0,grip)
  }
  const canopy=parachute(), chutes=Array.from({length:30},()=>{const o=canopy.clone();sc.add(o);return o})
  const crates=Array.from({length:6},()=>{const o=crateModel(),d=canopy.clone(),beam=new T.Mesh(new T.CylinderGeometry(.5,.9,60,10,1,true).translate(0,31,0),new T.MeshBasicMaterial({color:0xff6a4a,transparent:true,opacity:.3,depthWrite:false,side:T.DoubleSide}));sc.add(o,d,beam);return {o,d,beam}})
  const crowd=[true,false].map(armed=>{const m=new T.InstancedMesh(figure(armed),new T.MeshLambertMaterial({vertexColors:true}),100);m.frustumCulled=false;sc.add(m);return m})
  const rocket=new T.Mesh(new Builder().cyl(.52,.52,3,'#e65e30').cone(.55,1.5,'#fff9da',[0,2.2,0]).cone(.42,5,'#ffca3e',[0,-3.9,0],[pi,0,0]).build(),material())
  const missiles=Array.from({length:8},()=>{const m=rocket.clone();sc.add(m);return m})
  const warning=new T.Mesh(new T.CircleGeometry(42,60).rotateX(-pi/2),new T.MeshBasicMaterial({color:0xff2929,opacity:.32,transparent:true,depthWrite:false}))
  sc.add(warning)
  const blasts=Array.from({length:8},()=>{
    const m=new T.Mesh(new T.IcosahedronGeometry(1,1),new T.MeshBasicMaterial({transparent:true,color:0xff7a36,depthWrite:false}))
    sc.add(m);return {m,at:-10}
  })
  const traces=Array.from({length:30},()=>{
    const m=new T.Mesh(new T.CylinderGeometry(.018,.03,1,5).rotateX(pi/2),new T.MeshBasicMaterial({color:0xfff0a0,transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false}))
    sc.add(m);return m
  })
  const muzzle=new T.Vector3()
  /** Đầu nòng của người bắn: súng trên tay mình, súng của nhân vật, hoặc ước lượng khi ở quá xa. */
  function barrel(i:number,q:Actor){
    if(i===mine&&held.visible)return flash.getWorldPosition(muzzle)
    const o=rigs.find(r=>r.last===i&&r.group.visible)
    if(o)return o.gun.localToWorld(muzzle.set(0,.03,TIP[q.g]))
    return muzzle.set(q.x-Math.cos(q.a)*.1+Math.sin(q.a)*.95,q.y+1.12,q.z+Math.sin(q.a)*.1+Math.cos(q.a)*.95)
  }
  const axis=new T.Vector3(0,1,0), dir=new T.Vector3(), dummy=new T.Object3D(), c=new T.Color()
  const pos=new T.Vector3(),where=new T.Vector3()
  const tv=phone?null:booth(stage.hud,stage.renderer.domElement,tag,tone,i=>!!ctx.players[i]&&!ctx.players[i].bot)
  const ghost={} as Actor
  if(tv&&new URLSearchParams(location.search).has('dev'))(window as any).__sr=tv
  let observed=0,switchAt=0,last=-1,lastShot=-1,bang=0,bl=0,kick=0,stepped=0
  let pending:Match['missiles']=[], mx=0, mz=0
  function follow(s:Match) {
    if (phone && mine>=0 && s.actors[mine].f!==OUT) return mine
    if (tv && tv.spec.mode==='one') { if(s.actors[tv.spec.who]?.f!==OUT){switchAt=0;return observed=tv.spec.who} tv.spec.mode='auto';switchAt=0 }
    if (phone && look.step!==stepped) {
      // Bị loại thì bấm Trước/Sau: đồng đội trước, hết đồng đội mới xem người khác
      const live=s.actors.map((_,i)=>i).filter(i=>s.actors[i].f!==OUT), team=live.filter(i=>s.actors[i].team===s.actors[mine]?.team), l=team.length?team:live
      if(l.length)observed=l[((l.indexOf(observed)+look.step-stepped)%l.length+l.length)%l.length]
      stepped=look.step;switchAt=s.time+60
    }
    if (s.time>=switchAt && !s.over || !s.actors[observed] || s.actors[observed].f===OUT) {
      const team=phone&&mine>=0?s.actors[mine].team:-1
      let max=-Infinity
      s.actors.forEach((p,i)=>{
        if(p.f===OUT)return
        const score=(team===p.team?100:0)+(s.shots.some(q=>q.i===i)?10:0)+(p.f===LIVE?2:0)+(ctx.players[i]&&!ctx.players[i].bot?9:0)+p.k*.2
        if(score>max){max=score;observed=i}
      })
      if(tv)tv.spec.who=observed
      switchAt=s.time+8
    }
    return observed
  }
  function carsFrame(s:Match,p:Actor,wide:boolean,dt:number){
    s.cars.forEach((v,i)=>{
      const near=v.hp>0&&dist(v,p)<(wide?320:190);rides.list[i].root.visible=near
      if(!near)return
      const e=i%2?.7:1.3, fx=Math.sin(v.a)*e, fz=Math.cos(v.a)*e, flat=v.y>land(v.x,v.z)+.3, w=.7
      rides.place(i,v.x,v.y,v.z,v.a,v.w,v.s,flat?0:Math.atan2(land(v.x-fx,v.z-fz)-land(v.x+fx,v.z+fz),e*2),flat?0:Math.atan2(land(v.x+Math.cos(v.a)*w,v.z-Math.sin(v.a)*w)-land(v.x-Math.cos(v.a)*w,v.z+Math.sin(v.a)*w),w*2),dt)
    })
  }
  function sceneryFrame(s:Match,p:Actor,wide:boolean){
    const time=s.time
    env.refresh(p,wide,s.taken,s.ruins,time)
    env.frame(p,cam.position,time,wide)
    env.boxes(s.piles,p,wide,tone)
    env.signs.forEach((o,i)=>{o.visible=!s.used.includes(i)})
    crates.forEach((o,i)=>{
      const k=s.crates[i];o.o.visible=!!k&&!k.open;o.d.visible=o.o.visible&&k.y>ground(k.x,k.z)+1.5;o.beam.visible=o.o.visible&&!o.d.visible
      if(o.o.visible){o.o.position.set(k.x,k.y,k.z);o.d.position.copy(o.o.position);o.beam.position.copy(o.o.position)}
    })
    const q=s.zone
    env.gas.position.set(q.x,53,q.z);env.gas.scale.set(q.r,1,q.r)
    env.gas.material.uniforms.t.value=time;env.gas.visible=time>30&&!s.over
    for(let i=0;i<36;i++){
      const t=(i/36+time*.048)%1
      dummy.position.set(lerp(yacht.x,q.x+Math.cos(i*7)*q.r,t),18+Math.sin(pi*t)*34,lerp(yacht.z,q.z+Math.sin(i*7)*q.r,t))
      dummy.scale.setScalar(6+t*22)
      dummy.quaternion.copy(cam.quaternion);dummy.updateMatrix();env.fumes.setMatrixAt(i,dummy.matrix)
    }
    env.fumes.instanceMatrix.needsUpdate=true;dummy.quaternion.identity();env.fumes.visible=time>26&&!s.over
    warning.visible=!!s.red
    if(s.red)warning.position.set(s.red.x,ground(s.red.x,s.red.z)+1,s.red.z)
    for(const m of pending) if(m.at<=time && m.at>last){
      const o=blasts[bl++%blasts.length];o.at=time;o.m.position.set(m.x,ground(m.x,m.z)+2,m.z)
      if(dist(m,p)<140)sfx('boom',.9)
    }
    pending=s.missiles
    for(const o of blasts) {
      const age=time-o.at;o.m.visible=age<1.3
      o.m.scale.setScalar(1+13*Math.sqrt(Math.max(age,0)));o.m.material.opacity=Math.max(0,1-age/1.3)
    }
    missiles.forEach((o,i)=>{
      const m=s.missiles[i];o.visible=!!m && m.at-time<5
      if(!o.visible)return
      const u=1-(m.at-time)/5, y=ground(m.x,m.z)
      o.position.set(lerp(yacht.x,m.x,u),lerp(24,y,u)+440*u*(1-u),lerp(yacht.z,m.z,u))
      o.quaternion.setFromUnitVectors(axis,dir.set(m.x-yacht.x,y-24+440*(1-2*u),m.z-yacht.z).normalize())
    })
    traces.forEach((o,i)=>{
      const q=s.shots[i];o.visible=!!q
      if(!q)return
      const shooter=s.actors[q.i], from=barrel(q.i,shooter)
      // Vệt đạn bay từ đầu nòng tới đích
      const L=dir.set(q.x,q.y,q.z).sub(from).length()||1, headAt=Math.min(L,Math.max(0,time-q.t)*320+3), tail=Math.max(0,headAt-9)
      dir.divideScalar(L);o.visible=tail<L-.1
      o.position.copy(from).addScaledVector(dir,(headAt+tail)/2);o.lookAt(q.x,q.y,q.z);o.scale.z=Math.max(.1,headAt-tail)
      if(q.t>lastShot){
        const d=dist(p,shooter), r=rigs.find(r=>r.last===q.i&&r.group.visible);if(r)r.kick=1
        if(d<130){ fx.emit({x:q.x,y:q.y,z:q.z,n:phone?5:8,spread:1.8,vy:1.4,color:tone(q.i),size:.16,life:.35,gravity:6}) }
        if(d<95)sfx(GUNS[shooter.g].snd,Math.max(.05,.63-d*.0062))
        if(q.i===mine){kick=Math.min(.12,.045+GUNS[shooter.g].kick*1.6);roll+=(Math.sin(q.t*77)>0?1:-1)*.006}
      }
    })
    if(s.shots.length)lastShot=s.shots.at(-1)!.t
    if(s.red && s.red.at>bang){bang=s.red.at;if(dist(s.red,p)<55)sfx('beep')}
  }
  return {
    resize:()=>stage.resize(),dispose:()=>{tv?.dispose();engine.stop();stage.dispose()},
    render(s,dt){
      if(!s.actors.length)return
      if (s.ruins.length!==collapsed) { collapsed=s.ruins.length; cover=terrain(s.ruins) }
      const t=s.time, i=follow(s), roam=tv?.spec.mode==='free'&&t>=INTRO
      if(roam){tv!.fly(dt,(x,z)=>Math.max(land(x,z),0));const f=tv!.spec;Object.assign(ghost,s.actors[i],{x:f.x+Math.sin(f.a)*14,z:f.z+Math.cos(f.a)*14,y:f.y,a:f.a,p:f.p,f:LIVE,v:-1})}
      const p=roam?ghost:s.actors[i], own=phone && mine===i && look.active
      if(own&&dt>0&&!look.drag){
        // Không kéo thì góc nhìn tự về hướng xe chạy, hoặc hướng cửa sau lúc đứng dậy
        const back=(a:number,q:number,f:number)=>{const e=1-Math.exp(-dt*f);look.a=wrapAngle(look.a+wrapAngle(a-look.a)*e);look.p+=(q-look.p)*e}
        if(p.v>=0&&(Math.abs(s.cars[p.v].s)>1||sat!==p.v))back(s.cars[p.v].a,-.04,sat!==p.v?60:3)
        else if(p.f===ABOARD&&t>6.2&&t<9.5)back(-pi/2,-.16,1.6)
        else if(p.v===-2&&sat!==-2)back(lift(s.over!,t).a,-.12,60)
      }
      sat=p.v
      const yaw=own?look.a:p.a, pitch=own?look.p:p.p, aiming=own&&look.aim
      const first=own && p.f===LIVE && p.v===-1, aboard=p.f===ABOARD
      const wide=p.f<LIVE||p.y>60
      if(dt>0){const w=roam?0:p.m;const go=(k:keyof typeof mix,v:number|boolean,f:number)=>{mix[k]+=((v?1:0)-mix[k])*Math.min(1,dt*f)};go('run',w&SPRINT,9);go('slide',w&SLIDE,12);go('use',w&USING,10);go('load',w&LOADING,11);tall+=((w&(CROUCH|SLIDE)?.95:1.35)-tall)*Math.min(1,dt*12);roll*=Math.exp(-dt*9)}
      if(own&&p.hp<lastHp-3)roll+=(p.hp%2?1:-1)*.03;lastHp=p.hp
      const fan=s.over?Math.max(0,1-Math.hypot(trip.bird.position.x-p.x,trip.bird.position.z-p.z,trip.bird.position.y-p.y)/120):0
      if (dt>0 && (aboard || p.v>=0 || fan>0)) { if(p.v>=0){const v=Math.abs(s.cars[p.v].s)/(p.v%2?19:15);engine.set(.3+v*.6,.07+v*.05)} else engine.set(aboard?.32:.5,aboard?.1:.03+fan*fan*.13) }
      else engine.stop()
      const plane=route(t)
      jet.position.set(plane.x+Math.max(0,t-INTRO-FLY)*SPEED,plane.y,0)
      jet.visible=t>=INTRO && t<FLY+INTRO+15
      cabin.position.copy(jet.position)
      const seat=trip.plane(s,dt,jet.position,p.team,own&&aboard?i:-1);trip.lift(s,dt)
      fog.density=wide?.0008:!s.over&&dist(p,s.zone)>s.zone.r?.034:.0024
      fog.color.set(!s.over&&dist(p,s.zone)>s.zone.r?0xaaca34:0xc4dfe6)
      let shot='',blend=.9
      const face=()=>dir.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
      if(roam) {
        const f=tv!.spec;cam.position.set(f.x,f.y,f.z);where.copy(cam.position).add(dir.set(Math.sin(f.a)*Math.cos(f.p),Math.sin(f.p),Math.cos(f.a)*Math.cos(f.p)));shot='roam'
      } else if(aboard&&own) {
        // Ngồi trong khoang, tự nhìn quanh, rồi đứng ở mép cửa cho tới khi nhảy
        cam.position.copy(seat);where.copy(seat).add(face());shot='seat'
      } else if(aboard) {
        // Một cú máy liền: từ trong khoang trôi qua cửa sau ra ngoài
        const go=ease(INTRO-1,INTRO+3.5,t), up=ease(INTRO+2,INTRO+7,t)
        cam.position.set(plane.x+lerp(6.4-t*.25,-29,go),plane.y+lerp(2.2,3,go)+up*17,lerp(.5,0,go)+ease(INTRO+1,INTRO+6,t)*27)
        where.set(plane.x+lerp(-10,2,up),plane.y+1.3-up*9,-up*6);shot='jet'
      } else if(p.v===-2) {
        const h=trip.bird, far=s.over&&s.over.go>0?Math.max(0,t-s.over.go):0
        if(own){cam.position.set(p.x,p.y+.98,p.z);where.copy(cam.position).add(face())}
        else{cam.position.set(4+far*.5,3+far*.35,11+far*1.6).applyAxisAngle(axis,h.rotation.y).add(h.position);cam.position.y=Math.max(cam.position.y,land(cam.position.x,cam.position.z)+1);where.copy(h.position);where.y+=1.8}
        shot='lift';blend=1.4
      } else if(first) {
        cam.position.set(p.x,p.y+tall+Math.abs(Math.sin(sway))*.035*mix.run,p.z)
        where.copy(cam.position).add(dir.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)));shot='eye';blend=.45
      } else {
        shot=p.f<LIVE?'fall':p.v>=0?'car':'foot'
        const a=p.v>=0&&!own?s.cars[p.v].a:yaw
        const air=p.f<LIVE, d=air?10:p.v>=0?(p.v%2?5.4:7):3.7
        const tilt=air?clamp(.58-pitch,.18,1.17):p.v>=0?clamp(.3-pitch,.12,1):.29
        pos.set(p.x-Math.sin(a)*d*Math.cos(tilt),p.y+1.7+Math.sin(tilt)*d,p.z-Math.cos(a)*d*Math.cos(tilt))
        pos.y=Math.max(pos.y,land(pos.x,pos.z)+1.2)
        // Move the chase camera in front of a wall before it can block the driver.
        if (!air) {
          dir.set(p.x,p.y+1.45,p.z)
          const range=pos.distanceTo(dir)
          const delta=pos.clone().sub(dir).normalize()
          const obstacle=cover.ray(dir.x,dir.y,dir.z,delta.x,delta.y,delta.z,range)
          if (obstacle.n>=0) {
            boom=Math.min(boom,Math.max(.6,obstacle.t-.5))
          }
          // Vướng tường thì kéo máy lại ngay, hết vướng thì lùi ra từ từ
          boom=Math.min(range,boom);pos.copy(dir).addScaledVector(delta,boom);boom+=dt*5
        }
        // Nhìn qua vai, súng và hướng ngắm nằm gọn trong khung
        if(!air&&p.v===-1){pos.x-=Math.cos(a)*1.05;pos.z+=Math.sin(a)*1.05;pos.y-=.25}
        cam.position.copy(pos);where.set(p.x+Math.sin(a)*2,p.y+1.2-(air?1.8:0),p.z+Math.cos(a)*2)
        if(p.v>=0)where.set(p.x+Math.sin(a)*3,p.y+1.35,p.z+Math.cos(a)*3)
        if(!air&&p.v===-1)where.set(p.x+Math.sin(a)*9-Math.cos(a)*.75,p.y+1.25+Math.sin(pitch)*8,p.z+Math.cos(a)*9+Math.sin(a)*.75)
      }
      const pace=p.v>=0?Math.min(9,Math.abs(s.cars[p.v].s)*.55):0
      cam.fov+=((first && aiming ? 72/GUNS[p.g].zoom : 72+mix.run*7+mix.slide*6+pace)-cam.fov)*Math.min(1,dt*(first?13:4))
      look.zoom=72/cam.fov
      cam.lookAt(where)
      // Đổi góc máy (lên xe, nhảy khỏi máy bay, lên trực thăng) thì lướt sang chứ không cắt cảnh
      if(shot!==lastShotKind||i!==lastWho){
        slid=0;slide=0;wasAt.copy(eyeAt).sub(cam.position);wasTurn.copy(eyeTurn)
        if(lastShotKind&&(i===lastWho||s.over)&&wasAt.length()<70&&shot!=='roam'&&lastShotKind!=='roam')slid=blend
        lastShotKind=shot;lastWho=i
      }
      if(slid>0&&(slide+=dt)<slid){const u=slide/slid,e=1-u*u*(3-2*u);cam.position.addScaledVector(wasAt,e);cam.quaternion.slerp(wasTurn,e)}else slid=0
      eyeAt.copy(cam.position);eyeTurn.copy(cam.quaternion)
      const lx=cam.position.x-plane.x,inside=t<INTRO+FLY+2&&lx>-10.2&&lx<10&&Math.abs(cam.position.y-plane.y-2)<2.6&&Math.abs(cam.position.z)<3.5
      cabin.visible=inside||own&&aboard;if(cabin.visible)jet.visible=false
      if(first)cam.rotateZ(roll+mix.slide*.05)
      kick=Math.max(0,kick-dt*.75)
      const scoped=mix.aim>.75&&GUNS[p.g].scope
      held.visible=first&&!scoped
      if(holding!==p.g){
        holding=p.g;raise=1;mineGun.geometry=gunShape(p.g,tint)
        for(const m of grips){m.geometry.dispose();arm.remove(m)}
        grips=hands(p.g,tint);arm.add(...grips);flash.position.set(0,.03,TIP[p.g])
      }
      if(first){
        raise=Math.max(0,raise-dt*2.6)
        if(p.m&LOADING){if(loadAt<0)loadAt=t}else loadAt=-9
        const pace=Math.hypot(p.x-mx,p.z-mz)/Math.max(dt,.001);sway+=dt*(pace>.6?3.2+Math.min(pace,8)*1.15:1.5)
        mix.aim+=((aiming&&!(p.m&LOADING)?1:0)-mix.aim)*Math.min(1,dt*13)
        const A=mix.aim,r=mix.run*(1-A),l=mix.load,q=mix.use,amp=(pace>.6?.011:.0035)*(1-A*.85)*(1+r*1.8), u=loadAt<0?1:Math.min(1,(t-loadAt)/(GUNS[p.g].load*1.15))
        // Thay đạn: nghiêng súng, tay trái rút băng cũ, lấy băng mới, đẩy vào rồi lên đạn
        const out=Math.max(0,Math.sin(Math.min(1,u*1.45)*pi))*l, slap=l*Math.max(0,Math.sin((u-.66)*26))*Math.max(0,1-Math.abs(u-.72)*9)
        const down=raise*raise*.42+q*.4
        held.position.set(.15*(1-A)-r*.07-l*.045+Math.cos(sway)*amp,(-.2*(1-A)-A*(.02+sight(p.g)))-r*.03+l*.05+slap*.02-down+Math.abs(Math.sin(sway))*amp*1.2,-.4+A*.06+kick*(1-A*.4)-l*.03)
        held.rotation.set(kick*.9-raise*.7-q*.5+l*.32+r*.2,r*.85+l*.24,-l*.5-r*.14+mix.slide*-.25*(1-A))
        const left=grips[1];if(left){left.position.set(-out*.12,-out*.42,-out*.2);left.rotation.z=out*.5}
        flash.visible=kick>.05&&!scoped;flash.scale.setScalar(.7+kick*7);flash.rotation.z=t*91
        item.visible=q>.05;can.visible=p.f===LIVE&&look.using==='drink';pack.visible=!can.visible
        item.position.set(.05,-.55+q*.36+Math.sin(t*3)*.01*q,-.5);item.rotation.set(can.visible?.35*q:.5,can.visible?0:t*.4,0)
      } else item.visible=false
      mx=p.x;mz=p.z
      if(own&&first){
        // Trợ ngắm: tâm lướt gần địch thì vuốt chậm lại; nằm trên địch thì cho tay cầm biết để tự bắn
        face();let near=9,who:Actor|undefined
        for(const q of s.actors){
          if(q.team===p.team||q.f===OUT||q.f===ABOARD)continue
          const x=q.x-cam.position.x,y=q.y+(q.f===DOWN?.4:.95)-cam.position.y,z=q.z-cam.position.z,l=x*dir.x+y*dir.y+z*dir.z
          if(l<1||l>110)continue
          const side=Math.hypot(x-dir.x*l,z-dir.z*l),rise=Math.abs(y-dir.y*l),d=Math.max(side/.42,rise/.8)
          if(d<near&&side<2.4){near=d;who=q}
        }
        const seen=!!who&&near<3&&clear(cover,p,who);look.slow=!seen?1:near<1.4?.55:.78;look.hot=seen&&near<1&&(!GUNS[p.g].scope||mix.aim>.8)
      }else{look.hot=false;look.slow=1}
      carsFrame(s,p,wide,dt)
      const order=s.actors.map((q,j)=>({q,j,d:dist(p,q)})).filter(({q,j,d})=>q.f!==OUT&&q.f!==ABOARD&&(!(first||own&&p.v===-2)||i!==j)&&(wide||d<260)).sort((a,b)=>a.d-b.d)
      let chute=0;const far=[0,0]
      rigs.forEach(o=>{o.group.visible=false;o.kick=Math.max(0,o.kick-dt*6)})
      chutes.forEach(o=>o.visible=false)
      // Người vừa gục giữ nguyên bộ xương để diễn cho hết cú ngã, rồi mới thành hòm đồ
      const falling=new Set<Rig>()
      for(const o of rigs){
        const q=s.actors[o.last]
        if(!q||q.f!==OUT){o.dead=-1;continue}
        if(o.dead<0)o.dead=t
        const age=t-o.dead;if(age>2.1||age<0||o.last===i&&first)continue
        const k=Math.min(1,age/.45),g=Math.max(0,(age-1.7)/.4)
        falling.add(o);o.group.visible=true;o.gun.visible=o.ally.visible=o.fire.visible=false;o.shadow.visible=false
        o.group.scale.setScalar(Math.max(.01,1-g));o.hero.root.rotation.x=-1.45*k*k;o.hero.root.position.y=.18*k+Math.sin(k*pi)*.28
        o.hero.pose(k<1?'flail':'limp',t,dt)
      }
      const close=order.filter(({d})=>d<(wide?60:95)).slice(0,rigs.length-ctx.players.length-Math.min(3,falling.size))
      const reserved=new Set(close.map(({j})=>j))
      order.forEach(({q,j,d})=>{
        if (q.f===GLIDE && chute<chutes.length) {
          const o=chutes[chute++];o.visible=true;o.position.set(q.x,q.y,q.z);o.rotation.y=q.a
        }
        const near=d<95||j<ctx.players.length&&!ctx.players[j].bot&&d<140
        const o=!near?undefined:j<ctx.players.length ? rigs[j] : reserved.has(j) ? rigs.find((r,k)=>k>=ctx.players.length&&r.last===j&&!falling.has(r)) ??
          rigs.find((r,k)=>k>=ctx.players.length&&!r.group.visible&&!reserved.has(r.last)) : undefined
        const air=q.f===DIVE||q.f===GLIDE
        if(!o) {
          const k=air||q.f===DOWN||q.v>=0?1:0
          dummy.position.set(q.x,q.y,q.z);dummy.rotation.set(q.f===DOWN?1.3:0,q.a,0);dummy.scale.setScalar(d>150?1.35:1.05);dummy.updateMatrix()
          crowd[k].setMatrixAt(far[k],dummy.matrix);crowd[k].setColorAt(far[k]++,c.set(j<ctx.players.length?tone(j):palette[q.team%8]));return
        }
        const fresh=o.last!==j, gone=fresh?0:Math.hypot(q.x-o.x,q.z-o.z)
        if(dt>0)o.v=fresh?0:o.v+(Math.min(12,gone/dt)-o.v)*Math.min(1,dt*10)
        if(fresh){o.kick=0;o.load=-9;o.m=0}
        o.last=j;o.x=q.x;o.z=q.z
        o.group.visible=true;o.group.position.set(q.x,q.y,q.z);o.group.rotation.set(0,q.a,0);o.group.scale.setScalar(1)
        o.hero.root.position.set(0,0,0);o.hero.root.rotation.set(0,0,0)
        const armed=q.f===LIVE&&q.v===-1
        if(o.g!==q.g){o.g=q.g;o.gun.geometry=gunShape(q.g,o.color);o.fire.position.set(0,.03,TIP[q.g])}
        o.gun.visible=armed;o.vest.visible=!!(q.m&PLATED);o.pack.visible=!!(q.m&PACKED)
        if(armed)act(o,q,t,dt,d<48)
        else if(q.f===DOWN){
          // Ngã quỵ: bò sấp, tay với lên trước
          const u=Math.sin(t*3.2+j)
          o.hero.root.rotation.x=1.32;o.hero.root.position.y=.24;o.hero.set({b:[0,u*.1,0,0],h:[-.75,u*.15,0],l:[-2.5+u*.4,.3,-.5],r:[-2.5-u*.4,.3,-.5],ll:[u*.3,.12,.5],rl:[-u*.3,.12,.5]},dt)
        } else if(q.v>=0&&rides.list[q.v]?.root.visible)rides.drive(q.v,o,wrapAngle((q===p&&own?look.a:q.a)-s.cars[q.v].a),q===p&&own?look.p:q.p,dt)
        else if(q.v===-2){o.group.quaternion.copy(trip.bird.quaternion);const wave=s.over!.go>0&&t>s.over!.go+1&&j%2===0;o.hero.root.position.y=wave?-.02:0;o.hero.pose(wave?'cheer':'sit',t*(wave?.7:1)+j,dt)}
        else if(q.f===GLIDE)o.hero.pose('hang',t,dt)
        else {o.hero.root.rotation.x=1.15;o.hero.pose('fall',t,dt)}
        o.fire.visible=armed&&o.kick>.6;o.fire.rotation.z=t*83;o.fire.scale.setScalar(1.2+o.kick)
        o.shadow.visible=!air&&q.v===-1
        o.ally.visible=!roam&&q.team===p.team&&i!==j
        o.ally.material.color.set(q.f===DOWN?0xff5030:0xffffff)
      })
      crowd.forEach((m,k)=>{m.count=far[k];m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true})
      sceneryFrame(s,p,wide)
      fx.update(dt)
      stage.render([cam],[{x:0,y:0,w:stage.W,h:stage.H}],dt)
      draw(s,p,tag,i,yaw,first&&!!scoped,roam,!!tv?.spec.map)
      tv?.draw(s,i)
      last=t
    }
  }
}

