import * as T from 'three'
import { clamp, lerp, tr, type GameView, type ViewCtx } from '@arcade/sdk'
import { Builder, Hero, label, blobShadow, POSES, Stage } from '@arcade/kit3d'
import { EngineSound, sfx } from '@arcade/sdk/audio'
import { GUNS } from '../fps/kit'
import { dist, ground, land, route, terrain, yacht } from './island'
import { ABOARD, DIVE, DOWN, GLIDE, LIVE, OUT, type Actor, type Match } from './sim'
import { cabinModel, crateModel, gunMesh, gunShape, material, parachute, planeModel } from './craft'
import { scenery } from './scenery'
import { overlay } from './hud'
import { look } from './look'

const palette=['#ff5247','#44bfff','#e0c44d','#da70f2','#0bcdb8','#ff8848','#f397bd','#b5d851']
const pi=Math.PI
export function createView(el:HTMLElement,ctx:ViewCtx):GameView<Match>{
  const phone=ctx.mode==='phone', mine=ctx.players.findIndex(p=>p.id===ctx.focus)
  const stage=new Stage(el,{maxDpr:phone?1.15:1.4,shadows:true}), sc=stage.scene
  const cam=new T.PerspectiveCamera(72,1,.15,1750)
  sc.add(cam)
  if(new URLSearchParams(location.search).has('dev'))(window as any).__gl={r:stage.renderer,sc}
  let cover=terrain([]), collapsed=0
  const env=scenery(sc,phone), draw=overlay(stage.hud,phone)
  const fog=new T.FogExp2(0xc4dfe6,.002)
  sc.fog=fog
  const jet=planeModel(), cabin=cabinModel()
  const lamp=new T.PointLight(0xffc783,70,13)
  cabin.add(lamp);lamp.position.set(1,3,0)
  const pilots=Array.from({length:6},(_,i)=>{
    const h=new Hero(i,palette[i],{shadow:false})
    h.root.position.set(1+Math.floor(i/2)*2,.79,(i%2?1:-1)*2.42)
    h.root.rotation.y=i%2 ? pi : 0;cabin.add(h.root);return h
  })
  sc.add(jet,cabin)
  const engine=new EngineSound()
  const held=new T.Group(), tint=ctx.players[mine]?.color??palette[0]
  const mineGun=gunMesh(5,tint);mineGun.rotation.y=pi;held.add(mineGun);cam.add(held)
  const flash=new T.Mesh(new T.IcosahedronGeometry(.09,0),new T.MeshBasicMaterial({color:0xffe27a}));held.add(flash)
  const sights=new Map<number,number>(), sight=(g:number)=>{ let h=sights.get(g); if(h===undefined){const q=gunShape(g,tint);q.computeBoundingBox();h=q.boundingBox!.max.y;sights.set(g,h)} return h }
  let holding=-1, sway=0
  const tag=(i:number)=>ctx.players[i]?.name??tr('Máy {0}',i+1)
  const rigs=Array.from({length:phone?12:20},(_,i)=>{
    const hero=new Hero(ctx.players[i]?.slot??i%8,ctx.players[i]?.color??palette[i%8],{shadow:false}), group=new T.Group(), color=ctx.players[i]?.color??palette[i%8], gun=gunMesh(1,color)
    const shadow=blobShadow(.7)
    gun.position.set(-.18,.98,.3);gun.scale.setScalar(1.05);hero.root.traverse(o=>{o.castShadow=!phone})
    group.add(hero.root,shadow,gun)
    const ally = label('◆','#50ffe3',.65); ally.position.y=2.4;group.add(ally)
    sc.add(group)
    return {hero,group,gun,shadow,ally,color,g:1,last:-1,x:0,z:0}
  })
  const canopy=parachute(), chutes=Array.from({length:30},()=>{const o=canopy.clone();sc.add(o);return o})
  const crates=Array.from({length:6},()=>{const o=crateModel(),d=canopy.clone(),beam=new T.Mesh(new T.CylinderGeometry(.5,.9,60,10,1,true).translate(0,31,0),new T.MeshBasicMaterial({color:0xff6a4a,transparent:true,opacity:.3,depthWrite:false,side:T.DoubleSide}));sc.add(o,d,beam);return {o,d,beam}})
  const distant=new T.InstancedMesh(new T.CapsuleGeometry(.42,.9,2,5),new T.MeshLambertMaterial(),100)
  distant.frustumCulled=false;sc.add(distant)
  const rocket=new T.Mesh(new Builder().cyl(.52,.52,3,'#e65e30').cone(.55,1.5,'#fff9da',[0,2.2,0]).cone(.42,5,'#ffca3e',[0,-3.9,0],[pi,0,0]).build(),material())
  const missiles=Array.from({length:8},()=>{const m=rocket.clone();sc.add(m);return m})
  const warning=new T.Mesh(new T.CircleGeometry(42,60).rotateX(-pi/2),new T.MeshBasicMaterial({color:0xff2929,opacity:.32,transparent:true,depthWrite:false}))
  sc.add(warning)
  const blasts=Array.from({length:8},()=>{
    const m=new T.Mesh(new T.IcosahedronGeometry(1,1),new T.MeshBasicMaterial({transparent:true,color:0xff7a36,depthWrite:false}))
    sc.add(m);return {m,at:-10}
  })
  const traces=Array.from({length:30},()=>{
    const m=new T.Mesh(new T.BoxGeometry(.04,.04,1),new T.MeshBasicMaterial({color:0xffed81}))
    sc.add(m);return m
  })
  const axis=new T.Vector3(0,1,0), dir=new T.Vector3(), dummy=new T.Object3D(), c=new T.Color()
  const pos=new T.Vector3(),where=new T.Vector3()
  let observed=0,switchAt=0,last=-1,lastShot=-1,bang=0,bl=0,kick=0
  let pending:Match['missiles']=[], mx=0, mz=0
  function follow(s:Match) {
    if (phone && mine>=0 && s.actors[mine].f!==OUT) return mine
    if (s.time>=switchAt || !s.actors[observed] || s.actors[observed].f===OUT) {
      const team=phone&&mine>=0?s.actors[mine].team:-1
      let max=-Infinity
      s.actors.forEach((p,i)=>{
        if(p.f===OUT)return
        const score=(team===p.team?100:0)+(s.shots.some(q=>q.i===i)?10:0)+(p.f===LIVE?2:0)+(ctx.players[i]&&!ctx.players[i].bot?3:0)+p.k*.2
        if(score>max){max=score;observed=i}
      })
      switchAt=s.time+5
    }
    return observed
  }
  function sceneryFrame(s:Match,p:Actor,wide:boolean){
    const time=s.time
    env.refresh(p,wide,s.taken,s.ruins,time)
    env.frame(p,cam.position,time,wide)
    env.signs.forEach((o,i)=>{o.visible=!s.used.includes(i)})
    env.vehicles.forEach((o,i)=>{
      const v=s.cars[i], at=s.actors[v.driver]??v, near=dist(at,p)<(wide?320:190)
      o.visible=v.hp>0&&near
      if(!near)return
      // Đang có người lái thì bám theo người đó cho mượt
      const y=v.driver>=0?at.y-.65:v.y, fx=Math.sin(v.a)*1.3, fz=Math.cos(v.a)*1.3
      o.position.set(at.x,y,at.z);o.rotation.order='YXZ';o.rotation.y=v.a
      o.rotation.x=y>land(at.x,at.z)+.3?0:Math.atan2(land(at.x-fx,at.z-fz)-land(at.x+fx,at.z+fz),2.6)
    })
    crates.forEach((o,i)=>{
      const k=s.crates[i];o.o.visible=!!k&&!k.open;o.d.visible=o.o.visible&&k.y>ground(k.x,k.z)+1.5;o.beam.visible=o.o.visible&&!o.d.visible
      if(o.o.visible){o.o.position.set(k.x,k.y,k.z);o.d.position.copy(o.o.position);o.beam.position.copy(o.o.position)}
    })
    const q=s.zone
    env.gas.position.set(q.x,53,q.z);env.gas.scale.set(q.r,1,q.r)
    env.gas.material.uniforms.t.value=time;env.gas.visible=time>30
    for(let i=0;i<36;i++){
      const t=(i/36+time*.048)%1
      dummy.position.set(lerp(yacht.x,q.x+Math.cos(i*7)*q.r,t),18+Math.sin(pi*t)*34,lerp(yacht.z,q.z+Math.sin(i*7)*q.r,t))
      dummy.scale.setScalar(6+t*22)
      dummy.quaternion.copy(cam.quaternion);dummy.updateMatrix();env.fumes.setMatrixAt(i,dummy.matrix)
    }
    env.fumes.instanceMatrix.needsUpdate=true;dummy.quaternion.identity();env.fumes.visible=time>26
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
      const shooter=s.actors[q.i]
      const dx=q.x-shooter.x,dy=q.y-shooter.y-1.35,dz=q.z-shooter.z
      o.position.set(q.x-dx*.45,q.y-dy*.45,q.z-dz*.45)
      o.lookAt(q.x,q.y,q.z);o.scale.z=Math.hypot(dx,dy,dz)*.9
      if(q.t>lastShot && dist(p,shooter)<68){
        sfx(GUNS[shooter.g].snd,Math.max(.08,.63-dist(p,shooter)*.009))
        if (q.i===mine)kick=.08
      }
    })
    if(s.shots.length)lastShot=s.shots.at(-1)!.t
    if(s.red && s.red.at>bang){bang=s.red.at;if(dist(s.red,p)<55)sfx('beep')}
  }
  return {
    resize:()=>stage.resize(),dispose:()=>{engine.stop();stage.dispose()},
    render(s,dt){
      if(!s.actors.length)return
      if (s.ruins.length!==collapsed) { collapsed=s.ruins.length; cover=terrain(s.ruins) }
      const t=s.time, i=follow(s), p=s.actors[i], own=phone && mine===i && look.active
      const yaw=own?look.a:p.a, pitch=own?look.p:p.p, aiming=own&&look.aim
      const first=own && p.f===LIVE && p.v<0, aboard=p.f===ABOARD
      const wide=p.f<LIVE||p.y>60
      if (dt>0 && (aboard || p.v>=0)) engine.set(aboard?.32:.64,.11)
      else engine.stop()
      const plane=route(t)
      jet.position.set(plane.x+Math.max(0,t-25)*38,plane.y,0)
      jet.visible=t>=5 && t<41
      cabin.visible=t<5
      cabin.position.copy(jet.position)
      fog.density=wide?.0008:dist(p,s.zone)>s.zone.r?.034:.0024
      fog.color.set(dist(p,s.zone)>s.zone.r?0xaaca34:0xc4dfe6)
      if(t<5) {
        pilots.forEach((h,k)=>h.pose('idle',t+k,dt))
        cam.position.set(plane.x+7.4-t*1.32,177.1+Math.sin(t*5)*.08,.16)
        where.set(plane.x-9,176,0)
      } else if(aboard) {
        cam.position.set(plane.x-28,plane.y+21,26)
        where.set(plane.x+14,plane.y-10,-7)
      } else if(first) {
        cam.position.set(p.x,p.y+1.35,p.z)
        where.copy(cam.position).add(dir.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)))
      } else {
        const a=p.v>=0?s.cars[p.v].a:yaw
        const air=p.f<LIVE, d=air?10:p.v>=0?7:4.4
        const tilt=air?clamp(.58-pitch,.18,1.17):.29
        pos.set(p.x-Math.sin(a)*d*Math.cos(tilt),p.y+1.7+Math.sin(tilt)*d,p.z-Math.cos(a)*d*Math.cos(tilt))
        pos.y=Math.max(pos.y,land(pos.x,pos.z)+1.2)
        // Move the chase camera in front of a wall before it can block the driver.
        if (!air) {
          dir.set(p.x,p.y+1.45,p.z)
          const range=pos.distanceTo(dir)
          const delta=pos.clone().sub(dir).normalize()
          const obstacle=cover.ray(dir.x,dir.y,dir.z,delta.x,delta.y,delta.z,range)
          if (obstacle.n>=0) {
            pos.copy(dir).addScaledVector(delta,Math.max(0,obstacle.t-.5))
            if (p.v>=0) pos.y=Math.max(pos.y,p.y+2.8)
          }
        }
        cam.position.copy(pos);where.set(p.x+Math.sin(a)*2,p.y+1.2-(air?1.8:0),p.z+Math.cos(a)*2)
      }
      cam.fov+=((first && aiming ? 72/GUNS[p.g].zoom : 72)-cam.fov)*(first?Math.min(1,dt*16):1)
      cam.lookAt(where)
      kick=Math.max(0,kick-dt*.6)
      held.visible=first && !(aiming && GUNS[p.g].scope)
      if(holding!==p.g){holding=p.g;mineGun.geometry=gunShape(p.g,tint);const q=mineGun.geometry;q.computeBoundingBox();flash.position.set(0,.05,-q.boundingBox!.max.z)}
      const step=Math.hypot(p.x-mx,p.z-mz)>.01;mx=p.x;mz=p.z;sway+=dt*(step?9:1.6)
      const amp=aiming?.002:step?.012:.004, k=Math.min(1,dt*14)
      held.position.x+=((aiming?0:.17)+Math.cos(sway)*amp-held.position.x)*k
      held.position.y+=((aiming?-.02-sight(p.g):-.21)+Math.abs(Math.sin(sway))*amp-held.position.y)*k
      held.position.z=(aiming?-.36:-.44)+kick;held.rotation.x=kick*.8
      flash.visible=kick>.05;flash.scale.setScalar(1+kick*14)
      sceneryFrame(s,p,wide)
      const order=s.actors.map((q,j)=>({q,j,d:dist(p,q)})).filter(({q,j,d})=>q.f!==OUT&&q.f!==ABOARD&&(!first||i!==j)&&(wide||d<215)).sort((a,b)=>a.d-b.d)
      let far=0,chute=0
      rigs.forEach(o=>o.group.visible=false)
      chutes.forEach(o=>o.visible=false)
      const close=order.filter(({d})=>d<80).slice(0,rigs.length-ctx.players.length)
      const reserved=new Set(close.map(({j})=>j))
      order.forEach(({q,j,d})=>{
        if (q.f===GLIDE && chute<chutes.length) {
          const o=chutes[chute++];o.visible=true;o.position.set(q.x,q.y,q.z);o.rotation.y=q.a
        }
        const o=j<ctx.players.length ? rigs[j] : rigs.find(r=>r.last===j) ??
          rigs.find((r,k)=>k>=ctx.players.length&&!r.group.visible&&!reserved.has(r.last))
        if(!o || d>80 || (j>=ctx.players.length&&!reserved.has(j))) {
          dummy.position.set(q.x,q.y+.9,q.z);dummy.scale.setScalar(d>150?1.8:1);dummy.updateMatrix()
          distant.setMatrixAt(far,dummy.matrix);distant.setColorAt(far++,c.set(palette[q.team%8]));return
        }
        const air=q.f===DIVE||q.f===GLIDE
        const moving=o.last===j && Math.hypot(q.x-o.x,q.z-o.z)>.013
        o.last=j;o.x=q.x;o.z=q.z
        o.group.visible=true;o.group.position.set(q.x,q.y,q.z);o.group.rotation.y=q.a
        o.group.scale.setScalar(q.f===DOWN?.58:1)
        if(!air && q.f===LIVE && q.v<0) {
          const pose = moving ? POSES.run(t*12) : POSES.idle(t)
          o.hero.set({...pose,l:[-1.22,.9,-.22],r:[-1.16,1,.25],h:[-q.p,0,0]},dt)
        } else o.hero.pose(q.f===DOWN?'sad':air?'jump':moving?'run':'idle',moving?t*12:t,dt)
        if(o.g!==q.g){o.g=q.g;o.gun.geometry=gunShape(q.g,o.color)}
        o.gun.visible=q.f===LIVE&&q.v<0;o.shadow.visible=!air
        o.ally.visible=q.team===p.team&&i!==j
        o.ally.material.color.set(q.f===DOWN?0xff5030:0xffffff)
      })
      distant.count=far;distant.instanceMatrix.needsUpdate=true
      if(distant.instanceColor)distant.instanceColor.needsUpdate=true
      stage.render([cam],[{x:0,y:0,w:stage.W,h:stage.H}],dt)
      draw(s,p,tag,i,yaw,first&&aiming&&!!GUNS[p.g].scope)
      last=t
    }
  }
}

