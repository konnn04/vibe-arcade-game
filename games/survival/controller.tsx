import { useEffect, useRef, useState, type ReactNode } from 'react'
import { clamp, tr, wrapAngle, type ControllerProps } from '@arcade/sdk'
import { buzz, PadButton, Stick, useInput } from '@arcade/sdk/controls'
import { MOVE, PadArea, useSlot, type Slots } from '@arcade/sdk/layout'
import { GUNICON } from '../fps/icons'
import { GUNS } from '../fps/kit'
import { look } from './look'
import { ABOARD, DIVE, DOWN, GLIDE, LIVE, neutral, OUT, type Hud } from './sim'
import './controller.css'

const actions: Record<string,string> = { drive:'Lái xe', exit:'Xuống xe', help:'Giữ để cứu', recall:'Giữ để hồi sinh', climb:'Dùng thang', armor:'Nhặt giáp', med:'Lấy hộp cứu thương', crate:'Mở thùng tiếp tế' }
const LAY: Slots = {
  move:{...MOVE,x:33,y:34,s:44}, fire:{side:'r',x:37,y:33,s:31}, aim:{side:'r',x:13,y:58,s:20}, jump:{side:'r',x:12,y:35,s:20},
  load:{side:'r',x:14,y:12,s:16}, heal:{side:'l',x:66,y:12,s:15}, use:{side:'r',x:44,y:62,s:22}, air:{side:'r',x:26,y:30,s:34},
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
  drive:<path fillRule="evenodd" d="M12 1.500a10.500 10.500 0 1 1 0 21 10.500 10.500 0 0 1 0-21zm0 3A7.500 7.500 0 0 0 4.700 10.500l5-.7a3.200 3.200 0 0 1 4.600 0l5 .7A7.500 7.500 0 0 0 12 4.500zM4.700 13.600a7.500 7.500 0 0 0 5.600 5.700l-.6-3.900zm14.600 0l-5 1.800-.6 3.900a7.500 7.500 0 0 0 5.600-5.700z"/>,
  exit:<path d="M3 2h11v5h-3V5H6v14h5v-2h3v5H3zM15.500 7l6 5-6 5v-3.400H9v-3.200h6.500z"/>,
  help:<path fillRule="evenodd" d="M12 22C5 17 1.500 13.300 1.500 8.700A5.700 5.700 0 0 1 12 5.600a5.700 5.700 0 0 1 10.500 3.100C22.500 13.300 19 17 12 22zM10.700 8.500V11H8.200v2.600h2.500v2.500h2.600v-2.500h2.500V11h-2.500V8.500z"/>,
  recall:<path d="M10.500 12.500h3V22h-3zM12 6.500a2.700 2.700 0 1 1 0 5.400 2.700 2.700 0 0 1 0-5.400zM6.500 3.800l2 2a5 5 0 0 0 0 7l-2 2a7.800 7.800 0 0 1 0-11zm11 0a7.800 7.800 0 0 1 0 11l-2-2a5 5 0 0 0 0-7zM3 .8l1.900 1.900a9.500 9.500 0 0 0 0 13.200L3 17.800A12 12 0 0 1 3 .8zm18 0a12 12 0 0 1 0 17l-1.900-1.900a9.500 9.500 0 0 0 0-13.200z"/>,
  climb:<path d="M5 1.500h3V5h8V1.500h3v21h-3V19H8v3.500H5zM8 7.800v2.700h8V7.800zm0 5.500V16h8v-2.700z"/>,
  armor:<path d="M7 2l2 1.500c.8 1.600 5.200 1.600 6 0L17 2l3.500 2v6.500l-1.700 1.700.7 8.800-7.500 2-7.500-2 .7-8.800-1.700-1.700V4z"/>,
  crate:<path fillRule="evenodd" d="M2 6l10-4.500L22 6v12l-10 4.500L2 18zm10 1.800L16.800 6 12 4 7.200 6zM4.700 8.500v7.900l6 2.600v-8zm14.600 0l-6 2.500v8l6-2.600z"/>,
}
const Svg=({n}:{n:string})=><svg className="pad-ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden>{ICON[n]}</svg>
const Gun=({w}:{w:number})=><svg className="sr-gun-ico" viewBox="0 0 24 18" fill="currentColor" aria-hidden><path d={GUNICON[w]}/></svg>

export default function Controller({hud:h,send,paused}: ControllerProps<Hud>) {
  const input = useInput(neutral(),send)
  const [zoom, setZoom] = useState(false), [map, setMap] = useState(false)
  const drag = useRef({ id:-1, x:0, y:0 })
  useEffect(()=>{
    Object.assign(look,{active:true,a:Math.PI/2,p:0,aim:false,map:false,fire:false})
    return ()=>{ look.active=false;look.map=false }
  },[])
  useEffect(()=>{
    if (paused || h?.f === OUT || h?.f === DOWN) {
      drag.current.id=-1; look.fire=false; look.aim=false; setZoom(false)
      input.set({fire:false,aim:false,use:false,x:0,z:0},true)
    }
  },[paused,h?.f])
  const start = (e: React.PointerEvent, fire=false) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    if (fire) { buzz(10);look.fire=true;input.set({fire:true},true) }
    if (drag.current.id<0) drag.current={id:e.pointerId,x:e.clientX,y:e.clientY}
  }
  const move = (e: React.PointerEvent) => {
    const c=drag.current
    if (c.id!==e.pointerId) return
    const k=(zoom ? 1.35 : 3.25)/Math.max(290,innerHeight)
    look.a=wrapAngle(look.a-(e.clientX-c.x)*k)
    look.p=clamp(look.p-(e.clientY-c.y)*k,-1.3,1.25)
    c.x=e.clientX;c.y=e.clientY
    input.set({a:look.a,p:look.p})
  }
  const end = (e: React.PointerEvent) => {
    if (drag.current.id===e.pointerId) drag.current.id=-1
    if (look.fire && e.currentTarget.classList.contains('sr-fire')) {look.fire=false;input.set({fire:false},true)}
  }
  const touch={onPointerMove:move,onPointerCancel:end,onPointerUp:end,onLostPointerCapture:end}
  const phase=h?.f??ABOARD, armed=phase===LIVE && !h?.vehicle
  const jump=phase===ABOARD?'Nhảy khỏi máy bay':phase===DIVE?'Bung dù':phase===GLIDE?'Cắt dù':'Nhảy'
  const pick=h?.action.startsWith('gun') ? GUNS[Number(h.action.slice(3))]?.name : ''
  const jumpIcon=phase===ABOARD?'dive':phase===DIVE?'chute':phase===GLIDE?'cut':'jump'
  const used=h?.action ? pick ? tr('Nhặt {0}',tr(pick)) : tr(actions[h.action]) : ''
  const tap=(k:'jump'|'reload'|'heal'|'swap')=>(d:boolean)=>{ if(d) input.set({[k]:input.cur[k]+1},true) }
  return <PadArea id="survival" slots={LAY} className={map ? 'sr-pad mapping' : 'sr-pad'}>
    <button className="sr-map-btn" aria-label={tr('Bản đồ đảo')} aria-pressed={map} onClick={()=>{ look.map=!map;setMap(!map) }} />
    {phase<DOWN && <>
      <div className="sr-drag" onPointerDown={e=>start(e)} {...touch}/>
      {phase!==ABOARD && <Stick slot="move" label={tr('Di chuyển')} onMove={(x,z)=>input.set({x,z},!x&&!z)}/>}
      {!h?.vehicle && h?.canJump && <PadButton key={phase===LIVE?'jump':'air'} slot={phase===LIVE?'jump':'air'} className={'round'+(phase===LIVE?'':' sr-gold')} label={tr(jump)} onChange={tap('jump')}><Svg n={jumpIcon}/></PadButton>}
      {armed && h && <>
        <Fire label={tr('Bắn')} on={e=>start(e,true)} touch={touch}/>
        <PadButton slot="aim" className={'round'+(zoom?' sr-gold':'')} label={tr('Ngắm')} onChange={d=>{ if(!d)return;look.aim=!zoom;setZoom(!zoom);input.set({aim:!zoom},true) }}><Svg n="aim"/></PadButton>
        <PadButton slot="load" className={'round'+(h.mag<=GUNS[h.g].mag*.25&&!h.reload?' sr-gold':'')} label={tr('Nạp')} onChange={tap('reload')}>{h.reload>0 ? <b>{h.reload.toFixed(1)}</b> : <Svg n="load"/>}</PadButton>
        {h.kits>0 && h.hp<100 && <PadButton slot="heal" className="round sr-med" label={tr('Dùng hộp cứu thương')} onChange={tap('heal')}><Svg n="heal"/><em>{h.kits}</em></PadButton>}
        <div className={'sr-cross'+(h.hit?' hit':'')} hidden={zoom&&GUNS[h.g].scope}><i/><i/><i/><i/></div>
      </>}
      {h?.action && <PadButton slot="use" className="round sr-use" label={used} onChange={use=>input.set({use},true)}>
        {pick ? <Gun w={Number(h.action.slice(3))}/> : <Svg n={h.action==='med'?'heal':h.action}/>}
        {h.progress>0 && <svg className="sr-ring" viewBox="0 0 40 40" aria-hidden><circle cx="20" cy="20" r="18.500" pathLength="100" strokeDasharray={`${h.progress*100} 100`}/></svg>}
        <span>{used}</span>
      </PadButton>}
    </>}
    {h && phase>=LIVE && phase<OUT && <div className="sr-bar">
      <div className={'sr-hp'+(h.hp<35?' low':'')}><b>{h.hp}</b><i><s style={{width:h.hp+'%'}}/>{h.armor>0 && <u style={{width:h.armor+'%'}}/>}</i></div>
      {armed && <button className="sr-guns" disabled={h.alt<0} aria-label={tr('Đổi súng')} onPointerDown={()=>{ if(h.alt>=0){buzz(10);tap('swap')(true)} }}><Gun w={h.g}/><b>{h.mag}</b>{h.alt>=0 && <small><Gun w={h.alt}/></small>}</button>}
    </div>}
    {phase===DOWN && <div className="sr-status">{tr('Chờ cứu · {0}s',h!.bleed)}</div>}
    {phase===OUT && <div className="sr-status watching">{tr('Đang theo dõi')}</div>}
    {h?.from!=null && phase<OUT && <div className="sr-from" style={{rotate:`${look.a-h.from}rad`}}/>}
    {h?.hurt && <div className="sr-hurt"/>}
    {map && <button className="sr-close-map" aria-label={tr('Đóng bản đồ')} onClick={()=>{look.map=false;setMap(false)}}/>}
  </PadArea>
}
/** Nút bắn: giữ để bắn, kéo để vừa bắn vừa xoay. */
function Fire({label,on,touch}:{label:string;on(e:React.PointerEvent):void;touch:object}) {
  const at=useSlot('fire'),[down,setDown]=useState(false)
  if(!at)return null
  return <div role="button" aria-label={label} className={`pad-btn round pad-item sr-fire ${down?'is-down':''} ${at.edit?.sel?'is-sel':''}`} style={at.style} {...(at.edit?at.edit.on:{...touch,onPointerDown:(e:React.PointerEvent)=>{setDown(true);on(e)},onPointerUpCapture:()=>setDown(false),onPointerCancelCapture:()=>setDown(false)})}><Svg n="fire"/></div>
}
