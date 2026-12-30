import { getGfx, tr, wrapAngle } from '@arcade/sdk'
import { ARRIVE, AREAS, clock, dist, FLY, INTRO, ground, place, stations, yacht } from './island'
import { chartMap } from './paper'
import { ABOARD, DOWN, GLIDE, LIVE, OUT, type Actor, type Match } from './sim'
import { look } from './look'

/** Icon nhỏ: người, tâm ngắm, đồng hồ, vòng thu. */
function glyph(g:CanvasRenderingContext2D,k:string,x:number,y:number,s:number,c:string){
  g.save();g.translate(x,y);g.scale(s/20,s/20);g.fillStyle=g.strokeStyle=c;g.lineWidth=2.6;g.lineCap='round';g.beginPath()
  if(k==='m'){g.arc(0,-5,4.4,0,7);g.fill();g.beginPath();g.moveTo(-8,9);g.quadraticCurveTo(-8,1,0,1);g.quadraticCurveTo(8,1,8,9);g.closePath();g.fill()}
  else if(k==='x'){g.arc(0,0,6,0,7);for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){g.moveTo(a*4,b*4);g.lineTo(a*9.5,b*9.5)}g.stroke()}
  else if(k==='c'){g.arc(0,0,8,0,7);g.moveTo(0,-4.500);g.lineTo(0,0);g.lineTo(3.500,2);g.stroke()}
  else{g.arc(0,0,3,0,7);g.fill();g.beginPath();for(let i=0;i<4;i++){const a=i*Math.PI/2+.785;g.moveTo(Math.cos(a)*10,Math.sin(a)*10);g.lineTo(Math.cos(a)*6,Math.sin(a)*6)}g.stroke()}
  g.restore()
}
/** Màu riêng của từng đồng đội, dùng chung cho bảng máu, tên trên đầu và chấm bản đồ. */
const MATE=['#ffd24a','#5fd0ff','#ff9ad8']
export function overlay(root: HTMLElement, phone: boolean, real: (i: number) => boolean) {
  const canvas=document.createElement('canvas'), map=chartMap()
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%'
  // Bản đồ nhỏ và các ô số né tai thỏ, nốt ruồi; tâm và khung ngắm thì vẫn theo đúng giữa hình
  const edge=document.createElement('i');edge.style.cssText='position:absolute;visibility:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) 0 env(safe-area-inset-left,0px)'
  let L=0,R=0,T=0
  root.append(canvas,edge)
  const g=canvas.getContext('2d')!
  let area='', since=-9
  return (s: Match, p: Actor, tag: (i: number) => string, me: number, yaw: number, scoped: boolean, roam: boolean, chart: boolean, seen: (q: Actor) => [number, number] | null) => {
    const W=root.clientWidth,H=root.clientHeight
    if(!W || !H)return
    if(canvas.width!==W || canvas.height!==H){canvas.width=W;canvas.height=H;if(phone){const e=getComputedStyle(edge);L=parseFloat(e.paddingLeft)||0;R=parseFloat(e.paddingRight)||0;T=parseFloat(e.paddingTop)||0}}
    g.clearRect(0,0,W,H)
    const z=getGfx().ui, h=H/390*z, big=phone ? look.map : chart, size=big?H*.91:Math.min(H*.2,W*.17)*z
    const zone=s.zone, danger=!s.over&&dist(p,zone)>zone.r, red=s.red && dist(p,s.red)<42
    if (danger && p.f>=LIVE && !roam){g.fillStyle='#9cb82a40';g.fillRect(0,0,W,H)}
    const label=(text:string,x:number,y:number,font:number,color='#fff7de',bg='#0d2033dd')=>{
      g.font='800 '+font+'px "Baloo 2",sans-serif'
      const w=g.measureText(text).width
      g.fillStyle=bg;g.beginPath();g.roundRect(x-w/2-10,y-font*.8,w+20,font*1.62,7);g.fill()
      g.fillStyle=color;g.textAlign='center';g.textBaseline='middle';g.fillText(text,x,y+1)
    }
    const line=(text:string,x:number,y:number,font:number,hot:boolean)=>{g.font='800 '+font+'px "Baloo 2",sans-serif';g.textAlign='right';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=font*.28;g.strokeStyle='#0d2033b0';g.strokeText(text,x,y);g.fillStyle=hot?'#ffdc79':'#eaf4f6';g.fillText(text,x,y)}
    const t=s.time
    if(s.over){
      // Trận xong: chỉ còn một dòng nhắc ra trực thăng
      const o=s.over,T=t-o.t,d=Math.round(dist(p,o)),y=H*(phone?.24:.12),side=wrapAngle(Math.atan2(o.x-p.x,o.z-p.z)-yaw)
      if(phone&&!look.out&&p.v!==-2)label(T<ARRIVE?tr('Chiến thắng! Trực thăng tới sau {0}s',clock(ARRIVE-T)):(side>.5?'◀  ':'')+tr('Ra trực thăng · {0} m',d)+(side<-.5?'  ▶':''),W*.5,y,16*h,'#fff3cf')
      else if(o.go<0&&p.v===-2&&!look.out&&phone)label(tr('Chờ đồng đội lên'),W*.5,y,15*h)
      else if(T<7&&(look.out||!phone))label(tr('{0} chiến thắng',tag(s.actors.indexOf(p))),W*.5,y,(phone?16:20)*h,'#fff3cf')
      return
    }
    if(scoped){
      const R=H*.44, a=g.createRadialGradient(W/2,H/2,R*.93,W/2,H/2,R);a.addColorStop(0,'#05080d00');a.addColorStop(1,'#05080d')
      g.fillStyle=a;g.beginPath();g.rect(0,0,W,H);g.fill();g.fillStyle='#101820';g.fillRect(W/2-R,H/2-.75,R*2,1.5);g.fillRect(W/2-.75,H/2-R,1.5,R*2)
      g.fillStyle='#ff4b3a';g.beginPath();g.arc(W/2,H/2,2.4,0,7);g.fill()
    }
    // Góc phải: còn mấy người, hạ mấy. Giờ bo nằm ngay dưới bản đồ nhỏ
    const f=Math.max(10,(phone?11:9.5)*h), top=T+H*.03+f*.85, moving=t>=s.wait
    const pill=(cells:[string,string,string][],right:number,y:number)=>{
      g.font='800 '+f+'px "Baloo 2",sans-serif';g.textAlign='left';g.textBaseline='middle'
      const w=cells.reduce((n,q)=>n+g.measureText(q[1]).width+f*2.25,0)+f*.5
      let cx=right<0?-right:right-w
      g.fillStyle='#0d2033a8';g.beginPath();g.roundRect(cx,y-f*.85,w,f*1.7,f*.85);g.fill()
      cx+=f*.8
      for(const [k,v,col] of cells){glyph(g,k,cx+f*.45,y,f*.95,col);g.fillStyle=col;g.fillText(v,cx+f*1.2,y+1);cx+=g.measureText(v).width+f*2.25}
    }
    const cells:[string,string,string][]=[['m',String(s.alive),'#fff7de']];if(!roam)cells.push(['x',String(p.k),'#ffb09a'])
    if(phone)pill(cells,W-R-Math.max(8,H*.03),top)
    // Trên TV góc phải là chỗ của nút hệ thống, nên số người nằm dưới bản đồ nhỏ cùng giờ bo
    const timer:[string,string,string][]=t>INTRO?[[moving?'z':'c',clock((moving?s.close:s.wait)-t)+'s',moving?'#ffdc79':'#a9e8ff']]:[]
    if(!big && (timer.length||!phone))pill(phone?timer:[...timer,...cells],-(.02*H+L),T+.02*H+size+f*1.25)
    // Đồng đội: tên, máu và khoảng cách cạnh bản đồ nhỏ, thêm tên nổi trên đầu từng người
    const mates=p.team<0||roam?[]:s.actors.flatMap((q,i)=>q.team===p.team&&q!==p?[{q,i}]:[]).slice(0,3)
    if(phone&&!big&&mates.length&&p.f!==ABOARD){
      const fs=Math.max(9,9.5*h),rh=fs*1.85,bw=Math.min(W*.14,112*h),x=L+.02*H+size+Math.max(42,44*h)
      g.textBaseline='middle'
      mates.forEach(({q,i},k)=>{
        const y=T+.02*H+k*(rh+3),c=MATE[k],out=q.f===OUT,down=q.f===DOWN,hp=out?0:Math.max(0,Math.min(100,q.hp))/100
        g.globalAlpha=out?.55:1;g.fillStyle=down?'#8a2029d0':'#0d2033a8';g.beginPath();g.roundRect(x,y,bw,rh,6);g.fill()
        g.fillStyle=c;g.beginPath();g.roundRect(x,y,4,rh,2);g.fill()
        const note=out?tr('Loại'):down?tr('Ngã'):Math.round(dist(p,q))+'m'
        g.font='800 '+fs*.86+'px "Baloo 2",sans-serif';g.textAlign='right';g.fillStyle=down?'#ffd0c8':'#c4dbe4';g.fillText(note,x+bw-6,y+rh*.4);const nw=g.measureText(note).width
        g.font='800 '+fs+'px "Baloo 2",sans-serif';g.textAlign='left';g.fillStyle='#fff7de'
        let n=tag(i);const max=bw-nw-22;if(g.measureText(n).width>max){while(n.length>1&&g.measureText(n+'…').width>max)n=n.slice(0,-1);n+='…'}
        g.fillText(n,x+10,y+rh*.4)
        g.fillStyle='#ffffff30';g.fillRect(x+10,y+rh-6,bw-16,3.5);g.fillStyle=down?'#ff6a55':hp>.6?'#7df09a':hp>.3?'#ffd24a':'#ff6a55';g.fillRect(x+10,y+rh-6,(bw-16)*hp,3.5)
        g.globalAlpha=1
        if(out||scoped)return
        const at=seen(q);if(!at)return
        const X=at[0]*W,Y=at[1]*H,w=34*h;g.globalAlpha=.9;g.textAlign='center';g.font='800 '+10*h+'px "Baloo 2",sans-serif';g.lineWidth=3*h;g.lineJoin='round';g.strokeStyle='#0d2033c0';g.strokeText(tag(i),X,Y-9*h);g.fillStyle=c;g.fillText(tag(i),X,Y-9*h)
        g.fillStyle='#0d2033a0';g.fillRect(X-w/2,Y-2*h,w,3.5*h);g.fillStyle=down?'#ff6a55':'#7df09a';g.fillRect(X-w/2,Y-2*h,w*hp,3.5*h);g.globalAlpha=1
      })
    }
    // La bàn: dải ngắn ở giữa phía trên, chấm vàng là hướng vòng kế
    if(!big && p.f>=GLIDE && p.f<OUT){
      const w=Math.min(W*.26,H*.62), y=H*(phone?.165:.045), span=1.9, rose=['N','','E','','S','','W','']
      g.save();g.beginPath();g.rect(W/2-w/2,0,w,H*.26);g.clip();g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';g.strokeStyle='#0d2033a0'
      const mark=(dir:number,fn:(x:number)=>void)=>{const d=Math.atan2(Math.sin(yaw-dir),Math.cos(yaw-dir));if(Math.abs(d)<span/2){g.globalAlpha=Math.min(1,(span/2-Math.abs(d))*4);fn(W/2+d/span*w)}}
      for(let i=0;i<24;i++)mark(Math.PI-i*Math.PI/12,x=>{
        const text=i%3?'':rose[i/3]
        if(text){g.font='800 '+11*h+'px "Baloo 2",sans-serif';g.lineWidth=3*h;g.strokeText(text,x,y);g.fillText(text,x,y)}
        else{g.fillStyle='#0d203370';g.fillRect(x-1.4,y-3*h,2.8,6*h);g.fillStyle='#fff';g.fillRect(x-.7,y-3*h,1.4,6*h)}
      })
      if(dist(p,s.next)>s.next.r*.4)mark(Math.atan2(s.next.x-p.x,s.next.z-p.z),x=>{g.fillStyle='#ffda60';g.beginPath();g.moveTo(x,y+7*h);g.lineTo(x-4*h,y+13*h);g.lineTo(x+4*h,y+13*h);g.fill();g.fillStyle='#fff'})
      g.restore()
    }
    if(p.f>=LIVE && p.f!==OUT && !roam && (red||danger))label(red?tr('Tên lửa · {0}s',clock(s.red!.at-t)):tr('Khí độc! Vào bo'),W*.5,H*.255,14*h,'#fff',red?'#bf3730e6':'#5f7d1ee6')
    // Ai vừa hạ ai
    s.feed.filter(q=>t-q.t<6&&!q.d).slice(-3).forEach((q,i)=>{
      const who=(k:number)=>k<0?tr('Bão'):tag(k), hot=q.a===me||q.b===me, font=Math.max(9,10.5*h), text=who(q.a)+(q.h?'  ◉›  ':'  ›  ')+who(q.b)
      if(phone)line(text,W-R-Math.max(8,H*(look.out?.03:.235)),H*(.145+i*.055),font,hot)
      else{g.font='800 '+font+'px "Baloo 2",sans-serif';line(text,.02*H+g.measureText(text).width,.02*H+size+f*3.6+i*font*1.5,font,hot)}
    })
    if(p.f>=LIVE && p.f!==OUT && !big && !roam){
      const now=place(p)?.name??''
      if(now!==area){area=now;since=t}
      const q=t-since
      if(now && q<3.4 && t>INTRO+1){g.globalAlpha=Math.min(1,q*3,(3.4-q)*2);g.font='800 '+27*h+'px "Baloo 2",sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineWidth=5*h;g.lineJoin='round';g.strokeStyle='#0d2033';g.fillStyle='#fff3cf';g.strokeText(tr(now),W*.5,H*.3);g.fillText(tr(now),W*.5,H*.3);g.globalAlpha=1}
    }
    if(t<INTRO)label(tr('Chuẩn bị nhảy · {0}s',clock(INTRO-t)),W*.5,H*(phone?.24:.12),15*h)
    else if (p.f===ABOARD) label(tr('Cửa đã mở · Tự nhảy sau {0}s',clock(INTRO+FLY-t)),W*.5,H*.29,16*h)
    else if(p.f<LIVE) label(tr('Độ cao {0} m', Math.max(0,Math.round(p.y-ground(p.x,p.z)))),W*.5,H*.8,15*h)
    if(phone && !big && p.f===LIVE){
      const down=s.actors.find(v=>v.team===p.team&&v.f===DOWN)
      if(down)label(tr('Đồng đội cần cứu · {0} m',Math.round(dist(p,down))),W*.5,H*.33,14*h,'#fff','#a72d37')
    }
    if(big){g.fillStyle='#041a32ab';g.fillRect(0,0,W,H)}
    const x=big?(W-size)/2:L+.02*H,y=big?(H-size)/2:T+.02*H
    g.save();g.translate(x+size/2,y+size/2);g.beginPath();g.roundRect(-size/2,-size/2,size,size,12);g.clip()
    const local=!big && p.f>=LIVE && phone
    const k=size/(local?210:1000)*(big?look.mk:1)
    g.scale(k,k)
    if(local)g.translate(-p.x,-p.z);else if(big)g.translate(-look.mx,-look.mz)
    g.fillStyle='#135373';g.fillRect(-999,-999,1998,1998);g.drawImage(map,-450,-450)
    if(big){g.strokeStyle='#ffffff30';g.lineWidth=1/k;g.beginPath();for(let i=-400;i<=400;i+=100){g.moveTo(i,-500);g.lineTo(i,500);g.moveTo(-500,i);g.lineTo(500,i)}g.stroke()}
    g.beginPath();g.rect(-990,-990,1980,1980);g.arc(zone.x,zone.z,zone.r,0,Math.PI*2)
    g.fillStyle='#c6eb3370';g.fill('evenodd')
    g.beginPath();g.arc(s.next.x,s.next.z,s.next.r,0,Math.PI*2);g.lineWidth=1.8/k;g.strokeStyle='#fff';g.stroke()
    if(s.red){g.fillStyle='#f22b2fc9';g.beginPath();g.arc(s.red.x,s.red.z,42,0,Math.PI*2);g.fill()}
    if(p.f===ABOARD){g.strokeStyle='#fff';g.setLineDash([5/k,4/k]);g.beginPath();g.moveTo(-385,0);g.lineTo(385,0);g.stroke();g.setLineDash([])}
    if(local||big){
      stations.forEach((q,i)=>{if(s.used.includes(i))return;g.fillStyle='#92ffdd';g.fillRect(q.x-2/k,q.z-6/k,4/k,12/k);g.fillRect(q.x-6/k,q.z-2/k,12/k,4/k)})
      g.fillStyle='#ffb141';s.cars.forEach(c=>{if(c.hp>0)g.fillRect(c.x-3/k,c.z-2/k,6/k,4/k)})
    }
    for(const c of s.crates) if(!c.open){g.fillStyle='#ff4b3a';g.strokeStyle='#fff';g.lineWidth=1.5/k;g.beginPath();g.rect(c.x-5/k,c.z-5/k,10/k,10/k);g.fill();g.stroke()}
    if(big){
      g.textAlign='center';g.textBaseline='middle';g.lineJoin='round'
      for(const a of AREAS){const f=(big?15:9)*h/k;g.font='800 '+f+'px "Baloo 2",sans-serif';g.lineWidth=f*.26;g.strokeStyle='#15283a';g.fillStyle='#fff6da';g.strokeText(tr(a.name),a.x,a.z);g.fillText(tr(a.name),a.x,a.z)}
    }
    g.fillStyle='#fff';g.fillRect(yacht.x-10,yacht.z-38,20,76)
    for(const q of s.actors) if(q.f!==OUT && q!==p && (!phone||p.team===q.team)){
      if(!phone&&s.time<INTRO)continue
      g.fillStyle=q.team===p.team?(q.f===DOWN?'#ff4733':MATE[mates.findIndex(o=>o.q===q)]??'#42eaff'):'#ff7557'
      g.beginPath();g.arc(q.x,q.z,(phone||big?4:2)/k,0,Math.PI*2);g.fill()
      const n=s.actors.indexOf(q)
      if(big && !phone && (look.mk>1.8||real(n))){g.font='800 '+11*h/k+'px "Baloo 2",sans-serif';g.lineWidth=3*h/k;g.strokeStyle='#15283a';g.fillStyle='#fff';g.strokeText(tag(n),q.x,q.z-11*h/k);g.fillText(tag(n),q.x,q.z-11*h/k)}
    }
    g.translate(p.x,p.z);g.rotate(-yaw);g.scale(1/k,1/k)
    g.fillStyle='#ffe655';g.strokeStyle='#142134';g.lineWidth=1.8;g.beginPath();g.moveTo(0,10);g.lineTo(-7,-7);g.lineTo(0,-4);g.lineTo(7,-7);g.closePath();g.fill();g.stroke()
    g.restore()
    if(big&&look.mk>1.05){g.font='800 '+12*h+'px "Baloo 2",sans-serif';g.textAlign='left';g.fillStyle='#ffdc79';g.fillText('×'+look.mk.toFixed(1),x+14*h,y+16*h)}
    if(big)label(tr('✚ Trạm hồi sinh   ▬ Xe   ■ Tiếp tế   ● Đồng đội'),W*.5,H*.9,14*h)
  }
}

