// Quay cảnh chơi thật rồi dựng docs/media/gioi-thieu.mp4 và ảnh động cho README.
//   node scripts/build.mjs lab && node scripts/trailer.mjs [quay|dung] [game,game]
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { run, sleep } from './lab.mjs'

const root = join(import.meta.dirname, '..'), work = join(root, 'artifacts/tmp/trailer'), media = join(root, 'docs/media')
/** id, tên hiện trên phim, tuỳ chọn, giây chơi trước khi quay, giây lên hình, có cảnh điện thoại không */
export const CLIPS = JSON.parse(readFileSync(join(root, 'scripts/trailer.json'), 'utf8'))
const [what = 'all', only] = process.argv.slice(2), ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: ['ignore', 'inherit', 'inherit'] })
const W = 1280, H = 720, FPS = 30

/** Thu hình một trang thành mp4 đều nhịp, đúng thời gian thật. */
async function film(page, name, ms) {
  const dir = join(work, name); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true })
  const c = await page.createCDPSession(), fr = []
  c.on('Page.screencastFrame', (f) => { const n = `${String(fr.length).padStart(4, '0')}.jpg`; writeFileSync(join(dir, n), Buffer.from(f.data, 'base64')); fr.push([n, f.metadata.timestamp]); c.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}) })
  await c.send('Page.startScreencast', { format: 'jpeg', quality: 90, everyNthFrame: 1 }); await sleep(ms); await c.send('Page.stopScreencast'); await c.detach()
  writeFileSync(join(dir, 'l.txt'), fr.map(([n, t], i) => `file '${n}'\nduration ${((fr[i + 1]?.[1] ?? t + 0.033) - t).toFixed(4)}`).join('\n') + `\nfile '${fr.at(-1)[0]}'\n`)
  ff('-f', 'concat', '-i', join(dir, 'l.txt'), '-vf', `fps=${FPS}`, '-c:v', 'libx264', '-crf', '14', '-preset', 'fast', '-pix_fmt', 'yuv420p', join(work, `${name}.mp4`)); rmSync(dir, { recursive: true })
  return Math.round(fr.length / (ms / 1000))
}
if (what !== 'dung') {
  mkdirSync(work, { recursive: true }); const list = CLIPS.filter((c) => !only || only.split(',').includes(c.id)), lanes = 2
  await Promise.all(Array.from({ length: lanes }, (_, k) => run({ phones: 1, port: 18710 + k, wide: [W, H] }, async (l) => {
    for (const c of list.filter((_, i) => i % lanes === k)) try {
      await l.pads[0].setViewport({ ...(c.phone === 'P' ? { width: 390, height: 684 } : { width: 844, height: 390 }), isMobile: true, hasTouch: true })
      await l.play(c.id, c.o ?? {}, c.bots ?? 3)
      await l.tv.evaluate((warm) => { const h = window.__host, g = h.game; g.setOnline?.(h.st.players[0].id, false); for (let i = 0; i < 60 * warm; i++) g.step(1 / 60) }, c.warm ?? 8)
      if (c.tap) await l.click(l.pads[0], c.tap)
      await sleep(1500); const ms = (c.s + 0.6) * 1000
      const n = await Promise.all([film(l.tv, c.id, ms), c.phone ? film(l.pads[0], c.id + '-p', ms) : 0]); console.log(c.id, 'khung/giây', ...n)
    } catch (e) { console.log(c.id, 'hỏng:', e.message.slice(0, 160)) }
  })))
}
if (what !== 'quay') {
  mkdirSync(media, { recursive: true })
  // Chữ và bìa vẽ bằng chính trang của game để đúng phông
  await run({ phones: 0, port: 18712, wide: [W, H] }, async (l) => {
    const p = l.tv, card = async (name, html) => { await p.evaluate((h) => { let e = document.getElementById('tr'); if (!e) { e = document.createElement('div'); e.id = 'tr'; document.body.replaceChildren(e); document.documentElement.style.background = document.body.style.background = 'transparent' } e.style.cssText = "position:fixed;inset:0;font-family:'Baloo 2';color:#fff6e0"; e.innerHTML = h }, html); await sleep(120); await p.screenshot({ path: join(work, name), omitBackground: true }) }
    for (const c of CLIPS) await card(`${c.id}.png`, `<div style="position:absolute;left:34px;bottom:${c.y ?? 34}px;background:#1b1530e8;border-left:9px solid #ffb21a;border-radius:14px;padding:9px 24px 7px 20px;line-height:1.12"><b style="font-size:38px;display:block">${c.t}</b><span style="font-size:21px;opacity:.86">${c.d}</span></div>${c.phone ? `<div style="position:absolute;right:26px;bottom:26px;width:${c.phone === 'P' ? 196 : 400}px;height:${c.phone === 'P' ? 330 : 185}px;border:9px solid #14101f;border-radius:26px;box-shadow:0 10px 34px #0009"></div>` : ''}`)
    const N = readdirSync(join(root, 'games')).filter(id => existsSync(join(root, 'games', id, 'manifest.ts'))).length
    const bg = 'position:absolute;inset:0;display:grid;place-content:center;text-align:center;background:radial-gradient(circle at 50% 38%,#4a2f86,#1b1530 70%)'
    await card('mo.png', `<div style="${bg}"><b style="font-size:98px;line-height:1">Riikon Arcade Games</b><span style="font-size:42px;color:#ffc94d">One shared screen. Your phones are the controllers.</span></div>`)
    await card('ket.png', `<div style="${bg}"><b style="font-size:88px;line-height:1.1">${N} games for 1–8 players</b><span style="font-size:36px;color:#ffc94d">One Wi-Fi network. No internet required.</span><span style="font-size:28px;opacity:.8;margin-top:22px">Windows, Linux, Android</span></div>`)
  })
  const clips = CLIPS.filter((c) => existsSync(join(work, `${c.id}.mp4`))), parts = [{ id: 'mo', s: 1.9 }, ...clips, { id: 'ket', s: 2.5 }], X = 0.25, inp = [], f = []
  let k = 0; const len = (c) => c.s + X
  parts.forEach((c, i) => {
    if (!c.t) { inp.push('-loop', '1', '-t', String(len(c)), '-i', join(work, `${c.id}.png`)); f.push(`[${k++}]scale=${W}:${H},fps=${FPS},format=yuv420p,settb=1/${FPS}[v${i}]`); return }
    inp.push('-ss', '0.2', '-t', String(len(c)), '-i', join(work, `${c.id}.mp4`), '-loop', '1', '-t', String(len(c)), '-i', join(work, `${c.id}.png`)); const a = k, b = k + 1; k += 2
    if (c.phone) { const w = c.phone === 'P' ? 178 : 382, h = c.phone === 'P' ? 312 : 167; inp.push('-ss', '0.2', '-t', String(len(c)), '-i', join(work, `${c.id}-p.mp4`)); f.push(`[${k++}]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},fps=${FPS}[p${i}];[${a}]scale=${W}:${H},fps=${FPS}[t${i}];[t${i}][p${i}]overlay=${W - 26 - 9 - w}:${H - 26 - 9 - h}:eof_action=repeat[q${i}]`) } else f.push(`[${a}]scale=${W}:${H},fps=${FPS}[q${i}]`)
    f.push(`[q${i}][${b}]overlay=eof_action=repeat,tpad=stop_mode=clone:stop_duration=1,trim=0:${len(c)},setpts=PTS-STARTPTS,format=yuv420p,settb=1/${FPS}[v${i}]`)
  })
  let at = 0, last = 'v0'; for (let i = 1; i < parts.length; i++) { at += parts[i - 1].s; f.push(`[${last}][v${i}]xfade=transition=${i % 2 ? 'smoothleft' : 'fade'}:duration=${X}:offset=${at.toFixed(2)}[x${i}]`); last = `x${i}` }
  const T = at + parts.at(-1).s, out = join(media, 'gioi-thieu.mp4')
  ff(...inp, '-i', join(root, 'packages/sdk/src/sound', process.env.MUSIC ?? 'm_action.mp3'), '-filter_complex', f.join(';') + `;[${k}]atrim=0:${T},loudnorm=I=-16:TP=-2,afade=t=in:d=0.3,afade=t=out:st=${T - 1.6}:d=1.6[a]`, '-map', `[${last}]`, '-map', '[a]', '-t', String(T), '-c:v', 'libx264', '-crf', '24', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', out)
  // GitHub không phát mp4 nằm trong kho ngay trong README, nên trang đầu dùng ảnh động
  ff('-i', out, '-vf', 'fps=12,scale=640:-1:flags=lanczos', '-c:v', 'libwebp_anim', '-quality', '52', '-compression_level', '5', '-loop', '0', '-an', join(media, 'gioi-thieu.webp'))
  console.log('dài', T.toFixed(1), 'giây')
}
process.exit()
