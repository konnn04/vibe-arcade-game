// Đo tràn: phần tử ra ngoài màn hình, chữ bị cắt, nút đè nhau, vùng phải cuộn
import { run, sleep } from './lab.mjs'
const sizes = { P: [[320, 568], [360, 640], [390, 664]], L: [[568, 320], [667, 331], [780, 312]] }
const audit = (p) => p.evaluate(() => {
  const W = innerWidth, H = innerHeight, out = [], nm = (e) => (e.className?.baseVal ?? e.className ?? '').toString().split(' ').slice(0, 2).join('.') + ':' + (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 22)
  const vis = (e) => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > .05 && r.width > 1 && r.height > 1 }
  const root = document.querySelector('.veil') || document.querySelector('.padroot') || document.body
  for (const e of [root, ...root.querySelectorAll('*')]) {
    if (e.closest('svg') && e.tagName !== 'svg') continue; if (!vis(e)) continue
    const s = getComputedStyle(e), r = e.getBoundingClientRect()
    if (/(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 2) out.push(`CUỘN ${e.scrollHeight - e.clientHeight}px ${nm(e).slice(0, 14)}`)
    if (e.matches('.ph-pet')) continue // ảnh chân dung cố ý cắt tròn
    if (e.scrollWidth > e.clientWidth + 2 && s.display !== 'inline' && e.clientWidth) out.push(`RỘNG ${e.scrollWidth - e.clientWidth}px ${nm(e)}`)
    if (r.left < -2 || r.right > W + 2) out.push(`NGOÀI ${nm(e)}`)
    if (e.tagName === 'BUTTON' && e.scrollHeight > e.clientHeight + 3) out.push(`CHỮ CẮT ${nm(e)}`)
  }
  const b = [...root.querySelectorAll('button,.pad-btn,.pad-aim,.pad-stick:not(.pad-zone,.zc-look),h2,.sub,header > *')].filter(vis).filter((e) => { const c = e.closest('.ph-body,.hand'); if (!c) return true; const q = c.getBoundingClientRect(), r = e.getBoundingClientRect(); return r.bottom <= q.bottom + 2 && r.top >= q.top - 2 })
  for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) { if (b[i].contains(b[j]) || b[j].contains(b[i])) continue; const x = b[i].getBoundingClientRect(), y = b[j].getBoundingClientRect(), w = Math.min(x.right, y.right) - Math.max(x.left, y.left), h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top); if (w > 5 && h > 5) out.push(`ĐÈ ${w | 0}x${h | 0} ${nm(b[i])} / ${nm(b[j])}`) }
  return [...new Set(out)].slice(0, 9)
})
const only = process.argv.slice(2), G = { fruit: 'L', angler: 'L', camo: 'L', duck: 'P', golf: 'P', tower: 'L', movers: 'L', party: 'L', goose: 'L', draw: 'P', wolf: 'P', bluff: 'P', poker: 'P', hide: 'L', dungeon: 'L', net: 'L', band: 'L', kart: 'L', zombie: 'L', duo: 'L', tank: 'L', pool: 'P', buckshot: 'P', uno: 'P', tienlen: 'P', xidach: 'P', fight: 'L', brawl: 'L', raid: 'L', dash: 'L', snake: 'L', ludo: 'P', tycoon: 'P', dance: 'P', stick: 'L', bomb: 'L', fish: 'L', caro: 'P', cook: 'L', ball: 'L', fps: 'L', moba: 'L', tuong: 'P' }
await run({ phones: 2, port: 18700 + (process.pid % 90), lang: process.env.EN ? 'en' : 'vi' }, async (l) => {
  const p = l.pads[0]
  const all = async (tag, o) => { for (const [w, h] of o) { await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true }); await sleep(260); const r = await audit(p); if (r.length) console.log(`${tag} ${w}x${h}\n   ` + r.join('\n   ')); await l.shot(p, `ov-${tag}-${w}`) } }
  if (!only.length || only[0] === 'none') await all('sanh', [...sizes.P, ...sizes.L])
  for (const g of only[0] === 'none' ? [] : only.length ? only : Object.keys(G)) {
    await l.nav('lobby'); await l.nav('game', g); await l.until('menu'); await sleep(300); await all(g + '-menu', [...sizes.P.slice(0, 2), ...sizes.L.slice(0, 2)])
    await l.play(g, {}, 2); await sleep(2500); await all(g, sizes[G[g] ?? 'L'])
  }
})
