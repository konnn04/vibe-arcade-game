// node tools/pets/build.mjs: chụp lại web/src/assets/pets.webp sau khi đổi mẫu con thú
import { createServer } from 'vite'
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
mkdirSync('web/src/assets', { recursive: true })
const v = await createServer({ root: import.meta.dirname, configFile: false, server: { port: 18991, fs: { strict: false } }, logLevel: 'error' }); await v.listen()
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--enable-gpu'] }), p = await b.newPage(); p.on('pageerror', (e) => console.log(String(e)))
await p.setViewport({ width: 1200, height: 190 * 12 }); await p.goto('http://localhost:18991/'); await p.waitForFunction('window.done', { timeout: 20000 }); await p.screenshot({ path: 'web/src/assets/pets.webp', type: 'webp', quality: 84, omitBackground: true }); await b.close(); await v.close(); process.exit(0)
