import { useEffect, useRef, useState, type ReactNode } from 'react'
import { clamp, tr, wrapAngle, type ControllerProps } from '@arcade/sdk'
import { buzz, PadButton, Stick, useGyroAim, useInput } from '@arcade/sdk/controls'
import { MOVE, PadArea, useSlot, type Slots } from '@arcade/sdk/layout'
import { Bomb, GUNICON } from '../fps/icons'
import { GUNS } from '../fps/kit'
import { pad } from '../fps/look'
import { Around, Bag, BagIcon, Cross, Setup } from './bag'
import { AMMOS, FEED } from './items'
import { useLean } from '../fps/lean'
import { look, opt, pan } from './look'
import { ABOARD, DIVE, DOWN, GLIDE, LIVE, neutral, OUT, type Hud } from './sim'
import './controller.css'

const actions: Record<string,string> = { drive:'Lái xe', exit:'Xuống xe', help:'Giữ để cứu', recall:'Giữ để hồi sinh', climb:'Dùng thang', crate:'Mở thùng tiếp tế' }
const LAY: Slots = {
  move:{...MOVE,x:33,y:34,s:44}, fire:{side:'r',x:37,y:33,s:31}, aim:{side:'r',x:13,y:58,s:20}, jump:{side:'r',x:12,y:35,s:20},
  load:{side:'r',x:14,y:12,s:16}, heal:{side:'l',x:59,y:11,s:16}, drink:{side:'l',x:76,y:12,s:16}, bag:{side:'l',x:66,y:30,s:16}, low:{side:'r',x:33,y:9,s:16}, use:{side:'r',x:44,y:62,s:22}, burn:{side:'r',x:12,y:79,s:16}, fog:{side:'r',x:30,y:79,s:16}, air:{side:'r',x:26,y:30,s:34},
}
/** Icon nét đặc, khung 24. */
const ICON: Record<string,ReactNode> = {
  fire:<path d="M12 1.500c2.600 2.200 4 5 4 8.500v5H8v-5c0-3.500 1.400-6.300 4-8.500zM8 16.500h8V20H8zM7 21h10v2H7z" transform="rotate(45 12 12)"/>,
  aim:<path fillRule="evenodd" d="M10.800 1h2.400v3.100a8 8 0 0 1 6.700 6.700H23v2.400h-3.100a8 8 0 0 1-6.700 6.700V23h-2.400v-3.100a8 8 0 0 1-6.700-6.700H1v-2.400h3.100a8 8 0 0 1 6.700-6.700zM12 6.400a5.600 5.600 0 1 0 0 11.200 5.600 5.600 0 0 0 0-11.200zm0 3.500a2.100 2.100 0 1 1 0 4.200 2.100 2.100 0 0 1 0-4.200z"/>,
  jump:<path d="M12 2l8 8.500h-4.700V16H8.700v-5.500H4zM6 18.500h12V22H6z"/>,
  dive:<path d="M12 22l-8.500-9h5V2h7v11h5z"/>,
  chute:<path d="M12 1.500c6 0 10.500 3.800 10.500 9-1.200-1-2.600-1.300-4-.7L13.600 18h-3.200L5.500 9.800c-1.400-.6-2.800-.3-4 .7 0-5.200 4.500-9 10.500-9zM8 9.800l3 5.200V9.300c-1-.3-2.100-.1-3 .5zm8 0c-.9-.6-2-.8-3-.5V15zM9.500 19h5v3.500h-5z"/>,
  cut:<path fillRule="evenodd" d="M6 13a4.500 4.500 0 0 1 3.300 1.400l1.300-1.900L4 2.500l2.600-1L12 9.800l5.400-8.300 2.600 1-6.600 10 1.300 1.900A4.500 4.500 0 1 1 13 16l-1-1.500-1 1.500a4.500 4.500 0 1 1-5-3zm0 2.400a2.100 2.100 0 1 0 0 4.200 2.100 2.100 0 0 0 0-4.200zm12 0a2.100 2.100 0 1 0 0 4.200 2.100 2.100 0 0 0 0-4.200z"/>,
  load:<path d="M12 3a9 9 0 0 1 6.600 2.900L21 3.500V11h-7.500l2.900-2.900A6 6 0 1 0 18 13h3a9 9 0 1 1-9-10z"/>,
  heal:<path fillRule="evenodd" d="M8 5V3.500A2 2 0 0 1 10 1.500h4a2 2 0 0 1 2 2V5h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm2.200 0h3.600V3.700h-3.600zM10.500 9v2.500H8v3h2.500V17h3v-2.500H16v-3h-2.500V9z"/>,
  drink:<path fillRule="evenodd" d="M7.500 1.500h9L18 4v16l-1.500 2.500h-9L6 20V4zM13 7l-4.500 6h3L11 17.500l4.500-6.200h-3z"/>,
  low:<path d="M14.500 2a2.700 2.700 0 1 1 0 5.400 2.700 2.700 0 0 1 0-5.400zM12.500 8.500l3.700 2.300 3.300-.8.600 2.300-4.300 1.100-2-1.200-1.300 2.600 3.500 2.200v5h-2.600v-3.600L9.300 16l-2.500 6H4l4-9.500 1.500-2.600-3 .9-1.300 2.700-2.200-1 1.800-3.700z"/>,
  drive:<path fillRule="evenodd" d="M12 1.500a10.500 10.500 0 1 1 0 21 10.500 10.500 0 0 1 0-21zm0 3A7.500 7.500 0 0 0 4.700 10.500l5-.7a3.200 3.200 0 0 1 4.600 0l5 .7A7.500 7.500 0 0 0 12 4.500zM4.700 13.600a7.500 7.500 0 0 0 5.600 5.700l-.6-3.900zm14.600 0l-5 1.800-.6 3.900a7.500 7.500 0 0 0 5.600-5.700z"/>,
  exit:<path d="M3 2h11v5h-3V5H6v14h5v-2h3v5H3zM15.500 7l6 5-6 5v-3.400H9v-3.200h6.500z"/>,
  help:<path fillRule="evenodd" d="M12 22C5 17 1.500 13.300 1.500 8.700A5.700 5.700 0 0 1 12 5.600a5.700 5.700 0 0 1 10.500 3.100C22.500 13.300 19 17 12 22zM10.700 8.500V11H8.200v2.600h2.500v2.500h2.600v-2.500h2.500V11h-2.500V8.500z"/>,
  recall:<path d="M10.500 12.500h3V22h-3zM12 6.500a2.700 2.700 0 1 1 0 5.400 2.700 2.700 0 0 1 0-5.400zM6.500 3.800l2 2a5 5 0 0 0 0 7l-2 2a7.800 7.800 0 0 1 0-11zm11 0a7.800 7.800 0 0 1 0 11l-2-2a5 5 0 0 0 0-7zM3 .8l1.900 1.900a9.500 9.500 0 0 0 0 13.200L3 17.800A12 12 0 0 1 3 .8zm18 0a12 12 0 0 1 0 17l-1.900-1.900a9.500 9.500 0 0 0 0-13.200z"/>,
  climb:<path d="M5 1.500h3V5h8V1.500h3v21h-3V19H8v3.500H5zM8 7.800v2.700h8V7.800zm0 5.500V16h8v-2.700z"/>,
  crate:<path fillRule="evenodd" d="M2 6l10-4.500L22 6v12l-10 4.500L2 18zm10 1.800L16.800 6 12 4 7.200 6zM4.700 8.500v7.900l6 2.600v-8zm14.600 0l-6 2.500v8l6-2.600z"/>,
}
const Svg=({n}:{n:string})=><svg className="pad-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden>{ICON[n]}</svg>
const Gun=({w}:{w:number})=><svg className="sr-gun-ico" viewBox="0 0 24 18" fill="currentColor" aria-hidden><path d={GUNICON[w]}/></svg>

export default function Controller({hud:h,send,paused,caps}: ControllerProps<Hud>) {
  const input = useInput(neutral(),send)
  const [zoom, setZoom] = useState(false), [map, setMap] = useState(false)
  const [low, setLow] = useState(false)
  const drag = useRef({ id:-1, x:0, y:0 }), [open,setOpen] = useState<''|'bag'|'set'>(''), [,redraw] = useState(0)
  const hud = useRef(h), trig = useRef({down:false,t:0,shot:0,on:false}), zoomed = useRef(false), slip = useRef(0)
  hud.current=h;zoomed.current=zoom
  const act=(cmd:string)=>input.set({cmd,ask:input.cur.ask+1},true)
  const sight=(on:boolean)=>{ if(on===zoomed.current)return;zoomed.current=on;look.aim=on;setZoom(on);input.set({aim:on},true) }
  const tilt=useLean(()=>zoomed.current,on=>{trig.current.on=false;sight(on)},v=>{look.ln=v;input.set({lean:v},true)}), upright=useRef(tilt.reset);upright.current=tilt.reset
  /** Xoay góc nhìn, k là radian mỗi đơn vị. */
  const turn=(dx:number,dy:number,k:number)=>{ look.a=wrapAngle(look.a-dx*k);look.p=clamp(look.p-dy*k*(opt.inv?-1:1),-1.3,1.25) }
  useGyroAim(!!caps?.gyro&&opt.gyro>0&&!paused,(y,p)=>{
    if(hud.current?.f===OUT||hud.current?.vehicle||opt.gyro===1&&!zoomed.current)return
    const k=(.35+opt.gk*.17)/look.zoom;look.a=wrapAngle(look.a+y*k);look.p=clamp(look.p+p*k,-1.3,1.25)
  })
  useEffect(()=>{
    // Mỗi khung hình: gửi góc nhìn mới, và quyết định lúc nào thật sự bóp cò
    let id=0
    const f=()=>{
      id=requestAnimationFrame(f)
      const c=input.cur,q=trig.current,g=GUNS[hud.current?.g??5],now=performance.now(),a=Math.round(look.a*1e4)/1e4,p=Math.round(look.p*1e4)/1e4,held=now-q.t
      const hold=pad.hold===2||pad.hold===1&&!!g.scope
      if(q.down&&hold&&!q.on&&!zoomed.current&&held>170){q.on=true;sight(true);buzz(8)}
      const fire=q.down&&(!hold||zoomed.current&&(!q.on||g.auto))||now<q.shot||pad.auto&&look.hot&&!!hud.current&&hud.current.mag>0&&!hud.current.vehicle
      if(!q.down&&q.on&&now>q.shot+120){q.on=false;sight(false)}
      look.fire=fire
      if(!zoomed.current&&look.ln)upright.current()
      if(fire!==c.fire)input.set({fire,a,p},true);else if(a!==c.a||p!==c.p||c.auto!==opt.grab)input.set({a,p,auto:opt.grab})
    }
    f();return ()=>cancelAnimationFrame(id)
  },[])
  useEffect(()=>{
    Object.assign(look,{active:true,a:-2.15,p:0,aim:false,map:false,fire:false,drag:false})
    return ()=>{ look.active=look.map=look.out=false }
  },[])
  useEffect(()=>{
    if (paused || h?.f === OUT || h?.f === DOWN) {
      drag.current.id=-1; look.drag=false; trig.current={down:false,t:0,shot:0,on:false}; look.fire=false; look.aim=false; zoomed.current=false; tilt.reset(); setZoom(false); setLow(false); setOpen('')
      input.set({fire:false,aim:false,crouch:false,use:false,x:0,z:0},true)
    }
  },[paused,h?.f])
  look.using=h?.using??'';look.out=h?.f===OUT
  const start = (e: React.PointerEvent, fire=false) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    if (fire) { buzz(10);const q=trig.current;q.down=true;q.t=performance.now();q.shot=0 }
    if (drag.current.id<0) drag.current={id:e.pointerId,x:e.clientX,y:e.clientY};look.drag=drag.current.id>=0
  }
  const move = (e: React.PointerEvent) => {
    const c=drag.current
    if (c.id!==e.pointerId) return
    turn(e.clientX-c.x,e.clientY-c.y,(zoom ? 1.35*(.25+opt.ads*.15) : 3.25*(.25+pad.sens*.15))/Math.max(290,innerHeight)*(opt.assist?look.slow:1))
    c.x=e.clientX;c.y=e.clientY
  }
  const end = (e: React.PointerEvent) => {
    if (drag.current.id===e.pointerId) {drag.current.id=-1;look.drag=false}
    const q=trig.current
    if (!q.down || !e.currentTarget.classList.contains('sr-fire')) return
    q.down=false
    // Bấm nhanh thì bắn một phát; đang giữ để ngắm thì thả ra mới bắn
    const g=GUNS[hud.current?.g??5],hold=pad.hold===2||pad.hold===1&&!!g.scope
    if(performance.now()-q.t<110||hold&&(!q.on||!g.auto))q.shot=performance.now()+90
  }
  const touch={onPointerMove:move,onPointerCancel:end,onPointerUp:end,onLostPointerCapture:end}
  const phase=h?.f??ABOARD, armed=phase===LIVE && !h?.vehicle && !h?.aboard
  const jump=phase===ABOARD?'Nhảy khỏi máy bay':phase===DIVE?'Bung dù':phase===GLIDE?'Cắt dù':'Nhảy'
  const jumpIcon=phase===ABOARD?'dive':phase===DIVE?'chute':phase===GLIDE?'cut':'jump'
  const used=h?.action ? tr(actions[h.action]) : ''
  const tap=(k:'jump'|'reload'|'heal'|'swap'|'drink'|'burn'|'fog')=>(d:boolean)=>{ if(d) input.set({[k]:input.cur[k]+1},true) }
  return <PadArea id="survival" slots={LAY} className={'sr-pad'+(map?' mapping':open?' busy':'')}>
    <button className="sr-map-btn" aria-label={tr('Bản đồ đảo')} aria-pressed={map} onClick={()=>{ if(!map){look.mk=1;look.mx=look.mz=0} look.map=!map;setMap(!map) }} />
    {phase<DOWN && <>
      <div className="sr-drag" onPointerDown={e=>start(e)} {...touch}/>
      {phase!==ABOARD && !h?.aboard && <Stick slot="move" label={tr('Di chuyển')} onMove={(x,z)=>input.set({x,z},!x&&!z)}/>}
      {!h?.vehicle && h?.canJump && <PadButton key={phase===LIVE?'jump':'air'} slot={phase===LIVE?'jump':'air'} className={'round'+(phase===LIVE?'':' sr-gold')} label={tr(jump)} onChange={d=>{ if(d&&low){setLow(false);input.set({crouch:false},true)} else tap('jump')(d) }}><Svg n={jumpIcon}/></PadButton>}
      {armed && h && <>
        <Fire label={tr('Bắn')} on={e=>start(e,true)} touch={touch}/>
        <PadButton slot="aim" className={'round pad-lean'+(zoom?' sr-gold':'')+['  is-l','',' is-r'][tilt.ln+1]} label={tr('Ngắm')} onChange={tilt.down} onDrag={tilt.drag}><Svg n="aim"/></PadButton>
        <PadButton slot="load" className={'round'+(h.mag<=GUNS[h.g].mag*.25&&!h.reload&&h.ammo>0?' sr-gold':'')} label={tr('Nạp')} onChange={tap('reload')}>{h.reload>0 ? <b>{h.reload.toFixed(1)}</b> : <Svg n="load"/>}</PadButton>
        <PadButton slot="low" className={'round'+(low?' sr-gold':'')} label={tr('Ngồi, trượt')} onChange={d=>{ if(!d)return;buzz(10);const go=!low;input.set({crouch:go},true);if(go&&h.fast)slip.current=window.setTimeout(()=>input.set({crouch:false},true),950);else{clearTimeout(slip.current);setLow(go)} }}><Svg n="low"/></PadButton>
        {(h.kits>0 && h.hp<100 || h.using==='kit') && <PadButton slot="heal" className="round sr-med" label={tr('Dùng hộp cứu thương')} onChange={tap('heal')}><Svg n="heal"/><em>{h.kits}</em>{h.using==='kit'&&<Ring v={h.progress}/>}</PadButton>}
        {h.drinks>0 && <PadButton slot="drink" className="round sr-can" label={tr('Uống nước tăng lực')} onChange={tap('drink')}><Svg n="drink"/><em>{h.drinks}</em>{h.using==='drink'&&<Ring v={h.progress}/>}</PadButton>}
        {h.bombs[0]>0 && <PadButton slot="burn" className="round sr-burn" label={tr('Ném bom lửa')} onChange={tap('burn')}><Bomb k={0}/><em>{h.bombs[0]}</em></PadButton>}
        {h.bombs[1]>0 && <PadButton slot="fog" className="round sr-fog" label={tr('Ném bom khói')} onChange={tap('fog')}><Bomb k={1}/><em>{h.bombs[1]}</em></PadButton>}
        {!(zoom&&GUNS[h.g].scope)&&<Cross hit={h.hit}/>}
        {!h.over && <PadButton slot="bag" className={'round'+(h.load>h.room*.9?' sr-gold':'')} label={tr('Mở túi đồ')} onChange={d=>{ if(d)setOpen('bag') }}><BagIcon/></PadButton>}
        {!open && !zoom && !h.over && <Around h={h} act={act}/>}
      </>}
      {h?.action && <PadButton slot="use" className="round sr-use" label={used} onChange={use=>input.set({use},true)}>
        <Svg n={h.action}/>
        {h.progress>0 && !h.using && <Ring v={h.progress}/>}
        <span>{used}</span>
      </PadButton>}
    </>}
    {h && phase>=LIVE && phase<OUT && !h.aboard && <div className="sr-bar">
      <div className={'sr-hp'+(h.hp<35?' low':'')}><b>{h.hp}</b><i><s style={{width:h.hp+'%'}}/>{h.armor>0 && <u style={{width:h.armor+'%'}}/>}</i>{h.boost>0 && <em className="sr-boost">{h.boost}s</em>}</div>
    </div>}
    {h && armed && <div className="sr-arms">
      {<button className="sr-guns" disabled={h.alt<0} aria-label={tr('Đổi súng')} onPointerDown={()=>{ if(h.alt>=0){buzz(10);tap('swap')(true)} }}>{h.alt>=0 && <small><Gun w={h.alt}/></small>}<Gun w={h.g}/><b className={h.mag?'':'dry'}>{h.mag}</b><i style={{color:AMMOS[FEED[h.g]].color}}>{h.ammo}</i></button>}
    </div>}
    {h?.got && phase===LIVE && <div className={'sr-got'+(h.got==='Túi đầy, vứt bớt đồ'?' warn':'')}>{h.got==='Túi đầy, vứt bớt đồ'?'':'+ '}{tr(h.got)}</div>}
    {armed && h && !h.mag && !h.ammo && <div className="sr-got warn">{tr('Hết đạn, tìm hộp đạn')}</div>}
    {phase===DOWN && <div className="sr-status">{tr('Chờ cứu · {0}s',h!.bleed)}</div>}
    {phase===OUT && <div className="sr-watch"><button aria-label={tr('Người trước')} onClick={()=>{buzz(8);look.step--}}>‹</button><b>{tr('Đang theo dõi')}</b><button aria-label={tr('Người sau')} onClick={()=>{buzz(8);look.step++}}>›</button></div>}
    {h?.from!=null && phase<OUT && <div className="sr-from" style={{rotate:`${look.a-h.from}rad`}}/>}
    {!!h && h.blow>0 && <div className="sr-blow" key={h.blow}><b>{h.blow}</b><span>{tr(h.vehicle?'Xe sắp nổ, nhảy ra!':'Xe sắp nổ, chạy ra xa!')}</span></div>}
    {h?.hurt && <div className="sr-hurt"/>}
    {phase<DOWN && <button className="sr-gear" aria-label={tr('Cài đặt bắn súng')} onClick={()=>{buzz(8);setOpen(open==='set'?'':'set')}}><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><path fillRule="evenodd" d="M10.300 1.500h3.400l.5 2.900 1.700.7 2.400-1.700 2.400 2.400-1.700 2.400.7 1.700 2.900.5v3.400l-2.900.5-.7 1.700 1.700 2.400-2.400 2.400-2.400-1.700-1.700.7-.5 2.900h-3.400l-.5-2.900-1.700-.7-2.400 1.700-2.400-2.400L5 16l-.7-1.700-2.900-.5v-3.400l2.900-.5L5 8.200 3.300 5.800l2.400-2.400 2.400 1.700 1.700-.7zM12 8.300a3.700 3.700 0 1 0 0 7.400 3.700 3.700 0 0 0 0-7.400z"/></svg></button>}
    {open==='bag' && h && armed && <Bag h={h} act={act} use={k=>tap(k)(true)} close={()=>setOpen('')}/>}
    {open==='set' && <Setup gyro={!!caps?.gyro} redraw={()=>redraw(n=>n+1)} close={()=>setOpen('')}/>}
    {map && <Chart close={()=>{look.map=false;setMap(false)}}/>}
  </PadArea>
}
/** Nút bắn: giữ để bắn, kéo để vừa bắn vừa xoay. */
function Fire({label,on,touch}:{label:string;on(e:React.PointerEvent):void;touch:object}) {
  const at=useSlot('fire'),[down,setDown]=useState(false)
  if(!at)return null
  return <div role="button" aria-label={label} className={`pad-btn round pad-item sr-fire ${down?'is-down':''} ${at.edit?.sel?'is-sel':''}`} style={at.style} {...(at.edit?at.edit.on:{...touch,onPointerDown:(e:React.PointerEvent)=>{setDown(true);on(e)},onPointerUpCapture:()=>setDown(false),onPointerCancelCapture:()=>setDown(false)})}><Svg n="fire"/></div>
}
const Ring=({v}:{v:number})=><svg className="sr-ring" viewBox="0 0 40 40" aria-hidden><circle cx="20" cy="20" r="18.500" pathLength="100" strokeDasharray={`${v*100} 100`}/></svg>
/** Bản đồ lớn: một ngón kéo, hai ngón phóng, chạm đúp phóng nhanh. */
function Chart({close}:{close():void}) {
  const on=useRef(new Map<number,[number,number]>()), last=useRef(0)
  const scale=()=>1000/(innerHeight*.91*look.mk)
  const down=(e:React.PointerEvent)=>{
    if((e.target as HTMLElement).closest('button'))return
    e.currentTarget.setPointerCapture(e.pointerId);on.current.set(e.pointerId,[e.clientX,e.clientY])
    if(on.current.size===1){if(e.timeStamp-last.current<280)pan(0,0,look.mk>3?1/look.mk:1.9);last.current=e.timeStamp}
  }
  const move=(e:React.PointerEvent)=>{
    const p=on.current,old=p.get(e.pointerId);if(!old)return
    const other=[...p].find(([id])=>id!==e.pointerId)?.[1]
    // Hai ngón: mỗi ngón góp một nửa quãng kéo
    const half=other?2:1,k=other?Math.hypot(e.clientX-other[0],e.clientY-other[1])/Math.max(20,Math.hypot(old[0]-other[0],old[1]-other[1])):1
    pan(-(e.clientX-old[0])*scale()/half,-(e.clientY-old[1])*scale()/half,k);p.set(e.pointerId,[e.clientX,e.clientY])
  }
  const up=(e:React.PointerEvent)=>{on.current.delete(e.pointerId)}
  return <div className="sr-close-map" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={e=>pan(0,0,e.deltaY<0?1.2:1/1.2)}>
    <nav><button aria-label={tr('Đóng bản đồ')} onClick={close}>✕</button><button aria-label={tr('Phóng to')} onClick={()=>pan(0,0,1.5)}>+</button><button aria-label={tr('Thu nhỏ')} onClick={()=>pan(0,0,1/1.5)}>−</button></nav>
  </div>
}
