import { useEffect, useMemo, useRef, useState } from 'react'
import { tr, type ControllerProps } from '@arcade/sdk'
import { buzz, useInput } from '@arcade/sdk/controls'
import type { Hud } from './controller'
import { drawMat, drawTile, led, ringFocus, shape, spot, TILE } from './mat'
import { setup } from './sim'
import { chart, LEVELS, stepOf } from './songs'
const { max, min, round, PI, sin } = Math, LEAD = [1.5, 1.25, 1, 0.8, 0.62], JC = ['#ffe27a', '#8be86a', '#8ad0ff', '#ff8a7a']
const saved = () => { try { return Number(localStorage.getItem('dance-lead') ?? 2) } catch { return 2 } }
/** Thảm nhảy cầm dọc: hai ngón cái bấm chín ô. Vòng khép lại vừa khít ô thì bấm, có cung tròn thì giữ. */
export default function MatPad({ send, hud: h, me, options, paused }: ControllerProps<Hud>) {
  const inp = useInput({ c: Array(9).fill(0) as number[], m: 0 }, send), cv = useRef<HTMLCanvasElement>(null), cfg = useMemo(() => setup(options), [options]), notes = useMemo(() => chart(cfg.song, cfg.lvl, cfg.mode === 'crew' ? h?.n ?? 1 : 0, true), [cfg, h?.n])
  const tap = useRef(new Map<number, number>()), sync = useRef({ off: NaN, at: 0 }), cur = useRef(h), box = useRef({ x: 0, y: 0, S: 1 }), pop = useRef(Array.from({ length: 9 }, () => ({ t: -9, j: -1 }))), flash = useRef({ j: -1, t: 0 }), old = useRef<number[]>([]), [lead, setLead] = useState(() => max(0, min(4, saved()))), L = useRef(lead); L.current = lead; cur.current = h
  const frozen = useRef(paused)
  frozen.current = paused
  if (h && h.h.join() !== old.current.join()) { const j = h.h.findIndex((v, i) => v > (old.current[i] ?? 0)); if (j >= 0 && old.current.length) { flash.current = { j, t: performance.now() }; const l = pop.current.reduce((a, q, i) => (q.t > pop.current[a].t ? i : a), 0); if (j < 3) pop.current[l].j = j } old.current = h.h }
  useEffect(() => { if (!h) return; const now = performance.now() / 1000, o = h.t - now, s = sync.current; if (Number.isNaN(s.off) || Math.abs(o - s.off) > 0.4 || o > s.off) s.off = o; else s.off += (o - s.off) * 0.06; s.at = now }, [h?.t])
  const speed = (d: number) => { const v = max(0, min(4, lead + d)); setLead(v); buzz(10); try { localStorage.setItem('dance-lead', String(v)) } catch { /* máy chặn lưu */ } }
  const put = () => { let m = 0; tap.current.forEach((l) => (m |= 1 << l)); inp.set({ c: [...inp.cur.c], m }, true) }
  useEffect(() => {
    const c = cv.current!, base = document.createElement('canvas'), hot = document.createElement('canvas'); let id = 0, last = 0, key = ''
    const draw = () => {
      id = requestAnimationFrame(draw); const g = c.getContext('2d')!, W = c.clientWidth, H = c.clientHeight, D = min(2, devicePixelRatio || 1); if (!W || !H) return; if (c.width !== round(W * D) || c.height !== round(H * D)) { c.width = round(W * D); c.height = round(H * D) }
      const S = min(W - 12, H * 0.72), X = (W - S) / 2, Y = H - S - max(10, min(H * 0.045, 40)); box.current = { x: X, y: Y, S }; const q = round(S * D)
      if (key !== String(q)) { key = String(q); for (const k of [base, hot]) k.width = k.height = q; drawMat(base.getContext('2d')!, q); const z = hot.getContext('2d')!; for (let i = 0; i < 9; i++) drawTile(z, i, q, 1) }
      const now = performance.now() / 1000, h = cur.current, live = !frozen.current && h?.phase === 'play' && now - sync.current.at < 1.2; if (live) last = now + sync.current.off; else if (frozen.current && h) last = h.t; const dense = cfg.lvl === LEVELS.expert, t = last, st = stepOf(cfg.song), b = t / st / 4, pulse = (1 - (b - Math.floor(b))) ** 2, ahead = LEAD[L.current] * (cfg.mod === 'fast' ? 0.75 : 1)
      g.setTransform(D, 0, 0, D, 0, 0); const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#24104a'); bg.addColorStop(1, '#5a1a6a'); g.fillStyle = bg; g.fillRect(0, 0, W, H)
      // Đèn chạy viền theo nhịp
      const nL = Math.floor(H / 30); for (let i = 0; i < nL; i++) { g.fillStyle = (i + Math.floor(b * 2)) % 3 ? 'rgba(255,255,255,.13)' : TILE[i % 9]; for (const x of [5, W - 5]) { g.beginPath(); g.arc(x, (i + 0.5) * (H / nL), 2.6, 0, 7); g.fill() } }
      // Hộp máy phía trên: bảng số đèn đỏ
      const cw = min(W - 24, S * 0.94), ch = max(90, min(Y - 66, 150)), cx = (W - cw) / 2, cy = Y - ch - 8 - 0
      g.fillStyle = '#0f8f86'; g.beginPath(); g.roundRect(cx, cy + 6, cw, ch, 22); g.fill(); g.fillStyle = '#2fd6c4'; g.beginPath(); g.roundRect(cx, cy, cw, ch, 22); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.roundRect(cx + 14, cy + 6, cw - 28, 5, 3); g.fill(); g.fillStyle = '#ff4f9e'; g.beginPath(); g.roundRect(cx + 12, cy + 16, cw - 24, ch - 30, 14); g.fill(); g.fillStyle = '#1a0a12'; const lw = cw * 0.52, lh = ch - 50; g.beginPath(); g.roundRect(cx + 22, cy + 26, lw, lh, 9); g.fill()
      const sc = String(h?.sc ?? 0).padStart(5, ' ').slice(-6), dh = min(lh - 18, (lw - 22) / sc.length / 0.75); led(g, sc, cx + 34, cy + 26 + (lh - dh) / 2, dh)
      const rx = cx + 22 + lw + 12, rw = cw - lw - 56; g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = `700 ${round(lh * 0.36)}px 'Baloo 2', sans-serif`; g.textBaseline = 'middle'; {
        const j = flash.current, active = j.j >= 0 && performance.now() - j.t < 520
        if (active) g.fillStyle = ['#492300', '#0a3826', '#16254d', '#540f28'][j.j]
        const z = active ? tr(['Tuyệt!', 'Giỏi', 'Được', 'Hụt'][j.j]) + (h && h.combo > 1 ? ' ×' + h.combo : '') : h && h.combo > 1 ? 'x' + h.combo : tr('Sẵn sàng'), w0 = g.measureText(z).width; if (w0 > rw) g.font = `700 ${Math.floor(lh * 0.36 * rw / w0)}px 'Baloo 2', sans-serif`; g.fillText(z, rx, cy + 26 + lh * 0.2) }; g.fillStyle = '#fff'; g.font = `700 ${round(max(12, lh * 0.22))}px 'Baloo 2', sans-serif`; g.fillText(h?.f ? tr('Cao hứng! x2') : h && h.e >= 0 ? tr('Năng lượng {0}', h.e) : tr('chuẩn {0}%', h?.acc ?? 0), rx, cy + 26 + lh * 0.55, rw)
      g.fillStyle = 'rgba(40,0,40,.4)'; g.beginPath(); g.roundRect(rx, cy + 26 + lh * 0.76, rw, lh * 0.2, 6); g.fill(); g.fillStyle = h?.f ? `hsl(${(now * 300) % 360} 95% 65%)` : '#ffd23f'; g.beginPath(); g.roundRect(rx, cy + 26 + lh * 0.76, max(6, rw * (h?.m ?? 0) / 100), lh * 0.2, 6); g.fill()
      // Bảng tên bài, đèn chạy quanh, chỉ hiện khi máy đủ cao
      if (cy > 150) { const mh = min(cy - 84, 92), my = cy - mh - 14, per = 2 * (cw + mh), nb = Math.floor(per / 22); g.fillStyle = '#ffb01e'; g.beginPath(); g.roundRect(cx, my, cw, mh, 18); g.fill(); g.fillStyle = '#3a1466'; g.beginPath(); g.roundRect(cx + 13, my + 13, cw - 26, mh - 26, 9); g.fill()
        for (let i = 0; i < nb; i++) { let d = (i / nb) * per, x = cx, y = my; if (d < cw) x += d; else if ((d -= cw) < mh) { x += cw; y += d } else if ((d -= mh) < cw) { x += cw - d; y += mh } else y += mh - (d - cw); const on = (i + Math.floor(b * 2)) % 2 === 0; x += x < cx + 7 ? 7 : x > cx + cw - 7 ? -7 : 0; y += y < my + 7 ? 7 : y > my + mh - 7 ? -7 : 0; g.fillStyle = on ? '#fffbe0' : '#b8600a'; g.beginPath(); g.arc(x, y, 3.4, 0, 7); g.fill() }
        g.textAlign = 'center'; g.fillStyle = cfg.song.color[1]; g.font = `700 ${round(mh * 0.34)}px 'Baloo 2', sans-serif`; const title = tr(cfg.song.name), size = min(mh * 0.34, mh * 0.34 * (cw - 44) / max(1, g.measureText(title).width))
        g.font = `700 ${round(max(12, size))}px 'Baloo 2', sans-serif`
        g.fillText(title, W / 2, my + mh / 2 + 1, cw - 44) }
      // Thảm
      g.save(); g.translate(X, Y); const bob = 1 + (live && t > 0 ? pulse * 0.006 : 0); g.translate(S / 2, S / 2); g.scale(bob, bob); g.translate(-S / 2, -S / 2); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 18; g.shadowOffsetY = 6; g.drawImage(base, 0, 0, S, S); g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0
      const lit = (i: number, a: number) => { const p = spot(i), r = p.r * 1.16; g.globalAlpha = a; g.drawImage(hot, (p.x - r) * q, (p.y - r) * q, r * 2 * q, r * 2 * q, (p.x - r) * S, (p.y - r) * S, r * 2 * S, r * 2 * S); g.globalAlpha = 1 }
      const held = new Set(tap.current.values()); held.forEach((i) => lit(i, 0.75))
      if (h && !Number.isNaN(sync.current.off)) {
        const soon: { l: number; u: number; my: boolean; d: number; a: number; s: number }[] = []; for (const n of notes) { if (n.t - t > ahead) break; if (n.t + n.d + 0.12 < t) continue; if (!n.d && n.t + 0.12 < t) continue; soon.push({ l: n.l, u: (n.t - t) / ahead, my: n.w < 0 || n.w === h.i, d: n.d, a: n.t, s: n.s }) }
        // Đường nối tới bước kế để mắt kịp dẫn tay
        const w = soon.filter((n) => n.u > -0.1 && n.my); if (w[1] && w[0].l !== w[1].l) { const p = spot(w[0].l), z = spot(w[1].l); g.setLineDash([S * 0.018, S * 0.022]); g.lineDashOffset = -now * 60; g.lineWidth = S * 0.012; g.strokeStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.moveTo(p.x * S, p.y * S); g.lineTo(z.x * S, z.y * S); g.stroke(); g.setLineDash([]) }
        // Bước vuốt: mũi tên lớn từ ô đang giữ sang ô kế
        for (const n of soon) if (n.s >= 0 && n.my && n.u > -0.1) { const p = spot(n.s), z = spot(n.l), A = Math.atan2(z.y - p.y, z.x - p.x), x0 = p.x * S, y0 = p.y * S, D2 = Math.hypot(z.x - p.x, z.y - p.y) * S; g.save(); g.globalAlpha = min(1, (1 - n.u) * 4) * (dense ? ringFocus(n.u) : 1); g.translate(x0, y0); g.rotate(A); g.lineCap = g.lineJoin = 'round'; for (const [lw, cl] of [[S * 0.05, '#2a1636'], [S * 0.03, '#7dff9a']] as const) { g.lineWidth = lw; g.strokeStyle = cl; g.beginPath(); g.moveTo(S * 0.05, 0); g.lineTo(D2 * 0.72, 0); g.moveTo(D2 * 0.58, -S * 0.045); g.lineTo(D2 * 0.72, 0); g.lineTo(D2 * 0.58, S * 0.045); g.stroke() } const q = 1 - max(0, min(1, n.u)); g.fillStyle = '#fff'; g.beginPath(); g.arc(D2 * 0.72 * q, 0, S * 0.022, 0, 7); g.fill(); g.restore() }
        for (let k = soon.length - 1; k >= 0; k--) { const n = soon[k], p = spot(n.l), u = max(0, n.u), a = (n.my ? 1 : 0.22) * (dense ? ringFocus(u) : 1) * (cfg.mod === 'hide' ? max(0, min(1, (n.u - 0.22) / 0.2)) : 1); if (n.u > -0.15) lit(n.l, a * (0.25 + 0.7 * (1 - u) ** 1.5)); if (a <= 0.02) continue
          g.globalAlpha = a * min(1, (1 - u) * 5); if (n.u > -0.1) { const r = p.r * S * (1.02 + u * (dense ? 0.8 : 1.25)); shape(g, p.x * S, p.y * S, r, p.q); g.lineWidth = S * 0.026; g.strokeStyle = 'rgba(40,0,50,.55)'; g.stroke(); g.lineWidth = S * 0.016; g.strokeStyle = u < 0.1 ? '#fff' : '#fff36a'; g.stroke() }
          if (n.d) { const f = max(0, min(1, 1 - (t - n.a) / n.d)); g.beginPath(); g.arc(p.x * S, p.y * S, p.r * S * 0.8, -PI / 2, -PI / 2 + PI * 2 * f); g.lineWidth = S * 0.03; g.strokeStyle = t > n.a && !held.has(n.l) ? '#ff9a9a' : '#7dff9a'; g.stroke() } g.globalAlpha = 1 }
      }
      pop.current.forEach((o, i) => { const u = (now - o.t) / 0.4; if (u >= 1) return; const p = spot(i), k = o.j < 0 ? '#ffffff' : JC[o.j]; g.globalAlpha = (1 - u) * (o.j < 0 ? 0.35 : 1); g.lineWidth = S * 0.03 * (1 - u); g.strokeStyle = k; shape(g, p.x * S, p.y * S, p.r * S * (1.05 + u * 0.5), p.q); g.stroke(); if (o.j >= 0) for (let z = 0; z < 8; z++) { const a = z * PI / 4 + i, d = p.r * S * (0.9 + u * 0.9); g.fillStyle = z % 2 ? k : TILE[(i + z) % 9]; g.beginPath(); g.arc(p.x * S + Math.cos(a) * d, p.y * S + sin(a) * d, S * 0.017 * (1 - u), 0, 7); g.fill() } g.globalAlpha = 1 }); g.restore()

    }
    draw(); return () => cancelAnimationFrame(id)
  }, [notes, cfg, me.color])
  const hit = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(), b = box.current, x = (e.clientX - r.left - b.x) / b.S, y = (e.clientY - r.top - b.y) / b.S; return x < -0.04 || y < -0.06 || x > 1.04 || y > 1.1 ? -1 : max(0, min(2, Math.floor(x * 3))) + 3 * max(0, min(2, Math.floor(y * 3))) }, end = (e: React.PointerEvent) => { if (tap.current.delete(e.pointerId)) put() }
  return (
    <div className="pad da-pad da-mat" style={{ ['--c' as any]: me.color }}>
      <canvas ref={cv} role="application" aria-label={tr('Thảm chín ô, bấm bằng hai ngón cái')} onPointerDown={(e) => { const l = hit(e); if (l < 0) return; try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* con trỏ đã mất */ } tap.current.set(e.pointerId, l); inp.cur.c = inp.cur.c.map((v, i) => (i === l ? v + 1 : v)); pop.current[l] = { t: performance.now() / 1000, j: -1 }; buzz(12); put() }} onPointerMove={(e) => { const was = tap.current.get(e.pointerId); if (was === undefined) return; const r = e.currentTarget.getBoundingClientRect(), b = box.current, l = hit(e); if (l < 0 || l === was) return; const p = spot(l), dx = (e.clientX - r.left - b.x) / b.S - p.x, dy = (e.clientY - r.top - b.y) / b.S - p.y; if (Math.hypot(dx, dy) > p.r * 1.1) return; tap.current.set(e.pointerId, l); inp.cur.c = inp.cur.c.map((v, i) => (i === l ? v + 1 : v)); pop.current[l] = { t: performance.now() / 1000, j: -1 }; buzz(8); put() }} onPointerUp={end} onPointerCancel={end} />
      <div className="da-spd"><button aria-label={tr('Vòng khép chậm hơn')} disabled={!lead} onClick={() => speed(-1)}>−</button><span>{tr('Tốc độ')} <b>{lead + 1}</b></span><button aria-label={tr('Vòng khép nhanh hơn')} disabled={lead > 3} onClick={() => speed(1)}>+</button></div>
      {h && h.t < 0 && <p className="da-tip">{tr('Vòng vừa khép khít ô thì bấm. Có cung xanh thì giữ, có mũi tên thì miết sang.')}</p>}
      {h && (h.out > 0 || h.phase !== 'play') && <div className="da-out"><b>{h.phase !== 'play' ? (h.pass < 0 ? tr('Chưa đạt!') : tr('Hết bài!')) : tr('Bạn rời sàn rồi')}</b><span>{h.phase !== 'play' ? tr('chuẩn {0}%', h.acc) : tr('Cổ vũ bạn bè nhé')}</span></div>}
    </div>
  )
}
