import * as T from 'three'
import { sfx } from '@arcade/sdk/audio'
import { Builder, Hero, Particles, POSES, type Pose } from '@arcade/kit3d'
import { material } from './craft'
import { ABOARD, type Match } from './sim'
import { INTRO, land, lift } from './island'

/** Khoang máy bay lúc đổ bộ và trực thăng rước đội thắng, diễn ngay trong trận, người chơi tự nhìn quanh. */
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

/** Lúc máy quay đã ra khỏi cửa, chui qua mây rồi nhìn thấy trọn máy bay. */
export const GO = 8.7
const base = (t: number): Pose => ({ b: [0, 0, 0, Math.sin(t * 5) * .012], h: [-.04, 0, Math.sin(t * 2.4) * .08], l: [.05, .3, -.4], r: [.05, .3, -.4], ll: [0, .08, .05], rl: [0, .08, .05] })
/** Năm dáng khoe trước ống kính: vẫy tay, giơ tay chào, gồng, nhảy cẫng, lắc hông. */
function emote(k: number, t: number): Pose {
  const p = base(t), w = Math.sin(t * 11)
  if (k === 0) return { ...p, r: [-.25, 2.55 + w * .32, -.35], h: [-.08, 0, .16] }
  if (k === 1) return { ...p, r: [-1.15, .75, -2.05], b: [-.06, 0, 0, 0], h: [-.06, .1, 0] }
  if (k === 2) return { ...p, l: [-.15, 1.55, -2.15 - w * .12], r: [-.15, 1.55, -2.15 - w * .12], b: [-.1, 0, 0, Math.abs(w) * .02] }
  if (k === 3) return POSES.cheer(t)
  return { ...p, b: [.05, w * .22, w * .14, -.05 + Math.abs(w) * .05], l: [-.9 + w * .5, .5, -1.4], r: [-.9 - w * .5, .5, -1.4], ll: [w * .25, .14, .3], rl: [-w * .25, .14, .3] }
}

export interface Look { slot: number; color: string }
export function flights(sc: T.Scene, cabin: T.Object3D, look: (i: number) => Look) {
  const cloud = puff(), air = new T.Group(), jets = [fighter(), fighter()], bird = chopper(), dust = new Particles(260), lamp = new T.PointLight(0xff3020, 60, 16)
  const fogs = Array.from({ length: 16 }, () => new T.Sprite(new T.SpriteMaterial({ map: cloud, transparent: true, depthWrite: false, opacity: .8 })))
  // Cửa sau: tấm dốc bản lề ở mép sàn, tấm trên cuốn vào trần
  const own = (cabin as T.Mesh).material as T.Material, ramp = new T.Group(), hatch = new T.Group(), shut = new Builder().box(5, .2, 6.6, '#3e485b', [-2.5, 0, 0]); for (let i = 0; i < 5; i++) shut.box(.16, .06, 6, gold, [-.6 - i, .12, 0])
  const cover = new Builder().box(.18, 2.4, 6.6, '#2c394f', [0, -1.2, 0]).box(.2, .3, 6.6, red, [0, -2.2, 0])
  ramp.add(new T.Mesh(shut.build(), own)); ramp.position.set(-10, 0, 0); hatch.add(new T.Mesh(cover.build(), own)); hatch.position.set(-10, 4.4, 0); cabin.add(ramp, hatch, lamp); lamp.position.set(-3, 3.7, 0)
  air.add(...jets, ...fogs); sc.add(air, bird.g, dust.points); air.visible = bird.g.visible = dust.points.visible = false; bird.g.rotation.order = 'YXZ'
  let crew: { i: number; h: Hero; k: number; walk: number }[] = [], key = '', last = -1, lastOver = -1
  const eye = new T.Vector3(), aimAt = new T.Vector3(), W = new T.Vector3()
  const clear = () => { for (const q of crew) q.h.root.removeFromParent(); crew = []; key = '' }
  return {
    bird: bird.g,
    eye, aimAt,
    /** Khoang máy bay: đội của người đang xem bước ra giữa khoang, tạo dáng, rồi chạy ra cửa sau. Đặt sẵn chỗ máy quay vào eye và aimAt. */
    plane(s: Match, dt: number, at: { x: number; y: number; z: number }, team: number, lead: number) {
      const t = s.time, on = t < INTRO + 40 && s.actors.some((p) => p.f === ABOARD)
      air.visible = on; air.position.set(at.x, at.y, at.z)
      if (!on || t > GO + .5) { if (crew.length) clear(); if (!on) return }
      const k0 = team + '/' + lead
      if (key !== k0 && t < GO) {
        clear(); key = k0
        // Đội mình đi giữa khoang, vài người đội khác ngồi hai bên nhìn theo
        const mates = s.actors.map((_, i) => i).filter((i) => s.actors[i].team === team).sort((a, b) => +(b === lead) - +(a === lead)).slice(0, 4), rest = s.actors.map((_, i) => i).filter((i) => s.actors[i].team !== team).slice(0, 7)
        crew = [...mates, ...rest].map((i, n) => { const q = look(i), h = new Hero(q.slot, q.color, { shadow: false }); h.mat.color.setScalar(.86); cabin.add(h.root); return { i, h, k: n < mates.length ? n : 4 + n - mates.length, walk: n * 1.7 } })
      }
      const open = ease(5.2, 7.4, t), green = t > INTRO - 1.3
      ramp.rotation.z = mix(-1.15, .2, open); hatch.rotation.z = open * 1.5; ramp.position.y = open > 0 && open < 1 ? Math.sin(t * 47) * .012 : 0
      lamp.color.set(open > .5 ? 0x46ff8c : 0xffd2a0); lamp.intensity = 46
      ;(own as T.MeshLambertMaterial).color.setScalar(mix(.55, .7, open))
      const once = (w: number) => last < w && t >= w && last >= 0
      if (once(3.5)) sfx('swish', .8); if (once(5.2)) sfx('metal', .5); if (once(7.3)) sfx('land', .45); if (green && once(INTRO - 1.3)) sfx('go', .6)
      fogs.forEach((m, i) => { const span = 190, x = ((i * 61.7 - t * 46) % span + span) % span - 150, z = (i % 2 ? 1 : -1) * (24 + (i * 37) % 52); m.position.set(x, -26 + (i * 23) % 40, z); m.scale.set(34 + (i * 13) % 26, 17 + (i * 7) % 12, 1) })
      jets.forEach((j, i) => { const side = i ? 1 : -1; j.position.set(-6 - i * 17 + Math.sin(t * .4 + i) * 5, 5 + i * 3 + Math.sin(t * .9 + i) * 1.2, side * (34 + i * 7) + Math.sin(t * .5 + i * 2) * 3); j.rotation.x = Math.sin(t * .5 + i * 2) * .14 })
      const strut = ease(0, 3.3, t) * .35 + Math.min(1, t / 3.3) * .65, dash = ease(6, 8.4, t), pose = t > 3.35 && t < 6
      crew.forEach((q) => {
        const h = q.h
        if (q.k > 3) {
          const n = q.k - 4, side = n % 2 ? 1 : -1
          h.root.position.set(5.6 - (n >> 1) * 2.7, .79, side * 2.42); h.root.rotation.y = side > 0 ? pi : 0; h.pose('sit', t * .9 + n * 2.1, dt); return
        }
        const z = [-.1, 1.05, -1.2, 2][q.k], back = [0, .75, .9, 1.7][q.k], x = mix(9.2, .4, strut) + back * (1 - dash * .3) - dash * 9.4
        const moving = t < 3.3 || dash > .01 && dash < .99
        if (moving) q.walk += dt * (dash > 0 ? 12 : 8)
        h.root.visible = x > -12; h.root.position.set(x, x < -10 ? (x + 10) * .2 : 0, z * (1 - dash * .35)); h.root.rotation.y = -pi / 2 + (pose ? [0, .18, -.18, .3][q.k] : 0)
        if (moving) h.pose('run', q.walk, dt, dash > 0 ? 1 : .3); else h.set(emote((q.k + q.i) % 5, t - 3.35 - q.k * .12), dt, 14)
      })
      // Máy quay lùi trước mặt đội, dí sát lúc tạo dáng, rồi trượt ngược ra khỏi cửa sau
      const near = ease(3.1, 4, t) * (1 - ease(5.5, 6.2, t)), out = ease(5.7, GO - .1, t), jolt = Math.sin(t * 31) * .006 + Math.sin(t * 17.3) * .008
      const lx = mix(9.2, .4, strut), cx = mix(mix(lx - 4.4, -2.2, ease(1, 3.4, t)), -1.15, near)
      eye.set(mix(cx, -21, out * out), mix(mix(.75 + t * .16, 1.2, near), 3.3, out) + jolt, mix(mix(Math.sin(t * .7) * 1.2, -.75, near), 0, out)).add(air.position)
      aimAt.set(mix(lx + .3, 2, out), mix(mix(1.05, 1.32, near), 1.7, out), mix(.1, 0, out)).add(air.position)
      last = t
    },
    /** Trực thăng tới rước. */
    lift(s: Match, dt: number) {
      const o = s.over; bird.g.visible = dust.points.visible = !!o
      if (!o) { lastOver = -1; return }
      if (crew.length) clear(); air.visible = false
      const q = lift(o, s.time), T0 = s.time - o.t
      bird.g.position.set(q.x, q.y, q.z); bird.g.rotation.set(0, q.a, q.tilt + Math.sin(s.time * 1.3) * .008); bird.spin(s.time)
      if (lastOver >= 0 && lastOver < .4 && T0 >= .4) sfx('win', .8); if (lastOver >= 0 && lastOver < 7.9 && T0 >= 7.9) sfx('land', .7)
      lastOver = T0
      const h = q.y - land(q.x, q.z)
      if (h < 9 && dt > 0) for (let i = 0; i < 2; i++) { const a = Math.random() * 7, r = 4 + Math.random() * 3; W.set(q.x + Math.cos(a) * r, 0, q.z + Math.sin(a) * r); W.y = land(W.x, W.z) + .2; dust.emit({ x: W.x, y: W.y, z: W.z, vx: Math.cos(a) * 7, vz: Math.sin(a) * 7, vy: .5, spread: 1, n: 1, color: '#77705a', size: .8, grow: 1.2, life: .7, drag: 1.5 }) }
      dust.update(dt)
    },
  }
}
