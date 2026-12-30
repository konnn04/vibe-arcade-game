// node tools/covers/build.mjs: chụp lại ảnh bìa của uno, tienlen, xidach, draw, goose (các game không có cảnh 3D riêng)
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import puppeteer from 'puppeteer-core'
import { createServer } from 'vite'
const root = join(import.meta.dirname, '../..'), v = await createServer({ root: import.meta.dirname, configFile: false, server: { port: 18992, fs: { strict: false } }, logLevel: 'error' }); await v.listen()
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--enable-gpu'] }), p = await b.newPage(); p.on('pageerror', (e) => console.log(String(e)))
await p.setViewport({ width: 960, height: 600 })
for (const id of process.argv[2]?.split(',') ?? ['uno', 'tienlen', 'xidach', 'draw', 'goose']) {
  await p.goto('http://localhost:18992/?g=' + id); await p.waitForFunction('window.done', { timeout: 20000 }); const f = join(root, 'artifacts/tmp', `bia-${id}.jpg`)
  await p.screenshot({ path: f, type: 'jpeg', quality: 92 }); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', f, '-vf', 'scale=640:400:flags=lanczos', '-c:v', 'libwebp', '-quality', '82', join(root, 'games', id, 'cover.webp')]); console.log(id)
}
await b.close(); await v.close()
