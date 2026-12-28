// Chụp hình tướng, tháp và bẫy của Thủ Thành cho bảng chọn trên điện thoại: node scripts/tower-pics.mjs → games/tower/icons/*.webp
import { mkdirSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'
import { chrome } from './lab.mjs'
const { createServer } = await import('vite')
const root = process.cwd().replace(/\\/g, '/'), at = (f) => `/@fs/${root}/${f}`, port = 26900 + (process.pid % 90)
const page = `<!doctype html><body><canvas id=c width=192 height=192></canvas><script type=module>
import * as THREE from 'three'
import { Actor } from '${at('games/tower/view.ts')}'
import { part } from '${at('games/tower/world.ts')}'
import * as C from '${at('games/tower/data.ts')}'
const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), alpha: true, antialias: true, preserveDrawingBuffer: true }), sc = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff6e0', 3), cam = new THREE.PerspectiveCamera(24, 1, .1, 100)
r.toneMapping = THREE.ACESFilmicToneMapping; sun.position.set(3, 5, 6); sc.add(sun, new THREE.HemisphereLight('#ffffff', '#a89a90', 2.4)); const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), out = {}
const snap = (name, o, yaw, pitch, crop) => { sc.add(o); o.rotation.y = yaw; o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o, true), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); if (crop) { const h = s.y * crop; c.y = b.max.y - h / 2; s.y = h; s.x = Math.min(s.x, h * 1.15); s.z = 0 }
  const d = Math.max(s.y, Math.hypot(s.x, s.z) * .82) / 2 / Math.tan(cam.fov * Math.PI / 360) * 1.1 + s.z / 2; cam.position.set(c.x, c.y + d * Math.sin(pitch), c.z + d * Math.cos(pitch)); cam.lookAt(c); r.render(sc, cam); out[name] = r.domElement.toDataURL('image/webp', .82); sc.remove(o) }
const m = (k, c) => new THREE.Mesh(part(k, c), mat)
C.HEROES.forEach((h, i) => { const a = new Actor(i, '#f2c230', '', mat); a.g.remove(a.ring, a.tag); snap('hero-' + i, a.g, .45, .12, .74) })
C.TOWERS.forEach((t, i) => { snap('tower-' + i, m('t' + i, '#f2c230'), .6, .35) })
C.TRAPS.forEach((t, i) => snap('trap-' + i, m('tr' + i), .6, .6))
window.OUT = out
</script>`
const vite = await createServer({ configFile: 'web/vite.config.ts', root: 'web', logLevel: 'error', server: { port, hmr: false, ws: false, proxy: {}, fs: { strict: false } }, plugins: [{ name: 'shot', configureServer: (s) => { s.middlewares.use('/shot', async (q, a) => { a.setHeader('content-type', 'text/html'); a.end(await s.transformIndexHtml('/shot.html', page)) }) } }] })
await vite.listen()
const b = await puppeteer.launch({ executablePath: chrome, headless: true, args: ['--enable-unsafe-swiftshader'] }), p = await b.newPage()
p.on('pageerror', (e) => console.log('lỗi', e.message)); await p.goto(`http://localhost:${port}/shot`); await p.waitForFunction('window.OUT', { timeout: 60000 })
mkdirSync('games/tower/icons', { recursive: true })
for (const [k, v] of Object.entries(await p.evaluate('window.OUT'))) writeFileSync(`games/tower/icons/${k}.webp`, Buffer.from(v.split(',')[1], 'base64'))
await b.close(); await vite.close(); process.exit()
