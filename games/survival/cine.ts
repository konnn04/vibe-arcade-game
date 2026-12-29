import * as T from 'three'
import { tr } from '@arcade/sdk'
import { sfx } from '@arcade/sdk/audio'
import { Builder, Hero, Particles } from '@arcade/kit3d'
import { material } from './craft'
import { INTRO, land, OUTRO } from './island'
import type { Match } from './sim'
import './cine.css'

/** Phim mở đầu trên máy bay và phim trực thăng rước đội thắng. */
const pi = Math.PI, ink = '#202941', steel = '#4b5a70', red = '#ff5536', gold = '#ffc344', white = '#fff7dd'
const ease = (a: number, b: number, t: number) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u) }
const mix = (a: number, b: number, u: number) => a + (b - a) * u
const paint = material(), object = (b: Builder) => new T.Mesh(b.build(), paint)

function fighter() {
  const b = new Builder().cyl(.75, .95, 9, steel, [0, 0, 0], [0, 0, -pi / 2], 12).cone(.75, 3.4, '#39465a', [6.2, 0, 0], [0, 0, -pi / 2], 12).ball(.62, '#8fd8ef', [2.6, .72, 0], [2.1, .8, .85])
  b.cyl(.6, .75, 1.2, ink, [-5, 0, 0], [0, 0, -pi / 2], 12).ball(.5, '#ffb45a', [-5.5, 0, 0], [.7, 1, 1])
  for (const s of [-1, 1]) b.box(3.4, .16, 5.2, steel, [-1, 0, 3 * s], [0, s * .42, 0]).box(1.9, .14, 2.4, steel, [-4.1, .1, 1.5 * s], [0, s * .42, 0]).box(1.9, 2.1, .14, red, [-4.1, 1.25, .6 * s], [s * .2, 0, .35]).cyl(.13, .13, 2.4, white, [-.6, -.34, 3.6 * s], [0, 0, -pi / 2], 8)
  return object(b)
}
/** Trực thăng: mũi hướng +x, cửa hông mở về phía +z, sàn khoang cao 1.05. */
function chopper() {
  const g = new T.Group(), b = new Builder(), body = '#2f8f86'
  b.box(6.4, .2, 3, ink, [0, .95, 0]).box(6.4, .24, 3.05, body, [0, 3.45, 0]).box(6.4, 2.5, .18, body, [0, 2.2, -1.45]).box(.24, 2.5, 3, body, [-3.2, 2.2, 0])
  b.box(1.1, 2.5, .18, body, [-2.7, 2.2, 1.45]).box(1.6, 2.5, .18, body, [2.5, 2.2, 1.45]).box(3.6, .16, .14, gold, [-.2, 1.02, 1.5]).box(3.6, .16, .14, gold, [-.2, 3.34, 1.5])
  b.ball(1.55, body, [3.4, 2.05, 0], [1.25, .84, 1]).ball(1.42, '#8fd8ef', [3.95, 2.35, 0], [1.05, .72, .96]).box(5, .7, 1.6, body, [-.2, 3.85, 0]).box(5.4, .5, 1.2, '#52b5a9', [-.4, .8, -.2])
  b.cyl(.34, .8, 7.2, body, [-6.6, 2.75, 0], [0, 0, pi / 2 + .06], 12).box(1.5, 2.4, .2, red, [-10, 3.75, 0], [0, 0, -.35]).box(1, .14, 3.2, body, [-9.2, 2.95, 0]).cyl(.2, .26, .8, ink, [0, 4.5, 0])
  for (const s of [-1, 1]) { b.cyl(.09, .09, 6, ink, [.2, .1, 1.35 * s], [0, 0, pi / 2], 8); for (const x of [-1.7, 1.9]) b.cyl(.07, .07, .85, ink, [x, .45, 1.25 * s], [s * -.18, 0, 0], 8) }
  for (let i = 0; i < 3; i++) b.box(.5, .5, .06, gold, [-2.7 + i * .001, 2.6 - i * .55, 1.56], [0, 0, pi / 4])
  const seat = new Builder().box(3.2, .4, .7, '#bf543d', [-.2, 1.25, -.9])
  const blades = (r: number, w: number) => { const q = new Builder(); for (let i = 0; i < 4; i++) q.box(r, .06, w, ink, [Math.cos(i * pi / 2) * r / 2, 0, Math.sin(i * pi / 2) * r / 2], [0, -i * pi / 2, 0]); return object(q) }
  const disc = (r: number) => new T.Mesh(new T.CircleGeometry(r, 40).rotateX(-pi / 2), new T.MeshBasicMaterial({ color: 0x18222e, transparent: true, opacity: .16, side: T.DoubleSide, depthWrite: false }))
  const top = new T.Group(), tail = new T.Group(); top.position.set(0, 4.9, 0); top.add(blades(6.6, .42), disc(6.7)); tail.position.set(-10.2, 3.9, .3); tail.rotation.x = pi / 2; tail.add(blades(1.3, .2), disc(1.35))
  g.add(object(b), object(seat), top, tail)
  return { g, spin: (t: number) => { top.rotation.y = t * 27; tail.rotation.z = t * 33 } }
}
const puff = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; for (let i = 0; i < 9; i++) { const x = 64 + Math.cos(i * 2.4) * 26, y = 66 + Math.sin(i * 2.4) * 13, a = g.createRadialGradient(x, y, 2, x, y, 36); a.addColorStop(0, 'rgba(255,255,255,.5)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 128, 128) } return new T.CanvasTexture(c) }

interface Look { slot: number; color: string; name: string }
export function cinema(sc: T.Scene, root: HTMLElement, cabin: T.Object3D, jet: T.Object3D, look: (i: number) => Look) {
  const box = document.createElement('div'); box.className = 'sr-cine'; box.hidden = true; box.innerHTML = '<u></u><p></p><div></div>'; root.append(box)
  const [veil, note, title] = [...box.children] as HTMLElement[]
  const cloud = puff(), air = new T.Group(), set = new T.Group(), jets = [fighter(), fighter()], bird = chopper(), dust = new Particles(260), lamp = new T.PointLight(0xff3020, 60, 16)
  const fogs = Array.from({ length: 16 }, () => new T.Sprite(new T.SpriteMaterial({ map: cloud, transparent: true, depthWrite: false, opacity: .8 })))
  // Cửa sau: tấm dốc bản lề ở mép sàn, tấm trên cuốn vào trần
  const ramp = new T.Group(), hatch = new T.Group(), shut = new Builder().box(5, .2, 6.6, '#3e485b', [-2.5, 0, 0]); for (let i = 0; i < 5; i++) shut.box(.16, .06, 6, gold, [-.6 - i, .12, 0])
  ramp.add(object(shut)); ramp.position.set(-10, 0, 0); hatch.add(object(new Builder().box(.18, 2.4, 6.6, '#2c394f', [0, -1.2, 0]).box(.2, .3, 6.6, red, [0, -2.2, 0]))); hatch.position.set(-10, 4.4, 0); cabin.add(ramp, hatch, lamp); lamp.position.set(-1, 3.6, 0)
  air.add(...jets, ...fogs); set.add(bird.g); sc.add(air, set, dust.points); air.visible = set.visible = false; dust.points.visible = false
  const lights: { l: T.Light; k: number }[] = []; let dimmed = 1, cast: Hero[] = [], castKey = '', last = -1, on = false
  const eye = new T.Vector3(), aim = new T.Vector3(), W = new T.Vector3()
  const dim = (k: number) => { if (!lights.length) sc.traverse((o) => { const l = o as T.Light; if (l.isLight && !(l as T.PointLight).isPointLight) lights.push({ l, k: l.intensity }) }); if (k !== dimmed) { dimmed = k; for (const q of lights) q.l.intensity = q.k * k } }
  const say = (el: HTMLElement, html: string) => { if (el.dataset.k !== html) { el.dataset.k = html; el.innerHTML = html } }
  const safe = (s: string) => s.replace(/[&<>]/g, (c) => '&#' + c.charCodeAt(0) + ';')
  /** Dàn diễn viên của cảnh: đúng con thú và màu của từng người. */
  const actors = (who: number[], home: T.Object3D) => {
    const key = who.join() + home.id; if (key === castKey) return; castKey = key
    for (const h of cast) h.root.removeFromParent()
    cast = who.map((i) => { const q = look(i), h = new Hero(q.slot, q.color, { shadow: false }); h.root.rotation.order = 'YXZ'; home.add(h.root); return h })
  }
  const start = () => { if (!on) { on = true; box.hidden = false; root.classList.add('sr-filming') } box.style.setProperty('--h', root.clientHeight / 100 + 'px') }
  const once = (t: number, at: number) => last < at && t >= at
  const names = (who: number[]) => who.map((i) => safe(look(i).name)).join('  ·  ')
  return {
    off() { if (!on) return; on = false; last = -1; box.hidden = true; root.classList.remove('sr-filming'); air.visible = set.visible = dust.points.visible = false; dim(1); actors([], air) },
    intro(s: Match, dt: number, cam: T.PerspectiveCamera, who: number[], at: { x: number; y: number; z: number }) {
      const t = s.time; start(); if (last > t) last = -1; air.visible = true; set.visible = false; air.position.set(at.x, at.y, at.z); actors(who, cabin)
      const inside = t >= 3.4 && t < 9.8, green = t >= 8.3, open = ease(4.1, 5.9, t)
      cabin.visible = inside; jet.visible = !inside; dim(inside ? mix(.06, .2, open) : 1)
      lamp.color.set(green ? 0x46ff8c : 0xff1c10); lamp.intensity = inside ? 62 + (green ? 0 : Math.sin(t * 7) * 12) : 0
      ramp.rotation.z = mix(-1.15, .2, open); hatch.rotation.z = open * 1.5
      fogs.forEach((m, i) => { const span = 170, x = ((i * 61.7 - t * 58) % span + span) % span - (inside ? 190 : 80), z = (i % 2 ? 1 : -1) * (20 + (i * 37) % 46); m.position.set(x, -16 + (i * 23) % 40, z); m.scale.set(34 + (i * 13) % 26, 17 + (i * 7) % 12, 1) })
      jets.forEach((j, i) => { const side = i ? 1 : -1; if (inside) j.position.set(-46 - i * 13, 3.5 + i * 2.6 + Math.sin(t * 1.7 + i) * .7, side * 7 + 1); else if (t < 3.4) j.position.set(-46 + t * 42 - i * 24, 8 + i * 5, side * 15); else j.position.set(26 - i * 16 + (t - 9.8) * 9, 6 + i * 4, side * 27); j.rotation.x = side * (inside ? Math.sin(t * .9 + i) * .1 : -.3) })
      if (once(t, .1)) sfx('engine', .5); if (once(t, 1.1)) sfx('launch', .55); if (once(t, 4.1)) sfx('metal', .5); if (once(t, 5.8)) sfx('land', .5); if (once(t, 8.3)) sfx('go', .7); if (once(t, 9.8)) sfx('warp', .5)
      cast.forEach((h, i) => { const n = cast.length, k = ease(7, 8.2, t), x = mix(-7.4, -1.1, k) - (i % 2) * .35, z = (i - (n - 1) / 2) * mix(.75, 1.04, ease(7.8, 8.2, t)); h.root.position.set(x, 0, z); h.root.rotation.y = pi / 2; if (t < 7) { h.root.position.set(-7.4 - (i % 2) * .7, 0, (i - (n - 1) / 2) * 1.5); h.root.rotation.y = -pi / 2; h.pose('idle', t + i, dt) } else if (k < 1) h.pose('run', t * 6.5 + i, dt, .45); else h.pose(t > 8.9 ? 'guard' : 'idle', t + i * .7, dt) })
      const jolt = Math.sin(t * 31) * .012 + Math.sin(t * 19) * .012
      if (t < 3.4) { jet.position.set(at.x - 34 + t * 13, at.y, at.z); eye.set(47 - t * 4.2, -7.5 + t * .9, 7.6 - t * .7); aim.set(-34 + t * 13 + 8, .5, 0); cam.fov = 46 }
      else if (t < 7.1) { const u = t - 3.4; eye.set(5.6 - u * .62, 2.05, .35); aim.set(-12, 1.5 + open * .3, 0); cam.fov = 60 }
      else if (t < 9.8) { const u = ease(7.1, 9.8, t), n = cast.length; eye.set(mix(3.2, 1.9, u) + n * .4, 1.35, mix(-.8, .65, u)); aim.set(-1.4, 1.28, 0); cam.fov = 44 }
      else { const u = ease(9.8, INTRO, t); jet.position.set(at.x, at.y, at.z); eye.set(mix(-17, -28, u), mix(-1, 21, u), mix(27, 26, u)); aim.set(mix(4, 14, u), mix(1, -10, u), mix(0, -7, u)); cam.fov = mix(52, 72, u) }
      cam.position.copy(eye).add(air.position); if (inside) cam.position.y += jolt; W.copy(aim).add(air.position); cam.lookAt(W)
      say(note, t > .5 && t < 3.3 ? safe(tr('Chuyến bay Mắt Bão')) + '\n' + safe(tr('{0} đấu thủ', s.actors.length)) : inside && t < 7 ? safe(tr('Mở cửa sau')) : inside && t > 7.6 ? names(who) : '')
      say(title, t > 9.9 ? `<b>${safe(tr('ĐẢO MẮT BÃO'))}</b><span>${safe(tr('Du thuyền đã chọn bạn. Sống sót đến cuối cùng.'))}</span>` : '')
      veil.style.opacity = String(Math.max(1 - t * 1.6, ...[3.4, 7.1, 9.8].map((c) => 1 - Math.abs(t - c) * 7), 0)); last = t
    },
    outro(s: Match, dt: number, cam: T.PerspectiveCamera, who: number[], kills: number) {
      const o = s.over!, t = s.time - o.t; start(); if (last > t) last = -1; air.visible = cabin.visible = jet.visible = false; set.visible = true; dust.points.visible = true; dim(1)
      set.position.set(o.x, o.y, o.z); set.rotation.y = o.a; actors(who, set); set.updateMatrixWorld(true)
      const n = cast.length, h = bird.g, base = (x: number, z: number) => { W.set(x, 0, z).applyMatrix4(set.matrixWorld); return land(W.x, W.z) - o.y }, wx = (i: number) => (i - (n - 1) / 2) * 1.35 + .2
      const come = ease(0, 3.5, t), down = ease(3.3, 5.6, t), up = ease(10.9, 13.4, t), away = Math.max(0, t - 13.2)
      if (t < 13.2) h.position.set(mix(-62, 0, come), mix(mix(40, 9, come), 0, down) + up * 15, mix(-46, 0, come)); else h.position.set(away * 13 + away * away * 9, 15 + away * 5, -away * 6)
      h.rotation.set(0, mix(-.5, 0, come), t < 13.2 ? mix(-.2, 0, come) - up * .07 : -.16); bird.spin(t)
      if (once(t, .05)) { sfx('engine', .7); sfx('crowd', .6) } if (once(t, 5.4)) sfx('land', .8); if (once(t, 6.1)) sfx('win', .9); if (once(t, 10.9)) sfx('warp', .5); if (once(t, 13.4)) sfx('clap', .7)
      if (h.position.y < 7 && t < 12.4 && t > 3) { const a = Math.random() * 7, r = 4 + Math.random() * 3; W.set(Math.cos(a) * r, .2, Math.sin(a) * r).applyMatrix4(set.matrixWorld); dust.emit({ x: W.x, y: W.y, z: W.z, vx: (W.x - o.x) * 1.3, vz: (W.z - o.z) * 1.3, vy: .5, spread: 1, n: 1, color: '#77705a', size: .3, grow: .7, life: .8, drag: 1.5 }) }
      dust.update(dt)
      cast.forEach((q, i) => {
        const x = wx(i), run = ease(8.7 + i * .12, 10.2 + i * .12, t), aboard = run >= 1
        if (aboard) { const sx = (i - (n - 1) / 2) * .82 - .2; q.root.position.set(sx, 1.02, 1.0).applyEuler(h.rotation).add(h.position); q.root.rotation.set(0, h.rotation.y, 0); if (t > 12 && i % 2 === 0) q.pose('cheer', t * .7 + i, dt); else q.pose('sit', t + i, dt); if (!(t > 12 && i % 2 === 0)) q.root.position.y += .08 }
        else { const z = mix(7, 1.9, run), px = mix(x, x * .55, run); q.root.position.set(px, Math.max(0, base(px, z)) + Math.max(0, run - .8) * 5, z); const turn = ease(5.9, 6.5, t); q.root.rotation.y = run > 0 ? pi : pi * (1 - turn); if (run > 0) q.pose('run', t * 11 + i, dt, 1); else q.pose(t < 3.2 || t > 6.7 ? 'cheer' : 'idle', t * .8 + i * .35, dt) }
      })
      const wide = Math.max(0, n - 1) * .75
      if (t < 3.6) { eye.set(2.9 - t * .3, 1.5, 12.4 + wide); W.copy(h.position); aim.set(mix(0, W.x, .45), mix(2, W.y, .36), mix(2, W.z, .3)); cam.fov = 64 }
      else if (t < 5.9) { const u = t - 3.6; eye.set(8.2 - u * .5, .75, 8.6); aim.set(0, h.position.y * .75 + 2, 0); cam.fov = 60 }
      else if (t < 8.6) { const u = ease(5.9, 8.6, t); eye.set(mix(-1.7, 1.5, u), 1.35, 11.2 + wide - u * .5); aim.set(.1, 1.35, 5); cam.fov = 46 }
      else if (t < 10.8) { eye.set(6.6, 2.1, 9.4); aim.set(.2, 1.7, mix(4, 1.5, ease(8.7, 10.2, t))); cam.fov = 52 }
      else if (t < 13.2) { const u = t - 10.8; eye.set(1.9 - u * .55, 2.35, 6.1 + wide * .8).add(h.position); aim.set(-.1, 1.9, 0).add(h.position); cam.fov = 48 }
      else { eye.set(-15, 17, 13); aim.copy(h.position); aim.y += 6 + away * 3.5; cam.fov = 52 }
      cam.position.copy(eye).applyMatrix4(set.matrixWorld); if (t < 10.8) cam.position.y = Math.max(cam.position.y, land(cam.position.x, cam.position.z) + .6); W.copy(aim).applyMatrix4(set.matrixWorld); cam.lookAt(W)
      say(note, t > 6.2 && t < 13.1 ? names(who) + '\n' + safe(tr('{0} lần hạ', kills)) : t < 3.4 ? safe(tr('Trực thăng tới rước')) : '')
      say(title, t > 13.4 ? `<b>${safe(tr('CHIẾN THẮNG'))}</b><span>${names(who)}</span>` : '')
      veil.style.opacity = String(Math.max(1 - t * 1.6, (t - OUTRO + .5) * 2, ...[3.6, 5.9, 8.6, 10.8, 13.2].map((c) => 1 - Math.abs(t - c) * 8), 0)); last = t
    },
  }
}

