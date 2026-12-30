import { SoundPack, type PackMap } from '@arcade/sdk/audio'
import { clamp } from '@arcade/sdk'
import map from './assets/field.json'
import url from './assets/field.mp3?url'
import { ground, INTRO, land } from './island'
import { ABOARD, CROUCH, DIVE, DOWN, GLIDE, LIVE, OUT, SLIDE, type Match } from './sim'

/** Tiếng của cả trận nghe từ chỗ người đang xem: gió, dù, bước chân, đáp đất, xe, trực thăng, nhà sập. */
export function ears() {
  const pack = new SoundPack(url, map as unknown as PackMap), was = new Map<number, { f: number; m: number; x: number; y: number; z: number; go: number; vy: number }>()
  const drove: number[] = []; let last = -1, rams = 0, gale = 0
  return {
    pack,
    hear(s: Match, i: number, dt: number, heli: number) {
      const t = s.time, p = s.actors[i]; if (dt <= 0 || !p) return
      const w = Math.max(dt, .001), fresh = t < last || t - last > .6, near = (q: { x: number; y: number; z: number }, far: number) => { const d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z); return d > far ? 0 : (1 - d / far) ** 1.6 }
      let fall = 0, steps = 0
      s.actors.forEach((q, j) => {
        if (q.f === OUT || q.f === ABOARD) { was.delete(j); return }
        const o = was.get(j)
        if (!o || fresh) { was.set(j, { f: q.f, m: q.m, x: q.x, y: q.y, z: q.z, go: 0, vy: 0 }); return }
        const gone = Math.hypot(q.x - o.x, q.z - o.z), vy = (q.y - o.y) / w, vol = j === i ? 1 : near(q, 34)
        if (j === i && (q.f === DIVE || q.f === GLIDE)) fall = q.f === DIVE ? clamp(.45 + Math.hypot(vy, gone / w) / 45, 0, 1) : .3
        if (vol > .03) {
          if (q.f === GLIDE && o.f === DIVE) pack.play('open', vol)
          if (q.f === LIVE && o.f < LIVE) pack.play('land', vol * 1.2)
          else if (q.f === LIVE && q.v === -1) {
            if (o.vy < -5 && vy > -1.5) pack.play('land', vol * clamp(-o.vy / 11, .35, 1.1))
            if (q.m & SLIDE && !(o.m & SLIDE)) pack.play('slide', vol)
            // Bước dài theo tốc độ: đi thì thưa và khẽ, chạy thì dồn và rõ
            if (gone < 1.5) o.go += gone
            const v = gone / w, long = v > 5.6 ? 2.1 : v > 3 ? 1.65 : 1.2
            if (o.go > long && !(q.m & SLIDE) && steps < 3) { o.go = 0; steps++; if (land(q.x, q.z) > -.3 || q.y > ground(q.x, q.z) + 1) pack.play('step', vol * (q.m & CROUCH ? .28 : v > 5.6 ? 1 : .62), v > 5.6 ? 1.06 : .94) }
          }
          if (q.f === DOWN && o.f === LIVE) pack.play('thud', vol)
        }
        o.f = q.f; o.m = q.m; o.x = q.x; o.y = q.y; o.z = q.z; o.vy = Math.abs(vy) < 40 ? vy : 0
      })
      // Xe gần nhất đang nổ máy
      let moto = 0, rev = 0
      s.cars.forEach((c, k) => {
        const v = c.driver < 0 ? 0 : near(c, 60), pow = Math.abs(c.s) / (k % 2 ? 19 : 15)
        if (v && k % 2 && v * (.5 + pow * .5) > moto) { moto = v * (.5 + pow * .5); rev = pow }
        if (v > .15 && drove[k] !== undefined) { const jolt = Math.abs(c.s - drove[k]); if (Math.abs(drove[k]) > 7 && c.s * drove[k] < 0) pack.play('bump', v * .8); else if (Math.abs(c.w) > .85 && Math.abs(c.s) > 11 && Math.random() < dt * 1.6 || jolt / w > 17 && Math.abs(c.s) > 5 && Math.random() < dt * 5) pack.play('skid', v * .7) }
        drove[k] = c.s
      })
      for (const q of s.rams) if (q.t > rams) { rams = q.t; if (!fresh) { const v = near(q, 60); pack.play('bump', v); pack.play('thud', v) } }
      const inside = p.f === ABOARD, ground0 = p.f >= LIVE && p.y < 60
      pack.loop('plane', inside ? t < INTRO ? .75 : .4 : 0); 
      // Gió: đứng yên thì vi vu khẽ, rơi càng nhanh thì tiếng rít càng dày. Mạnh nhẹ đổi chậm như gió thật chứ không đều đều
      const blow = inside ? t > 6 && t < INTRO ? .7 : .12 : p.f < LIVE ? fall : p.v >= 0 ? clamp(Math.abs(s.cars[p.v]?.s ?? 0) / 30, 0, .6) : 0, sway = .84 + .1 * Math.sin(t * .83) + .06 * Math.sin(t * 2.17 + 1)
      gale += (blow - gale) * Math.min(1, dt * 3)
      pack.loop('wind', Math.min(1, gale * 1.3) * sway, .92 + gale * .16); pack.loop('rush', Math.max(0, gale - .18) * 1.25 * (1.9 - sway), .82 + gale * .42 + .03 * Math.sin(t * 1.3))
      pack.loop('flap', p.f === GLIDE ? .8 : 0); pack.loop('field', ground0 ? .22 : 0); pack.loop('moto', moto * .8, .85 + rev * 1.25); pack.loop('heli', heli)
      last = t
    },
    stop: () => pack.stop(),
  }
}
