import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { preview } from 'vite'
import puppeteer from 'puppeteer-core'

const root = new URL('../_site/',import.meta.url)
const read = file => readFileSync(new URL(file,root),'utf8')
const { games, contributors } = JSON.parse(read('games.json'))
const ids = readdirSync(new URL('../games/',import.meta.url)).filter(id=>existsSync(new URL('../games/'+id+'/manifest.ts',import.meta.url)))
assert.deepEqual(games.map(g=>g.id).sort(),ids.sort())
for (const g of games) {
  const html = read('games/'+g.id+'/index.html')
  assert.ok(html.includes('games/'+g.id+'/share.jpg'))
  assert.ok(html.includes('twitter:card') && html.includes('og:description'))
  assert.equal(JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]).name, g.en.title)
  assert.ok(g.contributors.length && g.contributors.every(c=>Object.hasOwn(contributors,c)))
  for (const file of [g.cover,g.video,...g.images,g.shareImage].filter(Boolean)) {
    assert.ok(new URL(file,root).href.startsWith(root.href) && existsSync(new URL(file,root)),file)
  }
}
const path = '/vibe-arcade-game/'
const server = await preview({ configFile:false, base:path, build:{outDir:'_site'}, preview:{host:'127.0.0.1',port:4812} })
const url = server.resolvedUrls.local[0]
const executablePath = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>existsSync(p))
const browser = await puppeteer.launch({executablePath,args:process.env.CI?['--no-sandbox']:[]})
try {
  const page=await browser.newPage(), errors=[]
  page.setDefaultTimeout(9000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.url().startsWith(url)&&r.status()>=400)errors.push(r.url())})
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
  await page.goto(url)
  await page.waitForSelector('.tile')
  assert.equal(await page.$eval('#count',el=>Number(el.textContent)),games.length)
  await page.click('#next')
  await page.click('#screen')
  assert.ok(page.url().includes('/games/'))
  assert.ok(await page.$('.credits'))
  await page.reload()
  await page.waitForSelector('dialog[open]')
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>!document.querySelector('dialog[open]'))
  await page.click('#language')
  await page.type('#query','dau truong son mau')
  const titles = await page.$$eval('.tile strong',nodes=>nodes.map(n=>n.textContent))
  const title = id => games.find(g=>g.id===id).vi.title
  assert.deepEqual([...titles].sort(),[title('fps'),title('survival')].sort())
  await page.click('.tile:nth-child('+(titles.indexOf(title('fps'))+1)+')')
  assert.ok(page.url().endsWith('/games/fps/'))
  await page.click('.gallery button:nth-child(2)')
  await page.waitForFunction(()=>document.querySelector('.still')?.naturalWidth>0)
  await page.goBack()
  await page.waitForFunction(()=>!document.querySelector('dialog[open]'))
  await page.$eval('#query',e=>{e.focus(); e.select()})
  await page.keyboard.press('Backspace')
  await page.click('#more')
  assert.equal(await page.$$eval('.tile',nodes=>nodes.length),games.length)
  for (const width of [320,390,844,1366]) {
    await page.setViewport({width,height:780})
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,'Horizontal overflow at '+width)
  }
  await page.click('#random')
  await page.waitForSelector('dialog[open]')
  await page.click('#close')
  await page.waitForFunction(()=>!location.pathname.includes('/games/'))
  await page.click('#pad [data-dir="Right"]')
  for(let i=0;i<4;i++)await page.keyboard.press('ArrowRight')
  assert.match(await page.$eval('#score',el=>el.textContent),/1$/)
  assert.deepEqual(errors,[])
  console.log('Passed catalogue, previews, navigation, controls and layout tests')
} finally {await browser.close();await server.close()}
