import * as T from 'three'
import { clamp, getGfx, lerp, tr, wrapAngle, type GameView, type ViewCtx } from '@arcade/sdk'
import { Builder, Hero, petNo, label, blobShadow, Particles, POSES, Stage, tint as dye, type Pose } from '@arcade/kit3d'
import { EngineSound, sfx } from '@arcade/sdk/audio'
import { say } from '@arcade/sdk/speech'
import { veiled } from '../fps/bombs'
import { slain } from '../fps/slain'
import { Clouds } from '../fps/clouds'
import { GUNS } from './guns'
import { cars, clear, dist, fences, FLY, ground, houses, INTRO, land, lift, loadMap, mapId, route, SPEED, terrain, yacht } from './island'
import { flights, GO, EXIT } from './cine'
import { ears } from './sounds'
import { rubble } from './rubble'
import { has, MELEE, USE, P_MUTE, P_SIGHT, zoomOf } from './items'
import { aid, arc, bladeShape, fists, kitShape, topOf, weaponIcon, weaponName } from './arms'
import { garage } from './rides'
import { ABOARD, AIMING, CROUCH, DIVE, DOWN, GLIDE, LIVE, LOADING, OUT, PACKED, PLATED, SLIDE, SPRINT, TOUGH, BURN, USING, PRONE, PLATING, vest, FIST, SWING, SIP, blade, parts, tilt, type Actor, type Match } from './sim'
import { cabinModel, canShape, crateModel, figure, gunMesh, gunShape, hands, HOLD, material, offer, packShape, parachute, planeModel, plate, plateShape, TIP } from './craft'
import { gear } from './models'
import { booth } from './tv'
import { dossier } from './dossier'
import { scenery } from './scenery'
import { overlay } from './hud'
import { look } from './look'

const palette=['#ff5247','#44bfff','#e0c44d','#da70f2','#0bcdb8','#ff8848','#f397bd','#b5d851']
const pi=Math.PI
const ease=(a:number,b:number,t:number)=>{const u=clamp((t-a)/(b-a),0,1);return u*u*(3-2*u)}
export function createView(el:HTMLElement,ctx:ViewCtx):GameView<Match>{
  loadMap(ctx.options.map)
  // Việc nặng nhẹ theo sức máy: TV ở mức Thấp thì dùng cỡ của điện thoại
  const phone=ctx.mode==='phone', few=phone||getGfx().lite, mine=ctx.players.findIndex(p=>p.id===ctx.focus)
  const stage=new Stage(el,{maxDpr:few?1.15:1.4,shadows:true}), sc=stage.scene;stage.reach=false;if(few)stage.beat=3
  const cam=new T.PerspectiveCamera(72,1,.15,1750)
  sc.add(cam)
  // Bầu trời hắt lên kim loại súng, kính và lông thú; điện thoại bỏ qua cho nhẹ
  if(!phone)stage.ambient('#4a8fd0','#bfe0ee','#f4e6c4','#6f8a52',.32)
  if(new URLSearchParams(location.search).has('dev'))(window as any).__gl={r:stage.renderer,sc}
  const spot3=new T.Vector3()
  let cover=terrain([]), collapsed=0, broke='', shake=0
  const noise=ears(), junk=rubble(sc,few)
  const env=scenery(sc,few), draw=overlay(stage.hud,phone,i=>!!ctx.players[i]&&!ctx.players[i].bot)
  const fog=new T.FogExp2(mapId()==='dao'?0xc4dfe6:0xf0d8b4,.002)
  sc.fog=fog
  const jet=planeModel(), cabin=cabinModel()
  const lamp=new T.PointLight(0xffc783,70,13)
  cabin.add(lamp);lamp.position.set(4,3.4,0);lamp.intensity=26
  sc.add(jet,cabin)
  const tag=(i:number)=>ctx.players[i]?.name??tr('Máy {0}',i+1)
  const tone=(i:number)=>ctx.players[i]?.color??palette[i%8]
  /** Mỗi người một con thú cố định: nhìn gần, nhìn xa hay trong khoang máy bay đều là con đó. */
  const beast=(i:number)=>ctx.players[i]?.slot??i%12
  const trip=flights(sc,cabin,i=>({slot:beast(i),color:tone(i)})), rides=garage(sc,cars.length,!few), sack=packShape()
  const engine=new EngineSound()
  // Lớp mây trắng lướt qua ống kính
  const held=new T.Group(), arm=new T.Group(), tint=ctx.players[mine]?.color??palette[0]
  const mineGun=gunMesh(5,tint), extra=new T.Mesh(kitShape(5,1),mineGun.material);mineGun.add(extra);arm.rotation.y=pi;arm.add(mineGun);held.add(arm);cam.add(held)
  let grips:readonly T.Mesh[]=[]
  // Đồ đang dùng cầm trước mặt
  const cure=aid(tint,canShape(),dye(gear.med,tint),offer(tint)), item=cure.root;cam.add(item)
  let useAt=0,useKind=0,swingAt=-9,ease1=1,swung=false,handSide=0,lastBlow=-1
  const glow=new T.MeshBasicMaterial({color:0xffd66a,transparent:true,opacity:.95,blending:T.AdditiveBlending,depthWrite:false}), star=new Builder().cone(.05,.34,'#fff',[0,0,.17],[pi/2,0,0],6).cone(.035,.2,'#fff',[.09,0,.05],[0,0,-pi/2],5).cone(.035,.2,'#fff',[-.09,0,.05],[0,0,pi/2],5).cone(.035,.2,'#fff',[0,.09,.05],undefined,5).ball(.05,'#fff',[0,0,.02],undefined,6).build()
  const flash=new T.Mesh(star,glow);arm.add(flash)
  const fx=new Particles(few?260:500);sc.add(fx.points)
  const clouds=new Clouds(sc,fx,[dye(gear.molo,'#d8452e'),dye(gear.fog,'#5a8f6a')],1.45,few), murk=document.createElement('div'), known=new Set<string>()
  murk.style.cssText='position:absolute;inset:0;opacity:0;pointer-events:none;background:radial-gradient(#dfe5ea,#a9b2ba)';stage.hud.prepend(murk)
  const wasAt=new T.Vector3(),wasTurn=new T.Quaternion(),eyeAt=new T.Vector3(),eyeTurn=new T.Quaternion()
  let lastShotKind='',lastWho=-1,slid=0,slide=0,boom=9,sat=-1
  let ln=0,eyeY=0,rise=0,dip=0,dipV=0,fallV=0,tip=0
  let holding=-1, sway=0, raise=1, loadAt=-9, tall=1.35, roll=0, lastHp=100
  /** Mức chuyển của từng dáng tay: chạy, thay đạn, dùng đồ, ngắm. */
  const mix={run:0,load:0,use:0,aim:0,slide:0}
  const platedMat=new T.MeshLambertMaterial({vertexColors:true})
  const sipShape=canShape(), rollShape=new Builder().cyl(.16,.16,.2,'#fffaf0',undefined,[0,0,pi/2],14).cyl(.05,.05,.21,'#d8cbb2',undefined,[0,0,pi/2],8).build()
  const rigs=Array.from({length:few?14:24},(_,i)=>{
    const color=tone(i), hero=new Hero(beast(i),color,{shadow:false}), group=new T.Group(), gun=gunMesh(1,color)
    const shadow=blobShadow(.7), vest=new T.Mesh(plate(color),platedMat), fire=new T.Mesh(star,glow)
    const bits=new T.Mesh(kitShape(5,1),gun.material), back=new T.Mesh(bladeShape(1),platedMat), prop=new T.Mesh(sipShape,platedMat);gun.add(bits);back.rotation.set(-pi/2,0,.35);prop.scale.setScalar(.5);
    gun.scale.setScalar(1.5);gun.rotation.order='YXZ';gun.add(fire);hero.body.add(vest,back);const pack=new T.Mesh(sack,platedMat);pack.position.set(0,-.12,-.33);pack.rotation.y=pi;pack.scale.setScalar(.8);hero.body.add(pack);hero.root.rotation.order='YXZ'
    hero.root.traverse(o=>{o.castShadow=true});gun.castShadow=true
    group.add(hero.root,shadow,gun,prop)
    const ally = label('◆','#50ffe3',.65); ally.position.y=2.4;group.add(ally)
    sc.add(group)
    return {who:i,bits,back,prop,key:'',sw:-9,lie:0,hand:0,use:0,hero,group,gun,shadow,ally,vest,pack,fire,color,g:1,last:-1,x:0,z:0,v:0,run:0,kick:0,dead:-1,load:-9,m:0,ln:0,at:new T.Vector3(-.13,.9,.3),rot:new T.Vector3(.3,0,0)}
  })
  type Rig=typeof rigs[number]
  /** Đổi bộ xương sang đúng con thú và màu của người thứ j. */
  const spare=new Map<string,Hero[]>(), skin=(j:number)=>petNo(beast(j))+tone(j)
  function dress(o:Rig,j:number){
    const a=skin(o.who),b=skin(j);o.who=j;if(a===b)return
    const old=o.hero,h=spare.get(b)?.pop()??new Hero(beast(j),tone(j),{shadow:false})
    if(!spare.has(a))spare.set(a,[]);spare.get(a)!.push(old);old.root.removeFromParent()
    h.root.rotation.order='YXZ';h.root.traverse(q=>{q.castShadow=!phone});h.body.add(o.vest,o.back,o.pack);o.group.add(h.root)
    o.hero=h;o.color=tone(j);o.vest.geometry=plate(o.color);o.key=''
  }
  const grip=new T.Vector3(),to=new T.Vector3(),turn=new T.Vector3()
  /** Dáng cả người và khẩu súng, chuyển êm giữa sẵn sàng, ngắm, chạy nhanh, thay đạn, trượt, dùng đồ. */
  function act(o:Rig,q:Actor,t:number,dt:number,near:boolean){
    const k=Math.min(1,o.v/6), low=q.m&CROUCH&&!(q.m&SLIDE), sprint=q.m&SPRINT&&o.v>3, slide=q.m&SLIDE, busy=q.m&USING, load=q.m&LOADING, lie=q.m&PRONE, tuck=q.m&PLATING, aim=(q.m&AIMING||o.kick>0||lie)&&!load&&!busy
    if(load&&!(o.m&LOADING))o.load=t
    if(q.m&SWING&&!(o.m&SWING)){o.sw=t;o.hand^=1}
    if(busy&&!(o.m&USING))o.use=t
    const fist=q.m&FIST, k0=blade(q.m), calm=fist&&!busy&&t-o.sw>1.3, hit=fist?arc((t-o.sw)/(MELEE[k0].rate*.95)):0, sip=q.m&SIP
    o.m=q.m;o.run+=o.v*dt*1.75
    const legs=o.v>.4?POSES.run(o.run,low?.45:.35+k*.6):POSES.idle(t+o.last), sit=POSES.crouch()
    const pose:Pose={b:[legs.b![0]*.6-q.p*.22,aim?.16:0,0,legs.b![3]],h:[-q.p*.5-.04,aim?-.12:0,aim?-.1:0],ll:legs.ll,rl:legs.rl,l:[-1.3,-.4,-.5],r:[-1.1,.05,-.6]}
    if(low){pose.b=[.26-q.p*.2,pose.b![1],0,-.17];pose.h=[-.22-q.p*.5,0,0];if(o.v<.5){pose.ll=sit.ll;pose.rl=sit.rl}else{pose.ll=[legs.ll![0]-.7,0,legs.ll![2]+.9];pose.rl=[legs.rl![0]-.7,0,legs.rl![2]+.9]}}
    if(slide){pose.b=[-.42,0,0,-.3];pose.h=[.3,0,0];pose.ll=[-1.5,.05,.15];pose.rl=[-.8,.2,1.5]}
    // Nằm sấp: duỗi chân, chống khuỷu, bò thì hai chân đạp so le
    o.lie+=((lie?1:0)-o.lie)*Math.min(1,dt*9)
    o.hero.root.rotation.x=o.lie*1.42;o.hero.root.position.set(0,o.lie*.2,-o.lie*.62)
    if(lie){const u=Math.sin(o.run*1.6)*Math.min(1,o.v);pose.b=[.05,u*.07,0,0];pose.h=[-.95-q.p*.5,0,0];pose.ll=[-.1+u*.35,.24,.12+Math.max(0,u)*.6];pose.rl=[-.1-u*.35,.24,.12+Math.max(0,-u)*.6]}
    // Càng nhanh càng đổ người tới, nên đi bộ sang chạy không có bước nhảy dáng
    const lean=Math.min(1,Math.max(0,(o.v-3.2)/3.2));if(!slide&&!low&&!aim&&!lie)pose.b=[pose.b![0]+(sprint?.3:.16)*lean,Math.sin(o.run)*.16*lean,0,legs.b![3]]
    const drop=slide?-.3:low?-.22:(legs.b![3]??0)*.6, bob=Math.sin(o.run*2)*.02*k
    if(busy&&!lie){if(tuck){pose.h=[.42,0,0];pose.b=[-.06,0,0,pose.b![3]]}else if(sip){pose.h=[-.42,0,0];pose.b=[-.1,0,0,pose.b![3]]}else{pose.h=[.38,.2,0];pose.b=[.2,.1,0,pose.b![3]]}}
    if(fist&&!busy){pose.b=[pose.b![0]+Math.max(0,hit)*.18,(o.hand||k0?1:-1)*hit*.55,0,pose.b![3]];pose.h=[-q.p*.5-.04,-(o.hand||k0?1:-1)*hit*.4,0]}
    if(calm){
      // Tay không thì thả lỏng, chạy là đánh tay theo nhịp chân; cầm gậy thì gậy vung theo tay phải
      const s=Math.sin(o.run),w=Math.min(1,o.v/5.5);pose.l=[s*1.15*w+.05,.24,-.35-w*1.15];pose.r=[-s*1.15*w+.05,.24,-.35-w*1.15]
      to.set(-.34,.72+drop+w*.12-s*.05*w,.12+s*.3*w);turn.set(-.5+s*.5*w,0,0)
    }
    else if(busy){to.set(-.2,(lie?.3:.62)+drop,lie?.7:.2);turn.set(1.1,.2,0)}
    else if(lie){to.set(-.1,.36,.86-o.kick*.08);turn.set(load?-.25:-q.p,load?.3:0,load?.5:0)}
    else if(fist){to.set(-.24+hit*.2,1.02+drop+bob,.3+Math.max(0,hit)*.24);turn.set(-1.15+Math.max(0,hit)*1.55-q.p*.4,hit*.7,0)}
    else if(load){const u=Math.min(1,(t-o.load)/(GUNS[q.g].load*1.15));to.set(-.1,1.0+drop+Math.sin(u*9)*.015,.3);turn.set(-.42-q.p*.4,.25,.42)}
    else if(sprint){to.set(-.08,.92+drop+bob*2,.36);turn.set(-.45,.95,.15)}
    else if(aim){to.set(-.12,1.1+drop,.42-o.kick*.1);turn.set(-q.p-o.kick*.07,0,0)}
    else{to.set(-.15,.94+drop+bob,.33);turn.set(.2-q.p*.5,.42,0)}
    o.ln+=(tilt(q.m)-o.ln)*Math.min(1,dt*10);if(Math.abs(o.ln)>.01){pose.b![2]+=o.ln*.36;to.x-=o.ln*.3;turn.z+=o.ln*.25}
    const e=1-Math.exp(-(aim?20:12)*dt);o.at.lerp(to,e);o.rot.lerp(turn,e)
    o.gun.position.copy(o.at);o.gun.rotation.set(o.rot.x,o.rot.y,o.rot.z)
    o.hero.set(pose,dt,slide?13:16)
    if(!near)return
    // Hai tay bám đúng vào súng; lúc thay đạn tay trái rời súng, xuống thắt lưng lấy băng
    o.group.updateMatrixWorld(true)
    grip.set(0,-.06,-.03)
    const turnA=(t-o.use)*9
    if(calm){if(k0)o.hero.reach(1,o.gun.localToWorld(grip.set(0,0,0)));return}
    if(fist&&!busy){
      // Đánh tay không thì hai tay thay nhau đấm; cầm đồ thì tay trái giơ thủ
      const jab=(s:number)=>{const h=!k0&&o.hand===(s<0?1:0)?hit:0;return o.group.localToWorld(grip.set(s*(.2-Math.max(0,h)*.16),1.04+drop+h*.12,.3+h*.34))}
      o.hero.reach(1,k0?o.gun.localToWorld(grip):jab(-1));o.hero.reach(0,jab(1));return
    }
    if(busy&&tuck){
      // Thay giáp: tay trái kéo cổ áo ra, tay phải rút mảnh giáp bên hông rồi ấn xuống trước ngực
      const u=((t-o.use)/USE.plate)%1,up=ease(.08,.4,u),down=ease(.5,.8,u),y=lie?.3:.62,z=lie?.75:.3
      grip.set(-.3+up*.24,y+up*.5-down*.26,z-.12+up*.24-down*.16);o.prop.geometry=slab;o.prop.scale.setScalar(.8*(1-ease(.76,.86,u)));o.prop.position.copy(grip);o.prop.rotation.set(-.25,0,(1-up)*.7)
      o.hero.reach(1,o.group.localToWorld(grip));o.hero.reach(0,o.group.localToWorld(grip.set(.12,y+.38,z+.02+up*.08-down*.06)));return
    }
    if(busy){
      // Uống: lon kề miệng, ngửa đầu. Băng bó: tay trái chìa ra, tay phải quấn vòng quanh
      const h=sip?Math.min(1,(t-o.use)*3):0
      if(sip)grip.set(-.07,.95+h*.34+drop,.4-h*.04);else grip.set(.03,.98+drop+Math.cos(turnA)*.09,.4+Math.sin(turnA)*.09)
      o.prop.geometry=sip?sipShape:rollShape;o.prop.scale.setScalar(sip?.5:.42);o.prop.position.copy(grip);if(sip){o.prop.position.y-=.05;o.prop.rotation.set(-h*1.1,0,0)}else o.prop.rotation.set(turnA,0,0)
      o.hero.reach(1,o.group.localToWorld(grip));o.hero.reach(0,o.group.localToWorld(grip.set(sip?.2:-.02,sip?.75+drop:.97+drop,sip?.22:.4)));return
    }
    o.hero.reach(1,o.gun.localToWorld(grip))
    const u=load?Math.min(1,(t-o.load)/(GUNS[q.g].load*1.15)):0, belt=load?Math.max(0,Math.sin(Math.min(1,u*1.35)*pi)):0
    o.gun.localToWorld(grip.set(.01,-.03-(load?.09:0),load?.14:HOLD[q.g]))
    if(belt>0)grip.lerp(o.group.localToWorld(to.set(.24,lie?.2:.6+drop,lie?.6:.16)),belt)
    o.hero.reach(0,grip)
  }
  const slab=plateShape()
  const canopy=parachute(), chutes=Array.from({length:30},()=>{const o=canopy.clone();sc.add(o);return o})
  let heard:{t:number;n:number;o:boolean}|null=null
  const crates=Array.from({length:6},()=>{const o=crateModel(),d=canopy.clone(),beam=new T.Mesh(new T.CylinderGeometry(.5,.9,60,10,1,true).translate(0,31,0),new T.MeshBasicMaterial({color:0xff6a4a,transparent:true,opacity:.3,depthWrite:false,side:T.DoubleSide}));sc.add(o,d,beam);return {o,d,beam}})
  // Người ở xa: mỗi con thú một dáng riêng, cầm súng hoặc tay không
  const crowd=Array.from({length:24},(_,k)=>{const m=new T.InstancedMesh(figure(k%2===0,k>>1),new T.MeshLambertMaterial({vertexColors:true}),100);m.frustumCulled=false;m.count=0;sc.add(m);return m})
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
  /** Theo dõi người đang rơi: lúc bung dù, đang trôi nhanh chậm và nghiêng bên nào. */
  const drifts=new Map<number,{f:number;at:number;t:number;x:number;z:number;fast:number;lean:number;side:number}>()
  function drift(j:number,q:Actor,t:number,dt:number){
    let m=drifts.get(j);if(!m||t<m.t)drifts.set(j,m={f:q.f,at:q.f===GLIDE&&m?t:-9,t,x:q.x,z:q.z,fast:0,lean:0,side:0})
    if(m.f!==q.f){m.f=q.f;m.at=t}
    if(t>m.t&&dt>0){
      const w=t-m.t,vx=(q.x-m.x)/w,vz=(q.z-m.z)/w,e=1-Math.exp(-w*5),go=vx*Math.sin(q.a)+vz*Math.cos(q.a),turn=vx*Math.cos(q.a)-vz*Math.sin(q.a)
      m.fast+=(Math.min(24,Math.hypot(vx,vz))-m.fast)*e;m.lean+=(clamp(go/17,-1,1)*.34-m.lean)*e;m.side+=(clamp(-turn/17,-1,1)*.38-m.side)*e;m.t=t;m.x=q.x;m.z=q.z
    }
    return m
  }
  const axis=new T.Vector3(0,1,0), dir=new T.Vector3(), dummy=new T.Object3D(), c=new T.Color()
  const pos=new T.Vector3(),where=new T.Vector3()
  const slip=phone?document.createElement('div'):null, file=slip&&(stage.hud.append(slip),dossier(slip,tag,tone));slip?.classList.add('phone')
  const tv=phone?null:booth(stage.hud,stage.renderer.domElement,tag,tone,i=>!!ctx.players[i]&&!ctx.players[i].bot)
  const ghost={} as Actor
  if(tv&&new URLSearchParams(location.search).has('dev'))(window as any).__sr=tv
  /** Đoạn phim ngắn khi mình bị loại: 1,2 giây đầu nhìn mình ngã, sau đó cắt sang người hạ. */
  const ks=slain(stage.hud), CUT=3.9, told=new Set<string>()
  let cut:{by:number;t:number;w:number;a:number|null}|null=null, fresh=true, glass=0
  const howOf=(w:number)=>w>=0?tr(weaponName(w)):w<=-5?tr(weaponName(w)):tr(w===-2?'Bom lửa':w===-3?'Xe nổ':w===-4?'Tông xe':'Khí độc')
  function news(s:Match){
    for(const q of s.feed){
      const k=q.b+(q.d?'d':'x')+q.t;if(told.has(k))continue
      told.add(k);if(fresh||mine<0)continue
      if(q.a===mine&&q.b!==mine)ks.kill(tag(q.b),tone(q.b),{down:!!q.d,head:!!q.h,n:q.d?0:s.actors[mine].k})
      if(q.b!==mine||q.d)continue
      cut={by:q.a===mine?-1:q.a,t:s.time,w:q.w,a:null};sfx('down',.8);switchAt=0
      // Cho bộ xương của mình đứng đúng chỗ để diễn cú ngã
      const me=s.actors[mine],o=rigs[mine];dress(o,mine);o.last=mine;o.dead=-1;o.group.position.set(me.x,me.y,me.z);o.group.rotation.set(0,me.a,0);o.hero.root.rotation.set(0,0,0)
    }
    fresh=false
    if(cut&&(s.over||s.actors[mine].f!==OUT||s.time-cut.t>CUT))cut=null
    const K=cut&&cut.by>=0?s.actors[cut.by]:null
    ks.death(cut&&(K||cut.w<0&&cut.w>-5)?{name:K?tag(cut.by):tr('Bão'),color:K?tone(cut.by):'#c6eb33',path:weaponIcon(cut.w),how:howOf(cut.w),hp:K&&K.f!==OUT?Math.ceil(K.hp-1e-6):0}:null)
  }
  let observed=0,switchAt=0,last=-1,lastShot=-1,bang=0,bl=0,kick=0,stepped=0
  let pending:Match['missiles']=[], mx=0, mz=0
  function follow(s:Match) {
    if (phone && mine>=0 && s.actors[mine].f!==OUT) return mine
    if (tv && tv.spec.mode==='one') { if(s.actors[tv.spec.who]?.f!==OUT){switchAt=0;return observed=tv.spec.who} tv.spec.mode='auto';switchAt=0 }
    if(cut&&look.step===stepped){
      if(s.time-cut.t<1.2)return mine
      if(cut.by>=0&&s.actors[cut.by].f!==OUT){switchAt=s.time;return observed=cut.by}
    }
    // Người đang xem trên TV bị hạ thì theo luôn người vừa hạ
    if(tv&&!s.over&&s.actors[observed]?.f===OUT){const q=[...s.feed].reverse().find(q=>q.b===observed&&!q.d);if(q&&q.a>=0&&q.a!==observed&&s.actors[q.a].f!==OUT){switchAt=s.time+8;return observed=tv.spec.who=q.a}}
    if (phone && look.step!==stepped) {
      cut=null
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
        const score=(team===p.team?100:0)+(s.shots.some(q=>q.i===i)?10:0)+(p.f===LIVE?2:0)+(phone&&i===observed?30:0)+(ctx.players[i]&&!ctx.players[i].bot?9:0)+p.k*.2
        if(score>max){max=score;observed=i}
      })
      if(tv)tv.spec.who=observed
      switchAt=s.time+8
    }
    return observed
  }
  const blown:number[]=[],ticks:number[]=[]
  function carsFrame(s:Match,p:Actor,wide:boolean,dt:number){
    s.cars.forEach((v,i)=>{
      const far=dist(v,p),near=far<(wide?320:190)*Math.max(1,getGfx().far);rides.list[i].root.visible=near
      if(blown[i]!==v.boom){
        if(v.boom<0){
          rides.char(i)
          if(last>=0&&far<260){fx.boom(v.x,v.y+1,v.z,1.5);noise.pack.play('bump',Math.max(0,1-far/150));sfx('boom',Math.max(.05,.95-far/190));shake=Math.max(shake,1.1-far/55);for(let k=0;k<3;k++)junk.snap(v.x,v.y+.8,v.z,k*2,['#3a3a40','#5b6a5e','#1e1c22'][k],Math.sin(k*2)*15,Math.cos(k*2)*15);}
        }
        blown[i]=v.boom
      }
      if(!near)return
      // Còn nửa máu thì bốc khói, sắp hết thì lửa liếm nắp máy, đếm ngược thì cháy trùm cả xe
      const worn=v.boom<0?0:v.hp/TOUGH(i),heat=v.boom>0?1:v.boom<0?.35:worn<BURN?.35+(1-worn/BURN)*.4:0
      if(dt>0&&worn<.5&&far<150&&(v.boom>=0||far<70)&&Math.random()<dt*(phone?14:26)*(heat?1:.55)){
        const nose=i%2?.1:v.boom>0?(Math.random()-.5)*2.6:1.15,x=v.x+Math.sin(v.a)*nose+(Math.random()-.5)*.5,z=v.z+Math.cos(v.a)*nose+(Math.random()-.5)*.5,y=v.y+(i%2?.75:1.05)
        fx.emit({x,y:y+.2,z,n:1,spread:.4,vy:2.3,color:heat?'#38343a':'#8b8a90',size:.7+heat*.6,grow:1.7+heat,life:1.5,drag:.5})
        if(heat){fx.emit({x,y,z,n:v.boom>0?4:2,spread:.5,vy:2.2+heat,color:Math.random()<.5?'#ff8a2a':'#ffc94a',size:.45+heat*.5,life:.42,glow:.9,drag:1});if(v.boom>0)fx.emit({x,y,z,n:2,spread:3,vy:4,color:'#ffe39a',size:.12,life:.6,glow:1,gravity:9})}
      }
      if(v.boom>0&&far<45){const left=v.boom-s.time,beat=Math.floor(left*(left<2?4:2));if(beat!==ticks[i]){ticks[i]=beat;sfx('tick',.7*(1-far/45))}}
      if(v.boom<0){rides.list[i].root.position.set(v.x,v.y,v.z);rides.list[i].root.rotation.y=v.a;return}
      const e=i%2?.7:1.3, ex=Math.sin(v.a)*e, ez=Math.cos(v.a)*e, flat=v.y>land(v.x,v.z)+.3, w=.7
      rides.place(i,v.x,v.y,v.z,v.a,v.w,v.s,flat?0:Math.atan2(land(v.x-ex,v.z-ez)-land(v.x+ex,v.z+ez),e*2),flat?0:Math.atan2(land(v.x+Math.cos(v.a)*w,v.z-Math.sin(v.a)*w)-land(v.x-Math.cos(v.a)*w,v.z+Math.sin(v.a)*w),w*2),dt)
    })
  }
  function sceneryFrame(s:Match,p:Actor,wide:boolean){
    const time=s.time
    env.refresh(p,wide,s.taken,s.ruins,time,s.broken)
    env.frame(p,cam.position,time,wide)
    env.boxes(s.piles,p,wide,tone)
    env.signs.forEach((o,i)=>{o.visible=!s.used.includes(i)})
    // Loa phát thanh: chỉ đọc lúc sự việc vừa xảy ra, vào giữa trận thì im
    if(heard){
      if(s.crates.length>heard.n)say('supply',.8);else if(s.time>=s.wait&&heard.t<s.wait&&s.time-heard.t<2&&!s.over)say('shrink',.8)
      if(s.over&&!heard.o)setTimeout(()=>say(tv||s.winner===s.actors[mine]?.team?'survivor':'defeat'),1500)
    }
    heard={t:s.time,n:s.crates.length,o:!!s.over}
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
        const d=dist(p,shooter), r=rigs.find(r=>r.last===q.i&&r.group.visible);if(r)r.kick=q.q?.55:1
        if(d<130){ fx.emit({x:q.x,y:q.y,z:q.z,n:phone?5:8,spread:1.8,vy:1.4,color:tone(q.i),size:.16,life:.35,gravity:6}) }
        if(q.b){const v=Math.max(0,1-dist(p,q)/120);fx.boom(q.x,q.y,q.z,1.1);if(v)sfx('boom',v*.8);shake=Math.max(shake,.6-dist(p,q)/30)}
        if(q.q){if(d<34)sfx(GUNS[shooter.g].snd,.2*(1-d/36));if(d<20)sfx('swish',.16)}else if(d<95)sfx(GUNS[shooter.g].snd,Math.max(.05,.63-d*.0062))
        // Trúng đầu, vỡ giáp: chỉ người bắn, người đang theo dõi và nạn nhân đứng gần nghe rõ
        if(q.h&&q.i===i){if(q.h===4)noise.pack.play('head',1);else if(q.h===3){sfx('glass',.6);sfx('metal',.4)}else if(q.h===2)sfx('metal',.22)}else if(q.h===4&&dist(p,q)<3)noise.pack.play('head',.7)
        if(q.i===mine){kick=Math.min(.12,.045+GUNS[shooter.g].kick*1.6);roll+=(Math.sin(q.t*77)>0?1:-1)*.006}
      }
    })
    if(s.shots.length)lastShot=s.shots.at(-1)!.t
    for(const b of s.blows)if(b.t>lastBlow){
      lastBlow=b.t;const v=1-dist(b,p)/40;if(v<=0||last<0||time-b.t>.6)continue
      if(b.k===9){sfx('bell',v*.7);sfx('metal',v*.8);fx.emit({x:b.x,y:b.y,z:b.z,n:9,spread:3,vy:2,color:'#ffe39a',size:.1,life:.4,glow:1,gravity:8});continue}
      if(!b.h)continue
      if(b.k===1){sfx('metal',v);sfx('bell',v*.45)}else sfx(['kick','wood','wood','clash'][b.k],v)
      if(b.h===1)sfx('hit',v*.8);if(b.i===mine){shake=Math.max(shake,.22+b.k*.05)}
      fx.emit({x:b.x,y:b.y,z:b.z,n:b.h===1?10:5,spread:2.4,vy:2,color:b.h===1?tone(b.i):'#d9c9a6',size:.15,life:.4,gravity:7})
    }
    if(s.red && s.red.at>bang){bang=s.red.at;if(dist(s.red,p)<55)sfx('beep')}
  }
  return {
    resize:()=>stage.resize(),dispose:()=>{tv?.dispose();engine.stop();noise.stop();stage.dispose()},
    render(s,dt){
      if(!s.actors.length)return
      if (s.ruins.length!==collapsed||s.broken!==broke) {
        const p=s.actors[follow(s)]
        // Nhà vừa sập: nổ tung thành khối, bụi trùm, máy rung
        for(let k=collapsed;k<s.ruins.length;k++){
          const h=houses[s.ruins[k]];if(!h)continue
          if(last<0){junk.heap(h);continue}
          const d=dist(h,p);junk.burst(h);shake=Math.max(shake,1-d/120)
          if(d<170)noise.pack.play('ruin',(1-d/170)*1.2)
          for(let n=0;n<(phone?16:34);n++){const a=Math.random()*7,r=Math.random();fx.emit({x:h.x+Math.cos(a)*h.w*.4*r,y:h.y+Math.random()*4,z:h.z+Math.sin(a)*h.d*.4*r,vx:Math.cos(a)*6,vz:Math.sin(a)*6,vy:2+Math.random()*3,n:1,spread:1.5,color:n%3?'#c9b79c':'#8d8074',size:2.6,grow:3,life:2.2,drag:1.6})}
          fx.emit({x:h.x,y:h.y+3,z:h.z,n:26,spread:11,color:'#ffb03a',size:1.4,life:.5,glow:.9,drag:3})
        }
        if(broke&&s.broken!==broke)fences.forEach((f,k)=>{
          if(!has(s.broken,k)||has(broke,k))return
          const d=dist(f,p);if(d>110)return
          const c=s.cars.find(c=>Math.abs(c.s)>3&&dist(c,f)<5)
          junk.snap(f.x,f.y,f.z,f.r?pi/2:0,['#f6ecd6','#caa858','#5fa24a'][f.k],c?Math.sin(c.a)*c.s:0,c?Math.cos(c.a)*c.s:0);noise.pack.play('fence',1-d/110)
        })
        if(s.ruins.length!==collapsed||!broke)cover=terrain(s.ruins,s.broken);else fences.forEach((_,k)=>{if(has(s.broken,k))cover.fell(k)})
        collapsed=s.ruins.length;broke=s.broken
      }
      news(s)
      const t=s.time, i=follow(s), roam=tv?.spec.mode==='free'&&t>=INTRO
      if(roam){tv!.fly(dt,(x,z)=>Math.max(land(x,z),0));const f=tv!.spec;Object.assign(ghost,s.actors[i],{x:f.x+Math.sin(f.a)*14,z:f.z+Math.cos(f.a)*14,y:f.y,a:f.a,p:f.p,f:LIVE,v:-1})}
      const p=roam?ghost:s.actors[i], own=phone && mine===i && look.active
      if(own&&dt>0&&!look.drag){
        // Không kéo thì góc nhìn tự về hướng xe chạy, hoặc hướng cửa sau lúc đứng dậy
        const back=(a:number,q:number,f:number)=>{const e=1-Math.exp(-dt*f);look.a=wrapAngle(look.a+wrapAngle(a-look.a)*e);look.p+=(q-look.p)*e}
        if(p.v>=0&&(Math.abs(s.cars[p.v].s)>1||sat!==p.v))back(s.cars[p.v].a,-.04,sat!==p.v?60:3)
        else if(p.f===ABOARD&&t<GO)back(pi/2+.72,-.1,60)
        else if(p.v===-2&&sat!==-2)back(lift(s.over!,t).a,-.12,60)
      }
      sat=p.v
      // Đang xem người khác mà họ mở ngắm thì vào hẳn mắt họ; máy thì chỉ khi cầm súng có ống ngắm
      const peek=!own&&!roam&&!cut&&!s.over&&p.f===LIVE&&p.v===-1&&(GUNS[p.g].scope||i<ctx.players.length&&!ctx.players[i].bot)
      if(!peek||i!==lastWho)glass=0
      else glass=clamp(glass+(p.m&AIMING&&!(p.m&LOADING)?dt*6:-dt*2.5),0,1)
      const spy=glass>.5
      const yaw=own?look.a:p.a, pitch=own?look.p:p.p, aiming=own?look.aim:spy
      const first=(own||spy) && p.f===LIVE && p.v===-1, aboard=p.f===ABOARD
      const wide=p.f<LIVE||p.y>60
      if(dt>0){const w=roam?0:p.m;const go=(k:keyof typeof mix,v:number|boolean,f:number)=>{mix[k]+=((v?1:0)-mix[k])*Math.min(1,dt*f)};go('run',w&SPRINT,9);go('slide',w&SLIDE,12);go('use',w&USING,10);go('load',w&LOADING,11);tall+=((w&PRONE?.42:w&(CROUCH|SLIDE)?.95:1.35)-tall)*Math.min(1,dt*12);roll*=Math.exp(-dt*9)}
      if(own&&p.hp<lastHp-3)roll+=(p.hp%2?1:-1)*.03;lastHp=p.hp
      const fan=s.over?Math.max(0,1-Math.hypot(trip.bird.position.x-p.x,trip.bird.position.z-p.z,trip.bird.position.y-p.y)/120):0
      // Xe hơi gần nhất đang chạy; xe máy, máy bay, trực thăng có bản thu riêng
      let vol=0,rev=0;s.cars.forEach((c,k)=>{if(k%2||c.driver<0)return;const q=Math.max(0,1-dist(c,p)/70)**1.6,v=Math.abs(c.s)/15;if(q*(.07+v*.05)>vol){vol=q*(.07+v*.05);rev=.3+v*.6}})
      if(dt>0&&vol>.004)engine.set(rev,vol)
      else engine.stop()
      const plane=route(t)
      jet.position.set(plane.x+Math.max(0,t-INTRO-FLY)*SPEED,plane.y,0)
      jet.visible=cabin.visible=t<FLY+INTRO+15
      cabin.position.copy(jet.position)
      trip.plane(s,dt,jet.position,p.team,i);trip.lift(s,dt)
      fog.density=wide?.0008:!s.over&&dist(p,s.zone)>s.zone.r?.034:.0024/getGfx().far
      fog.color.set(!s.over&&dist(p,s.zone)>s.zone.r?0xaaca34:0xc4dfe6)
      let shot='',blend=.9
      const face=()=>dir.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch))
      if(roam) {
        const f=tv!.spec;cam.position.set(f.x,f.y,f.z);where.copy(cam.position).add(dir.set(Math.sin(f.a)*Math.cos(f.p),Math.sin(f.p),Math.cos(f.a)*Math.cos(f.p)));shot='roam'
      } else if(aboard&&t<GO) {
        cam.position.copy(trip.eye);where.copy(trip.aimAt);shot='cabin'
      } else if(aboard) {
        // Nhìn trọn máy bay; người chơi vuốt để xoay quanh, màn quan sát thì tự lượn
        const a=own?yaw:pi/2+.72+(t-GO)*.09, q=own?clamp(.2-pitch,-.35,1.2):.24, u=ease(GO-.1,GO+2.4,t), d=lerp(33,54,u)
        where.set(plane.x-1,plane.y+3,0);cam.position.set(-Math.sin(a)*Math.cos(q)*d,Math.sin(q)*d,-Math.cos(a)*Math.cos(q)*d).add(where)
        if(u<1){cam.position.lerp(dir.set(plane.x+EXIT.x,plane.y+EXIT.y,0),1-u);where.lerp(dir.set(plane.x+2,plane.y+2,0),1-u)}
        shot='jet'
      } else if(p.v===-2) {
        const h=trip.bird, far=s.over&&s.over.go>0?Math.max(0,t-s.over.go):0
        // Người chơi nhìn từ ngoài, vuốt để xoay quanh trực thăng; ngồi trong thì tai bạn bên cạnh che hết
        if(own){const q=clamp(.22-pitch,-.1,1.2),d=13;where.copy(h.position);where.y+=1.8;cam.position.set(-Math.sin(yaw)*Math.cos(q)*d,Math.sin(q)*d,-Math.cos(yaw)*Math.cos(q)*d).add(where);cam.position.y=Math.max(cam.position.y,land(cam.position.x,cam.position.z)+1)}
        else{cam.position.set(4+far*.5,6+far*.3,12+far*1.6).applyAxisAngle(axis,h.rotation.y).add(h.position);cam.position.y=Math.max(cam.position.y,land(cam.position.x,cam.position.z)+1);where.copy(h.position);where.y+=1.8}
        shot='lift';blend=1.4
      } else if(cut&&i===mine&&p.f===OUT) {
        // Lùi ra sau lưng mình, ống kính hướng về phía kẻ địch
        const K=cut.by>=0?s.actors[cut.by]:null,a=K?Math.atan2(K.x-p.x,K.z-p.z):p.a,u=t-cut.t
        dir.set(-Math.sin(a),.42,-Math.cos(a)).normalize();const d=Math.max(.8,Math.min(3+u*.6,cover.ray(p.x,p.y+1.1,p.z,dir.x,dir.y,dir.z,4.2).t-.4))
        cam.position.set(p.x,p.y+1.1,p.z).addScaledVector(dir,d);cam.position.y=Math.max(cam.position.y,land(cam.position.x,cam.position.z)+.5)
        where.set(p.x+Math.sin(a)*3,p.y+.7,p.z+Math.cos(a)*3);shot='gone';blend=.3
      } else if(cut&&i===cut.by&&p.v===-1&&p.f>=LIVE) {
        // Mặt người vừa hạ mình, chọn phía không vướng tường
        if(cut.a===null){let far=0;for(const o of [.5,-.5,1.1,-1.1,2.6,-2.6]){const f=cover.ray(p.x,p.y+1.5,p.z,Math.sin(p.a+o),.06,Math.cos(p.a+o),3.4).t;if(f>far+.4){far=f;cut.a=o}}cut.a??=.5}
        const a=p.a+cut.a+(t-cut.t-1.2)*.12,d=Math.max(.9,cover.ray(p.x,p.y+1.5,p.z,Math.sin(a),.06,Math.cos(a),3).t-.35)
        cam.position.set(p.x+Math.sin(a)*d,p.y+1.45+d*.06,p.z+Math.cos(a)*d);where.set(p.x,p.y+1.1,p.z);shot='slain'
      } else if(first) {
        // Bậc thang thì mắt nâng dần, đáp đất thì nhún, sang ngang thì nghiêng nhẹ
        const vx=(p.x-mx)/Math.max(dt,.001),vz=(p.z-mz)/Math.max(dt,.001),up=(p.y-eyeY)/Math.max(dt,.001)
        if(dt>0){
          if(up>-1.2&&fallV<-3.5)dipV=Math.max(-1.5,fallV*.16);fallV=up
          dipV+=(-dip*170-dipV*17)*dt;dip+=dipV*dt
          rise=Math.abs(p.y-eyeY)>1.2?0:(rise-(up>4.5||up<-4.5?0:p.y-eyeY))*Math.exp(-dt*13);eyeY=p.y
          const side=clamp((vx*Math.cos(yaw)-vz*Math.sin(yaw))/6,-1,1);tip+=(side*.022*(1-mix.aim)-tip)*Math.min(1,dt*7)
        }
        cam.position.set(p.x,p.y+rise+dip+tall+Math.sin(sway*2)*.012*Math.min(1,Math.hypot(vx,vz)/5)*(1-mix.aim)+Math.abs(Math.sin(sway))*.03*mix.run,p.z)
        if(spy)cam.position.y=p.y+tall;ln+=((own?aiming?look.ln:0:tilt(p.m))-ln)*Math.min(1,dt*11);const le=cover.lean(p.x,p.y+tall,p.z,yaw,ln);cam.position.x-=Math.cos(yaw)*le;cam.position.z+=Math.sin(yaw)*le;cam.position.y-=Math.abs(ln)*.05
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
      cam.fov+=((shot==='cabin'?50:shot==='jet'?58:shot==='slain'?50:first && aiming ? 72/zoomOf(GUNS[p.g].zoom,parts(p.m)) : 72+mix.run*7+mix.slide*6+pace)-cam.fov)*Math.min(1,dt*(first?13:4))
      look.zoom=72/cam.fov
      cam.lookAt(where)
      // Đổi góc máy (lên xe, nhảy khỏi máy bay, lên trực thăng) thì lướt sang chứ không cắt cảnh
      if(shot!==lastShotKind||i!==lastWho){
        slid=0;slide=0;wasAt.copy(eyeAt).sub(cam.position);wasTurn.copy(eyeTurn)
        if(lastShotKind&&(i===lastWho||s.over)&&wasAt.length()<70&&shot!=='roam'&&lastShotKind!=='roam'&&!spy&&!(lastShotKind==='eye'&&!own))slid=blend;if(spy)mix.aim=.7
        lastShotKind=shot;lastWho=i
      }
      if(slid>0&&(slide+=dt)<slid){const u=slide/slid,e=1-u*u*(3-2*u);cam.position.addScaledVector(wasAt,e);cam.quaternion.slerp(wasTurn,e)}else slid=0
      eyeAt.copy(cam.position);eyeTurn.copy(cam.quaternion)
      
      if(shake>.01){cam.position.x+=Math.sin(t*61)*.16*shake;cam.position.y+=Math.sin(t*53+1)*.16*shake;cam.rotateZ(Math.sin(t*47)*.02*shake);shake*=Math.exp(-dt*3.2)}
      if(first)cam.rotateZ(roll+tip+mix.slide*.05-ln*.2)
      kick=Math.max(0,kick-dt*.75)
      const fist=p.m&FIST, kind=blade(p.m), at=parts(p.m), scoped=mix.aim>.75&&GUNS[p.g].scope&&!fist
      held.visible=first&&!scoped
      const hold=fist?-5-kind:p.g*8+at
      if(holding!==hold){
        holding=hold;raise=1;mineGun.visible=!fist||kind>0;mineGun.geometry=fist?bladeShape(kind||1):gunShape(p.g,tint);extra.visible=!fist&&at>0;if(extra.visible)extra.geometry=kitShape(p.g,at)
        for(const m of grips){m.geometry.dispose();arm.remove(m)}
        grips=fist?fists(kind,tint):hands(p.g,tint);arm.add(...grips);flash.position.set(0,.03,TIP[p.g])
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
        // Chạy thì cả tay lẫn súng hạ sát mép dưới, nòng gác chéo xuống, chừa trống tầm nhìn
        held.position.set(.15*(1-A)-r*.02-l*.045+Math.cos(sway)*amp,(-.2*(1-A)-A*(at&P_SIGHT?.038+topOf(p.g):.02+topOf(p.g)))-r*.17+l*.05+slap*.02-down+Math.abs(Math.sin(sway))*amp*1.2,-.4+A*.06+kick*(1-A*.4)-l*.03)
        held.rotation.set(kick*.9-raise*.7-q*.5+l*.32-r*.3,r*.62+l*.24,-l*.5-r*.14+mix.slide*-.25*(1-A))
        const left=grips[1];if(left){left.position.set(-out*.12,-out*.42,-out*.2);left.rotation.z=out*.5}
        if(p.m&SWING&&!swung){swingAt=t;handSide^=1;if(i===mine)sfx('swish',.55)}swung=!!(p.m&SWING)
        if(fist){
          // Vung: lấy đà rồi quất chéo tới trước; tay không thì hai tay đấm thay nhau
          const w=arc((t-swingAt)/(MELEE[kind].rate*.95)), f=Math.max(0,w), y=-.22-down-r*.15+Math.abs(Math.sin(sway))*amp*1.2
          if(kind){held.position.set(.2-w*.17+Math.cos(sway)*amp,y+f*.07,-.42-f*.16);held.rotation.set(1.02-f*1.3-Math.min(0,w)*.7-raise*.5+r*.42,w*.95,-w*.35)}
          else{
            // Đi thì hạ tay, chạy thì hai nắm tay thay nhau vung lên trước mặt
            const idle=t-swingAt>1.2?1:0;ease1+=(idle-ease1)*Math.min(1,dt*6)
            held.position.set(Math.cos(sway)*amp*.5,y+.02-ease1*(1-r)*.12,-.4);held.rotation.set(-raise*.7,0,0)
            grips.forEach((m,n)=>{const h=n===handSide?w:0,s=n?1:-1,g=Math.sin(sway)*s*r*(1-Math.max(0,w));m.position.set(-s*(Math.max(0,h)*.12+Math.max(0,g)*.05),h*.05+g*.075-r*.02,h*.3-g*.16);m.rotation.set(-g*.55,0,0)})
          }
        }
        flash.visible=kick>.05&&!scoped&&!fist&&!(at&P_MUTE);flash.scale.setScalar(.7+kick*7);flash.rotation.z=t*91
        if(p.m&USING){if(!useAt)useAt=t;useKind=p.m&SIP?1:p.m&PLATING?2:0}else if(q<.1)useAt=0
        cam.rotateX(cure.show(useAt?useKind===2?(t-useAt)/USE.plate%1:Math.min(1,(t-useAt)/USE[useKind?'drink':'kit']):0,q,useKind,t,!!(p.m&USING)))
      } else {item.visible=false;useAt=0}
      mx=p.x;mz=p.z
      if(own&&first){
        // Trợ ngắm: tâm lướt gần địch thì vuốt chậm lại; nằm trên địch thì cho tay cầm biết để tự bắn
        face();let near=9,who:Actor|undefined
        for(const q of s.actors){
          if(q.team===p.team||q.f===OUT||q.f===ABOARD)continue
          const x=q.x-cam.position.x,y=q.y+(q.f===DOWN?.4:q.m&PRONE?.25:.95)-cam.position.y,z=q.z-cam.position.z,l=x*dir.x+y*dir.y+z*dir.z
          if(l<1||l>110)continue
          const side=Math.hypot(x-dir.x*l,z-dir.z*l),rise=Math.abs(y-dir.y*l),d=Math.max(side/.42,rise/.8)
          if(d<near&&side<2.4){near=d;who=q}
        }
        const seen=!!who&&near<3&&clear(cover,p,who)&&!veiled(s.field,t,p.x,p.y+1.35,p.z,who.x,who.y+1,who.z,1.45);look.slow=!seen?1:near<1.4?.55:.78;look.hot=seen&&near<1&&(!fist||dist(p,who!)<MELEE[kind].far)&&(!GUNS[p.g].scope||mix.aim>.8)
      }else{look.hot=false;look.slow=1}
      carsFrame(s,p,wide,dt)
      const order=s.actors.map((q,j)=>({q,j,d:dist(p,q)})).filter(({q,j,d})=>q.f!==OUT&&q.f!==ABOARD&&(!first||i!==j)&&(wide||d<260*getGfx().far)).sort((a,b)=>a.d-b.d)
      let chute=0;const far=crowd.map(()=>0)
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
        falling.add(o);o.group.visible=true;o.gun.visible=o.ally.visible=o.fire.visible=o.prop.visible=false;o.shadow.visible=false
        o.group.scale.setScalar(Math.max(.01,1-g));o.hero.root.rotation.x=-1.45*k*k;o.hero.root.position.y=.18*k+Math.sin(k*pi)*.28
        o.hero.pose(k<1?'flail':'limp',t,dt)
      }
      const close=order.filter(({d})=>d<(wide?60:95)).slice(0,rigs.length-ctx.players.length-Math.min(3,falling.size))
      const reserved=new Set(close.map(({j})=>j))
      order.forEach(({q,j,d})=>{
        if (q.f===GLIDE && chute<chutes.length) {
          // Bung dù: vải dồn một túm rồi phồng ra, nảy nhẹ; sau đó nghiêng theo hướng đang trôi
          const o=chutes[chute++], m=drift(j,q,t,dt), k=Math.min(1,(t-m.at)/.75), puff=k<1?1-Math.pow(1-k,3)+Math.sin(k*pi)*.16:1
          o.visible=true;o.position.set(q.x,q.y,q.z);o.rotation.set(m.lean*.7,q.a,m.side+Math.sin(t*1.7+j)*.035,'YXZ')
          o.scale.set(Math.max(.12,puff)*(1+Math.sin(t*3.1+j)*.012),lerp(1.25,1,k),Math.max(.12,puff)*(1+Math.sin(t*4.3+j)*.025))
        }
        const near=d<95||j<ctx.players.length&&!ctx.players[j].bot&&d<140
        const o=!near?undefined:j<ctx.players.length ? rigs[j] : reserved.has(j) ? rigs.find((r,k)=>k>=ctx.players.length&&r.last===j&&!falling.has(r)) ??
          rigs.find((r,k)=>k>=ctx.players.length&&!r.group.visible&&!reserved.has(r.last)) : undefined
        const air=q.f===DIVE||q.f===GLIDE
        if(!o) {
          const lie=q.f===DOWN||q.m&PRONE&&!air&&q.v<0,k=petNo(beast(j))%12*2+(air||q.f===DOWN||q.v>=0||q.m&FIST?1:0)
          dummy.position.set(q.x,q.y,q.z);dummy.rotation.set(lie?1.4:0,q.a,0,'YXZ');dummy.scale.setScalar(d>150?1.35:1.05);dummy.updateMatrix()
          crowd[k].setMatrixAt(far[k],dummy.matrix);crowd[k].setColorAt(far[k]++,c.set(tone(j)));return
        }
        const fresh=o.last!==j, gone=fresh?0:Math.hypot(q.x-o.x,q.z-o.z)
        if(dt>0)o.v=fresh?0:o.v+(Math.min(12,gone/dt)-o.v)*Math.min(1,dt*10)
        if(fresh){o.kick=0;o.load=-9;o.m=0;o.sw=-9;o.lie=0;dress(o,j)}
        o.last=j;o.x=q.x;o.z=q.z
        o.group.visible=true;o.group.position.set(q.x,q.y,q.z);o.group.rotation.set(0,q.a,0);o.group.scale.setScalar(1)
        o.hero.root.position.set(0,0,0);o.hero.root.rotation.set(0,0,0);if(q.f!==LIVE||q.v!==-1)o.lie=0
        const armed=q.f===LIVE&&q.v===-1
        const kk=blade(q.m),fi=q.m&FIST,ats=parts(q.m),key=fi?'m'+kk:q.g+'/'+ats
        if(o.key!==key){o.key=key;o.gun.geometry=fi?bladeShape(kk||1):gunShape(q.g,o.color);o.bits.visible=!fi&&ats>0;if(o.bits.visible)o.bits.geometry=kitShape(q.g,ats);o.fire.position.set(0,.03,TIP[q.g])}
        o.back.visible=kk>0&&!fi;if(o.back.visible){o.back.geometry=bladeShape(kk);o.back.position.set(0,.02,q.m&PACKED?-.52:-.3)}o.prop.visible=armed&&!!(q.m&USING)&&d<48
        o.gun.visible=armed&&(!fi||kk>0)&&!(q.m&USING&&d<48);o.vest.visible=!!(q.m&PLATED)||vest(q.m)>2;o.vest.scale.setScalar(vest(q.m)>2?1.09:1);o.pack.visible=!!(q.m&PACKED)
        if(armed)act(o,q,t,dt,d<48)
        else if(q.f===DOWN){
          // Ngã quỵ: bò sấp, tay với lên trước
          const u=Math.sin(t*3.2+j)
          o.hero.root.rotation.x=1.32;o.hero.root.position.y=.24;o.hero.set({b:[0,u*.1,0,0],h:[-.75,u*.15,0],l:[-2.5+u*.4,.3,-.5],r:[-2.5-u*.4,.3,-.5],ll:[u*.3,.12,.5],rl:[-u*.3,.12,.5]},dt)
        } else if(q.v>=0&&rides.list[q.v]?.root.visible)rides.drive(q.v,o,wrapAngle((q===p&&own?look.a:q.a)-s.cars[q.v].a),q===p&&own?look.p:q.p,dt)
        else if(q.v===-2){o.group.quaternion.copy(trip.bird.quaternion);const wave=s.over!.go>0&&t>s.over!.go+1&&j%2===0;o.hero.root.position.y=wave?-.02:0;o.hero.pose(wave?'cheer':'sit',t*(wave?.7:1)+j,dt)}
        else if(q.f===GLIDE){
          const m=drift(j,q,t,dt), k=Math.max(0,1-(t-m.at)/.8), u=Math.sin(t*1.7+j)
          // Giật ngược lên lúc dù bung, rồi đung đưa chân theo gió
          o.hero.root.rotation.x=m.lean*.9-k*.7;o.hero.root.rotation.z=m.side*1.3+u*.05
          o.hero.set({b:[.05,0,0,0],h:[-.2-m.lean*.5,0,-m.side*.6],l:[-2.75,.32,-.35],r:[-2.75,.32,-.35],ll:[-.15+u*.16-k*.9,.12,.35+k*.6],rl:[.05-u*.16-k*.9,.12,.45+k*.6]},dt,10)
        } else {
          // Rơi tự do: nằm sấp dang tay, lướt nhanh thì khép tay chúc đầu
          const m=drift(j,q,t,dt), k=Math.min(1,Math.max(0,m.fast/20)), u=Math.sin(t*13+j)*.05, v=Math.sin(t*2.1+j)
          o.hero.root.rotation.x=1.12+k*.42;o.hero.root.rotation.z=m.side*1.8+v*.05
          o.hero.set({b:[-.12,0,0,0],h:[-.75+k*.2,0,0],l:[-1.2+k*1.5+u,1.35-k*.75,-.75+k*.5],r:[-1.2+k*1.5-u,1.35-k*.75,-.75+k*.5],ll:[.3-k*.2+u,.42-k*.3,.75-k*.55],rl:[.3-k*.2-u,.42-k*.3,.75-k*.55]},dt,8)
        }
        o.fire.visible=armed&&!fi&&o.kick>.6;o.fire.rotation.z=t*83;o.fire.scale.setScalar(1.2+o.kick)
        o.shadow.visible=!air&&q.v===-1&&!(q.m&PRONE)
        o.ally.visible=!roam&&q.team===p.team&&i!==j
        o.ally.material.color.set(q.f===DOWN?0xff5030:0xffffff)
      })
      crowd.forEach((m,k)=>{m.count=far[k];m.visible=far[k]>0;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true})
      sceneryFrame(s,p,wide)
      for(const f of [...s.lob,...s.field]){
        const boom='t' in f,k=f.id+(boom?'!':'');if(known.has(k))continue
        known.add(k);const v=Math.max(0,1-dist(f,p)/70);if(last<0||v<=0)continue
        if(!boom)sfx('swish',v*.7);else if(t-(f as any).t<1)clouds.burst(f.k,f.x,f.y,f.z,v)
      }
      clouds.update(s.field,s.lob,t,dt,cam);murk.style.opacity=String(phone&&first?clouds.blind*.93:0)
      fx.update(dt);junk.update(dt);noise.hear(s,i,dt,p.v===-2?.7:fan*.7)
      // Cảnh phim thì lấy nét vào nhân vật, lúc chơi để nét cả khung
      stage.focus=shot==='cabin'&&t>3.1&&t<6.2||shot==='slain'?cam.position.distanceTo(where):shot==='lift'&&!own?cam.position.distanceTo(trip.bird.position):0
      stage.render([cam],[{x:0,y:0,w:stage.W,h:stage.H}],dt)
      draw(s,p,tag,i,yaw,first&&!!scoped,roam,!!tv?.spec.map,q=>{spot3.set(q.x,q.y+(q.f===DOWN?1:2.15),q.z).project(cam);return spot3.z<1&&Math.abs(spot3.x)<.98&&Math.abs(spot3.y)<.95?[(spot3.x+1)/2,(1-spot3.y)/2]:null})
      tv?.draw(s,i);file?.(s,i,look.out&&!s.over&&i!==mine)
      last=t
    }
  }
}

