// Dựng một phòng thật: server Go + Chrome làm TV + nhiều Chrome giả lập điện thoại.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import puppeteer from 'puppeteer-core'

const root = join(import.meta.dirname, '..')
export const shots = join(root, 'artifacts/tmp')
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
export const chrome = process.env.CHROME ?? ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync)

export async function lab({ phones = 2, port = 18080, bin = process.env.LAB_BIN, soft = !!process.env.CI, wide = [1280, 720], lang = 'vi', init, flags = [] } = {}) {
  mkdirSync(shots, { recursive: true })
  const data = mkdtempSync(join(tmpdir(), 'arcade-'))
  const args = ['--port', port, '--https-port', port + 400, '--data', data, '--no-open', '--no-update-check'].map(String)
  const exe = bin ?? join(root, 'release', process.platform === 'win32' ? 'arcade-lab.exe' : 'arcade-lab')
  let host
  const startHost = async () => {
    host = spawn(exe, args, { stdio: 'ignore' })
    for (let i = 0; i < 50; i++) { try { await fetch(`http://localhost:${port}/api/info`); return } catch { await sleep(100) } }
    throw new Error('server không lên')
  }
  await startHost()
  const browser = await puppeteer.launch({
    executablePath: chrome, headless: true, acceptInsecureCerts: true, protocolTimeout: 60000,
    args: [...flags, '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--no-sandbox', ...(soft ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--enable-gpu', '--use-angle=default'])],
  })
  const errors = []
  const watch = (p, n) => { p.on('pageerror', (e) => errors.push(`${n}: ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_CONNECTION|WebSocket|Failed to load resource/.test(m.text())) errors.push(`${n}: ${m.text()}`) }) }
  const base = `http://localhost:${port}`
  const ctxOf = async (n, w, h, mobile) => {
    const c = await browser.createBrowserContext()
    const p = await c.newPage()
    watch(p, n)
    await p.evaluateOnNewDocument((l) => { try { localStorage.lang ??= l } catch { /* about:blank */ } }, lang)
    if (init) await p.evaluateOnNewDocument(init)
    await p.setViewport({ width: w, height: h, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 })
    return p
  }
  const click = (p, text) => p.waitForFunction((t) => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes(t) && !x.disabled); if (b) b.click(); return !!b }, { timeout: 15000 }, text)
  const tv = await ctxOf('tv', ...wide, false)
  await tv.goto(base + '/?dev=1')
  await click(tv, lang === 'vi' ? 'Màn hình' : 'Screen')
  await click(tv, lang === 'vi' ? 'Mở phòng mới' : 'Open a new room')
  await tv.waitForSelector('.code')
  const code = await tv.$eval('.code', (e) => e.textContent)
  const addPhone = async (i) => {
    const p = await ctxOf('phone' + i, ...(soft && i > 1 ? [480, 222] : [844, 390]), true)
    await p.goto(`${base}/?room=${code}&dev=1`)
    await p.waitForSelector('#nm')
    await p.type('#nm', [lang === 'vi' ? 'Tí' : 'Sam', 'Na', 'Bin', 'Su', 'Tôm', 'Gấu', 'Mây', 'Rô'][i])
    await click(p, lang === 'vi' ? 'Vào chơi' : 'Play')
    await p.waitForSelector('.ph', { timeout: 15000 })
    return p
  }
  const pads = []
  for (let i = 0; i < phones; i++) pads.push(await addPhone(i))
  const st = () => tv.evaluate(() => { const h = window.__host; return { phase: h.st.phase, note: h.st.note, state: h.game?.snapshot(), result: h.st.result } })
  const nav = (a, v) => tv.evaluate((x, y) => window.__host.nav(x, y), a, v)
  const shot = (p, n) => p.screenshot({ path: join(shots, n + '.jpg'), type: 'jpeg', quality: 82 })
  const until = async (phase, ms = 25000) => { const t = Date.now(); while ((await st()).phase !== phase) { if (Date.now() - t > ms) throw new Error(`đợi ${phase} quá lâu, đang ${(await st()).phase}; ${errors.join(' | ')}`); await sleep(150) } }
  const play = async (game, opts = {}, bots = 0) => { if ((await st()).phase !== 'lobby') await nav('lobby'); await nav('game', game); await until('menu'); for (const [id, value] of Object.entries(opts)) await nav('option', { id, value }); await nav('bots', bots); await nav('start', 'now'); await until('playing') }
  /** Giữ/nhả một nút trên tay cầm bằng sự kiện con trỏ thật của trang. */
  const press = (p, label, down) => p.evaluate((l, d) => { const e = document.querySelector(`[aria-label="${l}"]`); if (!e) throw new Error('không thấy nút ' + l); const r = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent(d ? 'pointerdown' : 'pointerup', { pointerId: 7, bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 })) }, label, down)
  const stick = (p, label, x, y) => p.evaluate((l, dx, dy) => { const e = document.querySelector(`[aria-label="${l}"]`); if (!e) throw new Error('không thấy cần ' + l); const r = e.getBoundingClientRect(); const cx = r.x + r.width / 2, cy = r.y + r.height / 2; const o = (t, X, Y) => e.dispatchEvent(new PointerEvent(t, { pointerId: 9, bubbles: true, clientX: X, clientY: Y })); if (dx === null) o('pointerup', cx, cy); else { o('pointerdown', cx, cy); o('pointermove', cx + dx * 60, cy + dy * 60) } }, label, x, y)
  const fps = (p, ms = 2000) => p.evaluate((t) => new Promise((r) => { let n = 0; const s = performance.now(); const f = () => { n++; if (performance.now() - s < t) requestAnimationFrame(f); else r(Math.round((n * 1000) / (performance.now() - s))) }; requestAnimationFrame(f) }), ms)
  const close = async () => { await browser.close().catch(() => {}); host.kill(); await sleep(200); rmSync(data, { recursive: true, force: true }) }
  return { tv, pads, code, base, port, browser, errors, click, st, nav, shot, until, play, press, stick, fps, addPhone, ctxOf, close, killHost: () => host.kill(), startHost }
}
export async function run(o, fn) {
  const l = await lab(o)
  try { await fn(l) } catch (e) { console.error('LỖI', e.message); await l.shot(l.tv, 'loi-tv').catch(() => {}); process.exitCode = 1 } finally { if (l.errors.length) { console.log('LỖI TRANG:', [...new Set(l.errors)].slice(0, 8).join('\n')); process.exitCode = 1 } await l.close() }
}
