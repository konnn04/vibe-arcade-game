import { writeFileSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import puppeteer from 'puppeteer-core'

const brand = 'Riikon Arcade Games'
const esc = s => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const source = 'https://github.com/konnn04/vibe-arcade-game'
const root = new URL(process.env.SITE_URL || 'https://konnn04.is-a.dev/vibe-arcade-game/')
if (!root.pathname.endsWith('/')) root.pathname += '/'
if (root.protocol !== 'https:' && root.protocol !== 'http:') throw Error('Invalid SITE_URL')
const absolute = path => new URL(path, root).href
const canonical = g => absolute(g ? 'games/' + g.id + '/' : '')

export async function profiles(games) {
  const profiles = Object.create(null)
  const ids = new Set(games.flatMap(g => g.contributors))
  for(const id of ids){
    if (id.startsWith('ai:')) { profiles[id] = { type:'ai', name:id.slice(3) }; continue }
    if (!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(id)) throw Error('Invalid GitHub username: ' + id)
    const p = profiles[id] = {type:'github', name:id, url:'https://github.com/'+id, avatar:'https://github.com/'+id+'.png?size=96'}
    try {
      const res = await fetch('https://api.github.com/users/'+id,{signal:AbortSignal.timeout(5000)})
      if (!res.ok) throw Error(String(res.status))
      const user = await res.json()
      if (user.login.toLowerCase()===id.toLowerCase() && user.avatar_url.startsWith('https://avatars.githubusercontent.com/')) {
        p.url=user.html_url
        p.avatar=user.avatar_url+'&s=96'
      }
    } catch { console.warn('Using fallback profile for '+id) }
  }
  return profiles
}

export async function publishMetadata(dir, games, version, contributors) {
  const template = readFileSync(join(dir,'index.html'),'utf8')
  const chrome = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium'].find(f=>existsSync(f))
  if (!chrome) throw Error('Set CHROME to the Chrome or Chromium executable')
  const browser = await puppeteer.launch({executablePath:chrome,headless:true,args:process.env.CI?['--no-sandbox']:[]})
  try {
    const page = await browser.newPage()
    await page.setViewport({width:1200,height:630})
    const font=readFileSync(join(dir,'font.css'),'utf8')
    const image = g => 'data:image/svg+xml;base64,' + readFileSync(join(dir,g.cover)).toString('base64')
    const covers = games.map(g=>'<a href="'+canonical(g)+'">'+esc(g.en.title)+'</a>').join(' · ')
    for(const g of [null,...games]) {
      const title = g ? g.en.title+' · '+brand : brand+' · Local multiplayer games'
      const description = g ? g.en.tagline+'. Watch gameplay and learn how to play '+g.en.title+' with up to '+g.maxPlayers+' phones.' :
        'Play '+games.length+' local multiplayer games with your phones as controllers. Download '+brand+' for Windows, Linux or Android. No internet needed to play.'
      const url = canonical(g), poster = g ? 'games/'+g.id+'/share.jpg':'share.jpg'
      const featured = g ? [g] : ['kart','wolf','fps','golf'].map(id=>games.find(game=>game.id===id)).filter(Boolean)
      const sample = featured.length ? featured : games.slice(0,4)
      await page.setContent(`<style>${font}
        *{box-sizing:border-box}body{margin:0;padding:58px;height:630px;display:flex;align-items:center;gap:45px;background:radial-gradient(ellipse at 78% 105%,#9a427b,#312061 46%,#120e2a 90%);color:#fffae2;font:600 30px 'Familjen Grotesk',sans-serif}
        h1{font:900 74px/.99 Anybody,sans-serif;letter-spacing:-3px;margin:22px 0 35px;text-shadow:0 6px #812f61;overflow-wrap:anywhere}
        article{width:45%}b{color:#ffcf41}div{display:grid;grid-template-columns:${g?'1fr':'1fr 1fr'};gap:14px;width:55%;transform:rotate(-5deg)}
        img{width:100%;border:6px solid #a497fb;box-shadow:0 8px #100d21}</style>
        <article><b>${g?brand:games.length+' games · 1–8 players'}</b><h1>${esc(g?g.en.title:brand)}</h1>${g?esc(g.en.tagline):'Your phone is the controller.'}</article>
        <div>${sample.map(game=>'<img src="'+image(game)+'">').join('')}</div>`)
      await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))
        const h=document.querySelector('h1')
        for(let size=74; size>38 && (h.parentElement.offsetHeight>542||h.scrollWidth>h.clientWidth);size-=2) h.style.fontSize=size+'px'
      })
      await page.screenshot({path:join(dir,poster),type:'jpeg',quality:90})
      const schema = g ? {
        '@type':'VideoGame',name:g.en.title,alternateName:g.vi.title,description,url,image:absolute(poster),
        author:g.contributors.filter(key=>contributors[key].type==='github').map(key=>({'@type':'Person',name:contributors[key].name,url:contributors[key].url})),
        numberOfPlayers:{'@type':'QuantitativeValue',maxValue:g.maxPlayers},inLanguage:['en','vi'],
        gamePlatform:['Windows','Linux','Android']
      } : { '@type':'WebSite',name:brand,url,description,inLanguage:['en','vi'],sameAs:source,
        hasPart:games.map(game=>({'@type':'VideoGame',name:game.en.title,url:canonical(game)})) }
      const meta=`<base href="${g?'../../':'./'}">
<title>${esc(title)}</title>
<link rel="canonical" href="${esc(url)}">
<meta name="description" content="${esc(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${brand}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${absolute(poster)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${absolute(poster)}">
<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org',...schema}).replaceAll('<','\\u003c')}</script>`
      const fallback = g ? '<h2>'+esc(g.en.title)+'</h2><p>'+esc(g.en.tagline)+'</p><ul>'+g.en.howto.map(l=>'<li>'+esc(l)+'</li>').join('')+'</ul>' : covers
      const html=template.replace(/<meta name="description"[\s\S]+?<\/title>/,()=>meta)
        .replace('<div id="grid"></div>',()=>'<noscript>'+fallback+' <a href="'+source+'/releases/latest">Download v'+version+'</a></noscript><div id="grid"></div>')
      writeFileSync(join(dir,g?'games/'+g.id+'/index.html':'index.html'),html)
    }
  } finally {await browser.close()}
  writeFileSync(join(dir,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+[null,...games].map(g=>'<url><loc>'+esc(canonical(g))+'</loc></url>').join('\n')+'\n</urlset>\n')
  writeFileSync(join(dir,'robots.txt'),'User-agent: *\nAllow: /\nSitemap: '+absolute('sitemap.xml')+'\n')
}
