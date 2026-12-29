'use strict'
const $ = id => document.getElementById(id)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const ctx = id => $(id).getContext('2d')
const ink = '#110d2a'
function box(c, color, x, y, w, h) {
  c.fillStyle = color
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}
function bevel(c, color, x, y, w, h, cut) {
  for (let i=0; i<h; i++) {
    const k = Math.max(0, cut-Math.min(i,h-i-1))
    box(c,color,x+k,y+i,w-2*k,1)
  }
}
function star(c,x,y,s,color) {
  box(c,color,x-s,y,s*2+1,1)
  box(c,color,x,y-s,1,s*2+1)
  if(s>2) box(c,color,x-1,y-1,3,3)
}
const glyph = {
 R:[30,17,17,30,20,18,17], I:[31,4,4,4,4,4,31], K:[17,18,20,24,20,18,17],
 O:[14,17,17,17,17,17,14], N:[17,25,25,21,19,19,17], A:[14,17,17,31,17,17,17],
 C:[15,16,16,16,16,16,15], D:[30,17,17,17,17,17,30], E:[31,16,16,30,16,16,31],
 G:[15,16,16,23,17,17,15], M:[17,27,31,21,17,17,17], S:[15,16,16,14,1,1,30]
}
function word(text,y,size,weight,colors) {
  const c = ctx('title')
  const width = (text.length*6-1)*size+text.length*weight
  const start = Math.floor((360-width)/2)
  for (const [depth,border,color] of [[6,3,ink],[0,3,ink],[5,0,colors[2]],[2,0,colors[1]],[0,0,colors[0]]]) {
    for(const [i,letter] of [...text].entries()) {
      glyph[letter]?.forEach((bits,row)=>{
        for(let j=0;j<5;j++) if(bits & (16>>j)) {
          box(c,color,start+i*(size*6+weight)+j*size-border,y+row*size+depth-border,size+weight+2*border,size+2*border)
        }
      })
    }
  }
}
word('RIIKON',4,9,5,['#fffbdc','#ffeabe','#bf6483'])
word('ARCADE GAMES',91,5,0,['#ffdb47','#ffa125','#d05032'])

function landscape() {
  const c = ctx('sky'), area = $('home')
  const w = c.canvas.width = Math.round(area.clientWidth / (area.clientWidth>800?3:2))
  const h = c.canvas.height = Math.round(area.clientHeight / (area.clientWidth>800?3:2))
  let seed=171
  const rng=()=> (seed=(seed*16807)%2147483647)/2147483647
  const grad=c.createLinearGradient(0,0,0,h)
  ;[[0,'#100e27'],[.25,'#1d194b'],[.57,'#483387'],[.78,'#ba548c'],[.91,'#ff996b'],[1,'#fec166']].forEach(([p,color])=>grad.addColorStop(p,color))
  box(c,grad,0,0,w,h)
  for(let i=0;i<w*h/490;i++) {
    const x=rng()*w,y=rng()*h*.77
    if(x<w*.46 && y<h*.75 && y>h*.16) continue
    star(c,x,y,rng()<.93?0:1,['#f3deba','#836abb','#877cca','#f8a49a'][i%4])
  }
  // Stepped clouds and multiple mountain ranges, all snapped to the same pixel grid.
  for(let j=0;j<30;j++){
    const y=h*(.51+rng()*.33),x=rng()*w
    if(x<w*.44 && y<h*.74) continue
    const col=y>h*.69?'#ff967c80':'#ad6cbb59'
    for(let k=0;k<4;k++)box(c,col,x+k*6,y-k*2,53-12*k,2)
  }
  for(let j=0;j<3;j++){
    let drift=0
    for(let x=0;x<w;x+=2){
      drift=drift*.92+rng()*3-1.5
      const y=h*(.83+.045*j)+drift+9*Math.sin(x*.042+j*4)+5*Math.sin(x*.095+j*2)-Math.pow(Math.abs(x*2/w-1),5)*h*.12
      box(c,['#8e467d','#4d3472','#2e2256'][j],x,y,2,h-y+1)
    }
  }
  const pine=(x,y,s,col)=>{
    box(c,col,x-1,y-s,2,s)
    for(let i=0;i<3;i++){
      for(let j=0;j<s*.4;j+=2){
        const r=Math.floor(j*.37+i)
        box(c,col,x-r,y-s+i*s*.22+j,r*2+1,2)
      }
    }
  }
  for(let j=0;j<2;j++)for(let x=-4;x<w+8;x+=3+Math.floor(rng()*7)){
    const edge=Math.pow(Math.abs(x*2/w-1),4)
    const y=h*(.96+.03*j)-edge*20
    const col=['#241c47','#100e27'][j]
    pine(x,y,Math.round((10+edge*46)*(.6+rng()*.75)),col)
    box(c,col,x-5,y-5,12,h-y+8)
  }
  if(w>300){
    star(c,w*.045,h*.32,3,'#ffdc79')
    star(c,w*.47,h*.43,3,'#7af7f5')
    star(c,w*.95,h*.29,4,'#ffefac')
    star(c,w*.925,h*.34,1,'#ffefac')
  }
  // Keep the title and the copy legible as the terrain moves behind them.
  const fog=c.createRadialGradient(w*.24,h*.56,10,w*.24,h*.56,w*.43)
  fog.addColorStop(0,'#1a1544a8');fog.addColorStop(.7,'#20174955');fog.addColorStop(1,'#21164100')
  box(c,fog,0,0,w,h)
}
new ResizeObserver(landscape).observe($('home'))
function cabinet() {
  const c=ctx('console')
  const rect=(...a)=>box(c,...a), b=(...a)=>bevel(c,...a)
  b('#11092399',6,151,202,14,7)
  for(const x of [32,161]){
    b(ink,x,142,28,16,3);rect('#483672',x+4,146,20,7)
  }
  for(let i=0;i<28;i++){
    rect(ink,74-i,26-i,3,3);rect(ink,75+i,26-i,3,3)
  }
  for(const x of [47,102]){
    rect('#9084d2',x,0,3,3)
    for(let i=0;i<25;i++)rect('#aa9ee6',x+(x===47?i:-i),i+1,1,1)
  }
  b(ink,60,20,32,10,5);b('#8877bc',64,22,24,6,3)
  b(ink,8,24,201,126,9)
  b('#3e347b',12,28,193,118,7)
  b('#6c63ac',12,28,193,112,7)
  b('#a597f5',12,28,190,109,6)
  rect('#dad2ff',20,28,173,3)
  rect('#eae2ff',12,36,3,94)
  rect('#8c80cf',16,134,182,4)
  b(ink,19,34,154,91,5);b('#544684',21,36,150,87,4)
  rect('#191132',23,38,146,83)
  b(ink,174,34,28,104,4)
  b('#443674',176,36,24,99,3)
  b(ink,47,125,98,16,2)
  for(const x of [22,150]) for(let i=0;i<5;i++)rect('#332455',x+4*i,128,2,8)
  for(const x of [26,194])rect('#dfd5ff',x,142,3,2)
  star(c,7,44,4,'#ffe77b');star(c,211,129,3,'#fffada')
}
cabinet()
function cat(c) {
  const b=(...a)=>bevel(c,...a),r=(...a)=>box(c,...a)
  b(ink,26,12,10,14,4);b('#ff8b35',29,14,5,9,2)
  b(ink,2,8,28,21,5);b('#ff9f37',4,9,24,18,4)
  for(const x of [3,19]){
    for(let y=0;y<11;y++){
      const left=x===3?x+Math.max(0,2-y):x+Math.max(0,8-y)
      r(ink,left,y,Math.min(10,3+y),1)
    }
    r('#ff9b37',x+2,4,6,7);r('#ffcade',x+3,6,3,4)
  }
  for(const x of [12,16,20]) r('#de612e',x,9,2,4)
  b('#ffebbe',8,17,16,8,3)
  for (const x of [9,21]) {r(ink,x,15,2,4);r('#fb7065',x-2,19,4,1)}
  r(ink,15,18,3,2);r(ink,16,20,1,1)
  for(const x of [5,21]){b(ink,x,23,8,5,1);r('#fff0c1',x+1,24,6,3)}
}
cat($('cat').firstChild.getContext('2d'))
function coin(c,x,y,s) {
  const b=(color,dx,dy,w,h,cut)=>bevel(c,color,x+dx*s,y+dy*s,w*s,h*s,cut*s)
  b(ink,0,0,16,19,4);b('#e58222',1,1,14,17,4);b('#ffdc40',1,1,13,15,4)
  b('#ee8a20',4,3,8,11,2);b('#ffd536',5,4,6,10,1);b('#fff4a1',6,5,2,7,0)
}
coin(ctx('prize'),4,2,2)
star(ctx('prize'),34,7,4,'white')
function burst(e) {
  if(reduced.matches) return
  const {x,y,width,height}=e.getBoundingClientRect()
  for(let i=0;i<16;i++){
    const bit=document.createElement('i')
    bit.className='spark'
    Object.assign(bit.style,{left:x+width/2+'px',top:y+height/2+'px',background:['#ffd14b','#ff739d','#50ffd5'][i%3]})
    document.body.append(bit)
    const a=i*2.4, r=45+i*3
    bit.animate([{transform:'scale(1)'},{transform:'translate('+Math.cos(a)*r+'px,'+(Math.sin(a)*r-25)+'px) rotate(180deg)',opacity:0}],{duration:650,easing:'ease-out'}).onfinish=()=>bit.remove()
  }
}
$('cat').onclick=()=>{
  burst($('cat'))
  if(!reduced.matches) $('cat').animate([{translate:'0 0'},{translate:'0 -28px'},{translate:'0 0'}],{duration:400})
}
$('home').onpointermove=e=>{
  if(reduced.matches||e.pointerType!=='mouse') return
  const m=document.querySelector('.machine')
  m.style.setProperty('--x',(e.clientX/innerWidth-.5)*12+'px')
  m.style.setProperty('--y',(e.clientY/innerHeight-.5)*9+'px')
}

const base = new URL('.',document.baseURI)
document.querySelector('base').href=base.href
const repo = 'https://github.com/konnn04/vibe-arcade-game'
const kinds = {all:['All games','Tất cả'],party:['Party','Hội nhóm'],action:['Action','Hành động'],race:['Racing','Đua xe'],team:['Co-op','Đồng đội'],board:['Board','Cờ bàn'],card:['Cards','Bài']}
const modal=$('modal'), content=$('content'), video=$('display')
const t=(en,vi)=>lang==='vi'?vi:en
let lang='en', games=[], people={}, kind='all', seats=0, limit=8, filtered=[], showing, active, motion=!reduced.matches
try { if(localStorage.siteLang==='vi')lang='vi' } catch {}
const node=(tag,text,cls)=>{
  const e=document.createElement(tag)
  if(text!=null)e.textContent=text
  if(cls)e.className=cls
  return e
}
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const plain=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d')
const capacity=g=>t('Up to '+g.maxPlayers+' phones','Tối đa '+g.maxPlayers+' máy')
const localGame=g=>new URL('games/'+g.id+'/',base)
function link(url,title,cls){
  const a=node('a',title,cls)
  a.href=url
  return a
}
function label(e,text){
  e.setAttribute('aria-label',text)
  e.title=text
}
function playback() {
  if(motion && showing?.video && !document.hidden && !modal.open && inView) video.play().catch(()=>{})
  else video.pause()
  $('motion').innerHTML=icon(motion?'pause':'play')
  label($('motion'),motion?t('Pause preview','Tạm dừng'):t('Play preview','Xem thử'))
}
let inView=true
new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;playback()}).observe(video)
document.addEventListener('visibilitychange',playback)
reduced.onchange=()=>{motion=!reduced.matches; playback()}
function tune(g) {
  if(!g)return
  $('caption').textContent=g[lang].title
  for(const id of ['screen','caption'])label($(id),g[lang].title)
  if(g!==showing){
    showing=g
    $('poster').src=g.cover
    video.hidden=true
    video.onplaying=()=>video.hidden=false
    video.onloadeddata=()=>video.hidden=false
    video.onerror=()=>video.hidden=true
    if(g.video) video.src=g.video
    else video.removeAttribute('src')
    $('motion').disabled=!g.video
    if(!reduced.matches)$('console').animate([{filter:'brightness(1.3)'},{filter:'none'}],{duration:260})
  }
  playback()
}
function change(step){
  if(games.length)tune(games[(games.indexOf(showing)+step+games.length)%games.length])
}
$('prev').onclick=()=>change(-1)
$('next').onclick=()=>change(1)
$('motion').onclick=()=>{motion=!motion;playback()}
$('tune').onclick=()=>change(1+Math.floor(Math.random()*(games.length-1)))
$('screen').onclick=$('caption').onclick=()=>showing && openGame(showing)
function tile(g) {
  const b=node('button',null,'tile'),thumb=node('span',null,'thumb')
  const img=new Image()
  img.loading='lazy';img.alt='';img.src=g.cover;thumb.append(img)
  const meta=node('em')
  meta.innerHTML=icon('people')
  meta.append(t('Up to ','Tối đa ')+g.maxPlayers+' · '+t(...kinds[g.kind]))
  b.append(thumb,node('strong',g[lang].title),meta)
  let v
  function start(){
    if(!g.video||v||reduced.matches||navigator.connection?.saveData)return
    v=node('video');v.loop=true;v.playsInline=true;v.muted=true
    v.onplaying=()=>v?.classList.add('on')
    v.src=g.video;thumb.append(v);v.play().catch(stop)
  }
  function stop(){if(v){v.pause();v.remove();v=null}}
  b.onmouseenter=start;b.onmouseleave=stop;b.onfocus=start;b.onblur=stop
  b.onclick=()=>{stop();openGame(g)}
  return b
}
function render(reset=true) {
  if(reset) limit=8
  const words=plain($('query').value).trim().split(/\s+/)
  filtered=games.filter(g=>{
    const name=plain([g.en.title,g.vi.title,g.id,g.tags].join(' '))
    return (kind==='all'||g.kind===kind)&&g.maxPlayers>=seats&&words.every(s=>name.includes(s))
  })
  for(const b of $('genres').children)b.setAttribute('aria-pressed',String(b.value===kind))
  $('grid').replaceChildren(...filtered.slice(0,limit).map(tile))
  $('count').textContent=filtered.length
  $('more').hidden=limit>=filtered.length
  $('more').textContent=t('Show all games','Xem tất cả')+' ('+filtered.length+')'
  $('random').disabled=!filtered.length
  $('status').hidden=!!filtered.length
  $('status').textContent=t('No match. Try fewer players or another search.','Chưa có trò phù hợp. Thử ít người hơn hoặc đổi từ khóa.')
}
$('query').oninput=()=>render()
$('players').onchange=e=>{seats=Number(e.target.value);render()}
$('more').onclick=()=>{
  const old=limit;limit=games.length;render(false)
  $('grid').children[old]?.focus({preventScroll:true})
}
$('random').onclick=()=>{
  if(filtered.length){burst($('random'));openGame(filtered[Math.floor(Math.random()*filtered.length)])}
}
function clip(src,cover,loop){
  if(!src){const i=new Image();i.className='still';i.src=cover;i.alt='';return i}
  const v=node('video')
  v.controls=true;v.loop=loop;v.muted=loop;v.playsInline=true;v.poster=cover;v.src=src
  if(!reduced.matches)v.play().catch(()=>{})
  v.onerror=()=>v.replaceWith(clip(null,cover,false))
  return v
}
function show(title,...elements) {
  document.querySelector('.setup video').pause()
  content.replaceChildren(...elements)
  label(modal,title)
  modal.showModal()
  modal.scrollTop=0
  playback()
}
function openGame(g,push=true) {
  active=g
  const info=node('div',null,'info'),copy=g[lang], player=node('div')
  player.append(clip(g.video,g.cover,true))
  info.append(node('h2',copy.title),node('p',copy.tagline))
  const orientation=g.orientation==='portrait'?t('Portrait','Dọc'):t('Landscape','Ngang')
  info.append(node('b',[t(...kinds[g.kind]),capacity(g),orientation].join(' · ')))
  if(g.defaultPlayers!==g.maxPlayers)info.append(node('p',t('The default setup supports '+g.defaultPlayers+' phones. Change the mode or display to add more.','Thiết lập mặc định cho phép '+g.defaultPlayers+' máy. Đổi chế độ hoặc màn hình để thêm người.')))
  if(g.images.length){
    const gallery=node('div',null,'gallery')
    for(const src of [g.cover,...g.images]){
      const b=node('button'), img=new Image()
      img.loading='lazy';img.src=src;img.alt=src===g.cover?t('Replay clip','Xem lại clip'):src.split('/').pop().split('.')[0]
      b.append(img)
      b.onclick=()=>player.replaceChildren(clip(src===g.cover?g.video:null,src,true))
      gallery.append(b)
    }
    info.append(gallery)
  }
  const ul=node('ul')
  for(const line of copy.howto)ul.append(node('li',line))
  info.append(node('h3',t('How to play','Cách chơi')),ul)
  for(const item of copy.guide){
    const d=node('details')
    d.append(node('summary',item.title),...item.lines.map(l=>node('p',l)));info.append(d)
  }
  const credits=node('div',null,'credits')
  for(const key of g.contributors){
    const p=people[key]
    if(p.url){
      const a=link(p.url,'@'+p.name)
      if(p.avatar){
        const img=new Image();img.src=p.avatar;img.alt='';img.onerror=()=>img.remove();a.prepend(img)
      }
      credits.append(a)
    }else{
      const ai=node('span',p.name+' (AI)');ai.prepend(node('i','✦'));credits.append(ai)
    }
  }
  info.querySelector('b').after(credits)
  credits.setAttribute('aria-label',t('Contributors','Người đóng góp'))
  credits.prepend(node('strong',t('Contributors','Người đóng góp')))
  const share=node('button',t('Copy game link','Sao chép liên kết'),'btn')
  share.style.marginTop='28px'
  share.onclick=async()=>{
    try {await navigator.clipboard.writeText(localGame(g).href);share.textContent=t('Copied!','Đã sao chép!')}
    catch {prompt(t('Game link','Liên kết'),localGame(g).href)}
  }
  info.append(share)
  if(push)history.pushState({game:g.id},'',localGame(g))
  show(copy.title,player,info)
  document.title=copy.title+' · Riikon Arcade Games'
}
$('trailer').onclick=()=>show(t('Trailer','Giới thiệu'),clip('media/trailer.mp4','share.jpg',false))
$('close').onclick=()=>modal.close()
modal.onclick=e=>{if(e.target===modal)modal.close()}
let navigating=false
modal.onclose=()=>{
  content.replaceChildren()
  if(active&&!navigating){
    if(history.state?.game) history.back()
    else history.replaceState(null,'',base)
  }
  active=null;navigating=false
  document.title='Riikon Arcade Games · '+t('Local multiplayer games','Game nhiều người trong mạng LAN')
  playback()
}
function route(){
  const g=games.find(game=>localGame(game).pathname===location.pathname)
  if(g)openGame(g,false)
  else if(modal.open){navigating=true;modal.close()}
}
window.addEventListener('popstate',route)
function translate(){
  document.documentElement.lang=lang
  for(const el of document.querySelectorAll('[data-vi]')){
    el.dataset.en??=el.textContent
    el.textContent=lang==='vi'?el.dataset.vi:el.dataset.en
  }
  $('language').innerHTML=t('EN <span>/ VI</span>','VI <span>/ EN</span>')
  $('query').placeholder=t('Search games…','Tìm game…')
  label($('query'),$('query').placeholder); label($('players'),t('Phones','Điện thoại'))
  label($('prev'),t('Previous game','Game trước'));label($('next'),t('Next game','Game sau'))
  label($('tune'),t('Random game','Game ngẫu nhiên'));label($('close'),t('Close','Đóng'))
  label($('cat'),t('Pet the cat','Vuốt mèo'))
  $('guide').href=repo+'/blob/main/docs/ADD_GAME'+t('','.vi')+'.md'
  $('genres').replaceChildren(...Object.keys(kinds).map(key=>{
    const b=node('button',t(...kinds[key]));b.value=key;b.onclick=()=>{kind=key;render()};return b
  }))
  const max=Math.max(1,...games.map(g=>g.maxPlayers))
  $('players').replaceChildren(new Option(t('Any group size','Số người'),'0'),...Array.from({length:max},(_,i)=>new Option((i+1)+t(i?' players':' player',' người'),i+1)))
  $('players').value=seats
  if(games.length){render(false);tune(showing||games.find(g=>g.id==='kart')||games[0])}
  drawBoard()
}
$('language').onclick=()=>{
  lang=lang==='en'?'vi':'en'
  try{localStorage.siteLang=lang}catch{}
  translate()
}
let px=1,py=2,cx=6,cy=2,score=0
function drawBoard(){
  const c=ctx('board')
  for(let i=0;i<8;i++)for(let j=0;j<5;j++)box(c,(i+j)%2?'#332b58':'#2b234d',27*i,23*j,27,24)
  coin(c,cx*27+5,cy*23+3,1)
  c.drawImage($('cat').firstChild,px*27,py*23,27,21)
  $('score').textContent=t('Coins','Xu')+' × '+score
}
function move(dir){
  px=Math.min(7,Math.max(0,px+(dir==='Right')-(dir==='Left')))
  py=Math.min(4,Math.max(0,py+(dir==='Down')-(dir==='Up')))
  if(px===cx&&py===cy){
    score++;burst($('score'))
    do{cx=Math.floor(Math.random()*8);cy=Math.floor(Math.random()*5)}while(px===cx&&py===cy)
  }
  drawBoard()
}
for(const b of $('pad').children){
  label(b,b.dataset.dir)
  b.onclick=()=>move(b.dataset.dir)
}
document.addEventListener('keydown',e=>{
  if(modal.open||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,select,video'))return
  if(e.key==='/'&&!e.shiftKey){e.preventDefault();$('query').focus();return}
  if(!e.key.startsWith('Arrow'))return
  const bounds=$('board').getBoundingClientRect()
  if(bounds.top>0&&bounds.bottom<innerHeight){e.preventDefault();move(e.key.slice(5))}
  else if(inView&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();change(e.key==='ArrowLeft'?-1:1)}
})
translate()
async function load(){
  try{
    const response=await fetch('games.json',{cache:'no-cache'})
    if(!response.ok)throw Error('HTTP '+response.status)
    const data=await response.json()
    games=data.games;people=data.contributors
    if(data.donate){$('donate').href=data.donate;$('donate').hidden=false}
    $('version').textContent='v'+data.version
    $('version').href=repo+'/releases/tag/v'+data.version
    for(const [file,name] of Object.entries({'windows-x64.exe':'Windows x64','android.apk':'Android','linux-x64':'Linux x64','linux-arm64':'Linux ARM64'})){
      const a=link(repo+'/releases/download/v'+data.version+'/arcade-lan-'+data.version+'-'+file,name,'btn'+(file.startsWith('windows')?'':' hollow'))
      a.insertAdjacentHTML('afterbegin',icon('down'))
      $('platforms').append(a)
    }
    translate();route()
  }catch(error){
    console.error(error)
    $('status').hidden=false
    $('status').textContent=t('Could not load the catalogue. ','Không tải được danh mục. ')
    const retry=node('button',t('Try again','Thử lại'));retry.onclick=()=>location.reload();$('status').append(retry)
  }
}
load()
