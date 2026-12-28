import { damp } from '@arcade/sdk'
import { sfx } from '@arcade/sdk/audio'
import { Builder, mesh, paint, scatter, tint, type Particles } from '@arcade/kit3d'
import * as THREE from 'three'
import { jetOn, jetRest, type Level } from './levels'
import { parts } from './parts'
import { seeThrough } from './see'
import type { DuoGame, Hero } from './sim'

/** Hình riêng của chương 5, Đền Hai Dòng: dung nham, nước, nhựa, vòi phun, nồi hơi, cửa đôi. */
export const EL = ['#ff6a1e', '#2fa8ff', '#b04af0'] as const
const time = { value: 0 }
/** Một chất liệu cho cả ba thứ chất lỏng; w là phần lửa, nước, nhựa, phần thiếu là hơi trắng. */
function fluid(el: number, size?: [number, number], fall = false) {
  const w = new THREE.Vector3(+(el === 0), +(el === 1), +(el === 2))
  return new THREE.ShaderMaterial({
    uniforms: { t: time, w: { value: w }, s: { value: new THREE.Vector2(...(size ?? [0, 0])) }, fogC: { value: new THREE.Color('#1c4448') } }, side: THREE.DoubleSide,
    vertexShader: `varying vec3 p; varying vec2 u; varying float dz; void main(){ u=uv; vec4 q=modelMatrix*vec4(position,1.); p=q.xyz; vec4 v=viewMatrix*q; dz=-v.z; gl_Position=projectionMatrix*v; }`,
    fragmentShader: `varying vec3 p; varying vec2 u; varying float dz; uniform float t; uniform vec3 w, fogC; uniform vec2 s;
      float h(vec2 a){ return fract(sin(dot(a,vec2(127.1,311.7)))*43758.5); }
      float n(vec2 a){ vec2 i=floor(a),f=fract(a); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float cell(vec2 a){ vec2 i=floor(a),f=fract(a); float d=1.,e=1.; for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){ vec2 g=vec2(x,y),o=vec2(h(i+g),h(i+g+7.3)); o=.5+.4*sin(t*.7+6.28*o); float k=length(g+o-f); if(k<d){e=d;d=k;} else if(k<e) e=k; } return e-d; }
      void main(){
        vec2 a=${fall ? 'vec2(p.z*.9+p.x*.2, p.y*.45+t*3.2)' : 'p.xz'};
        float edge=s.x>0.?min(min(u.x,1.-u.x)*s.x,min(u.y,1.-u.y)*s.y):9.;
        float c1=cell(a*${fall ? 'vec2(1.1,.5)' : '.75'}+vec2(t*.05,t*.09)), m=n(a*1.6+vec2(t*.25,-t*.2));
        vec3 lava=mix(vec3(1.9,.95,.18),vec3(.95,.2,.03),smoothstep(.02,.3,c1+m*.12)); lava=mix(lava,vec3(.2,.045,.04),smoothstep(.3,.62,c1)*.85); lava+=vec3(.8,.4,.05)*smoothstep(.22,0.,edge);
        float c2=cell(a*${fall ? 'vec2(1.6,.4)' : '.95'}+vec2(-t*.12,t*.1)+m*.35);
        vec3 wat=mix(vec3(.02,.2,.5),vec3(.05,.46,.82),m); wat+=vec3(.4,.72,.85)*smoothstep(.13,.0,c2)*.8; wat+=vec3(.55,.75,.8)*smoothstep(.2+.1*sin(p.x*5.+p.z*5.+t*3.),0.,edge);
        float b=n(a*1.3+vec2(sin(t*.5),t*.15)),bb=smoothstep(.72,.8,n(a*2.6-t*.12));
        vec3 goo=mix(vec3(.13,.02,.2),vec3(.42,.08,.6),b)+vec3(.6,.25,.8)*bb+vec3(.5,.9,.2)*smoothstep(.16,0.,edge)*.7;
        float r=max(0.,1.-w.x-w.y-w.z); vec3 c=lava*w.x+wat*w.y+goo*w.z+vec3(.8,.85,.85)*r*(.7+.3*m);
        c=mix(c,fogC,smoothstep(38.,105.,dz)*.85); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

/** Cảnh hai bên: trái là dòng lửa, phải là dòng nước, hai đầu tượng canh. */
export function templeSide(g: THREE.Group, L: Level, r: () => number, side: Builder, glow: Builder, yAt: (z: number) => number, zEnd: number) {
  const vc = paint({ roughness: 0.85 }), len = 70 - zEnd
  for (const s of [-1, 1]) {
    const el = s < 0 ? 0 : 1
    const m = new THREE.Mesh(new THREE.PlaneGeometry(90, len + 60).rotateX(-Math.PI / 2), fluid(el)); m.position.set(s * 45, -10, zEnd / 2); g.add(m)
    // Thác đổ từ vách
    for (let i = 0; i < 7; i++) { const z = 2 + (zEnd - 6) * ((i + 0.3 + r() * 0.4) / 7), f = new THREE.Mesh(new THREE.PlaneGeometry(4 + r() * 3, 40).rotateY(-s * Math.PI / 2), fluid(el, undefined, true)); f.position.set(s * 25.2, yAt(z) + 2, z); g.add(f) }
    for (let z = 14, i = 0; z > zEnd - 24; z -= 8, i++) { const y = yAt(z); side.bevel(6, 56, 7.6, 0.4, i % 2 ? '#31504e' : '#3a5c56', [s * (29 + r() * 1.4), y - 4, z]).bevel(4, 1.2, 7.8, 0.2, '#55786a', [s * 27.4, y + 9 + r() * 2, z]); if (i % 2) side.ball(1.6, '#4f8a48', [s * 26.4, y + 10, z], [1, 0.6, 1.8], 9) }
  }
  const at = (n: number, x0: number, x1: number, dy: number, s0 = 0) => Array.from({ length: n }, (_, i) => { const z = 8 + (zEnd - 14) * ((i + r() * 0.6) / n), s = s0 || (i % 2 ? 1 : -1); return { x: s * (x0 + r() * (x1 - x0)), y: yAt(z) + dy, z, r: r() * 6.28, s: 0.85 + r() * 0.35 } })
  g.add(scatter(tint(parts.column), vc, at(16, 11, 17, -5.5)))
  // Bệ đá có dương xỉ và tượng
  const ped = (x: number, y: number, z: number, w: number) => side.bevel(w, 14, w, 0.3, '#4c6a62', [x, y - 7, z]).bevel(w + 0.5, 0.6, w + 0.5, 0.15, '#7f9484', [x, y - 0.3, z])
  const fern = at(20, 9, 13, -1.6); fern.forEach((q) => ped(q.x, q.y, q.z, 2)); g.add(scatter(tint(parts.fern), paint({ roughness: 0.8, side: THREE.DoubleSide }), fern))
  for (const s of [-1, 1]) { const l = at(4, 13, 14.5, -1.5, s).map((q) => ({ ...q, r: s < 0 ? 0.75 : -0.75, s: 1.05 })); l.forEach((q) => ped(q.x, q.y, q.z, 5)); g.add(scatter(tint(parts[s < 0 ? 'totem_fire' : 'totem_water'], s < 0 ? '#ff7a2a' : '#4ac8ff'), vc, l)) }
  // Mặt tiền ngôi đền ở cuối
  const y = yAt(zEnd), z = zEnd - 16
  for (let i = 0; i < 6; i++) side.bevel(46 - i * 5.5, 4.2, 10, 0.4, i % 2 ? '#48685f' : '#567a6c', [0, y - 3 + i * 4.1, z - i * 1.6])
  side.bevel(9, 13, 2, 0.3, '#22383a', [0, y + 3.5, z + 5.2]).torus(5.4, 0.9, '#e0b050', [0, y + 10, z + 6.4])
  glow.cyl(4.6, 4.6, 0.3, '#fff0b8', [0, y + 10, z + 6.3], [Math.PI / 2, 0, 0], 36)
  for (const s of [-1, 1]) { const m = mesh(tint(parts[s < 0 ? 'totem_fire' : 'totem_water'], s < 0 ? '#ff7a2a' : '#4ac8ff'), vc); m.scale.setScalar(2.4); m.position.set(s * 12.5, y - 1, z + 5.5); m.rotation.y = -s * 0.25; g.add(m) }
}

export function makeTemple(L: Level, scene: THREE.Scene, fx: Particles) {
  const vc = paint({ roughness: 0.7 }), stat = new Builder().box(0.01, 0.01, 0.01, '#000')
  const pools = L.pools.map((p) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.d).rotateX(-Math.PI / 2), fluid(p.el, [p.w, p.d])); m.position.set(p.x, p.y + 0.035, p.z); scene.add(m)
    const c = ['#b8785a', '#6f9aa8', '#7a5a8a'][p.el]
    for (const s of [-1, 1]) stat.bevel(p.w, 0.12, 0.16, 0.03, c, [p.x, p.y + 0.05, p.z + (s * p.d) / 2]).bevel(0.16, 0.12, p.d, 0.03, c, [p.x + (s * p.w) / 2, p.y + 0.05, p.z])
    return { p, w: (m.material as THREE.ShaderMaterial).uniforms.w.value as THREE.Vector3 }
  })
  for (const s of L.solids) if (s.push) { const y = s.y - s.h, z0 = s.z + 1, z1 = s.push.end - 1; for (const e of [-1, 1]) stat.bevel(0.2, 0.2, z0 - z1, 0.05, '#e0b050', [s.x + e * 1.16, y + 0.08, (z0 + z1) / 2]) }
  // Vòi phun: rãnh có lỗ, màn phun trong suốt
  const jets = L.jets.map((j) => {
    stat.bevel(j.w - 1.5, 0.08, 0.9, 0.03, '#3c4c48', [j.x, j.y + 0.02, j.z])
    for (let x = -4.8; x <= 4.8; x += 1.2) stat.cyl(0.26, 0.32, 0.12, EL[j.el], [j.x + x, j.y + 0.08, j.z], undefined, 12)
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: j.el === 2 ? THREE.NormalBlending : THREE.AdditiveBlending, uniforms: { t: time, k: { value: 0 }, c: { value: new THREE.Color(EL[j.el]) } },
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 u; uniform float t,k; uniform vec3 c; float h(vec2 a){ return fract(sin(dot(a,vec2(127.1,311.7)))*43758.5); } float n(vec2 a){ vec2 i=floor(a),f=fract(a); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        void main(){ float a=abs(fract(u.x*9.)-.5)*2., q=n(vec2(u.x*46.,u.y*5.-t*9.)), top=.55+.45*n(vec2(u.x*14.,t*3.)); float v=(1.-smoothstep(.35,1.,a))*(.55+q*.7)+q*.25; v*=smoothstep(top*k,top*k*.55,u.y); gl_FragColor=vec4(mix(c,vec3(1.),q*q*(1.-u.y)*.8)*(1.1+q*.6),clamp(v,0.,1.)*.85); }` })
    for (const dz of [-0.22, 0.22]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 2.3).translate(0, 1.15, 0), m); q.position.set(j.x, j.y + 0.05, j.z + dz); q.renderOrder = 3; scene.add(q) }
    return { j, k: m.uniforms.k, on: false }
  })
  const gem = [0, 1].map((e) => new THREE.MeshStandardMaterial({ color: e ? '#4ab8ff' : '#ff5a3a', emissive: e ? '#0a5ad0' : '#d02a08', emissiveIntensity: 0.9, roughness: 0.12, metalness: 0.15, flatShading: true }))
  const gg = new THREE.CylinderGeometry(0.2, 0.42, 0.24, 6).translate(0, 0.25, 0), g2 = new THREE.ConeGeometry(0.42, 0.55, 6).rotateX(Math.PI).translate(0, -0.145, 0)
  const gems = L.stars.map((q) => { if (q.el === undefined) return null; const g = new THREE.Group(); g.add(mesh(gg, gem[q.el]), mesh(g2, gem[q.el])); g.position.set(q.x, q.y, q.z); scene.add(g); return g })
  const fires = L.mills.map((m) => { if (m.role === undefined || m.pot) return null; const o = mesh(tint(parts[m.role ? 'lotus' : 'brazier'], m.role ? '#6ac8ff' : '#ff7a3a'), paint({ roughness: 0.55, emissive: m.role ? '#1a6ad0' : '#c03a08', emissiveIntensity: 0 })); o.position.set(m.x, m.y, m.z); scene.add(o); return o })
  const pots = L.pots.map((p) => { const o = mesh(tint(parts.boiler), seeThrough(paint({ roughness: 0.35, metalness: 0.45 }))); o.position.set(p.x, p.y, p.z); scene.add(o); return { o, p, i: L.mills.findIndex((m) => m.pot && m.z === p.z) } })
  const levers = L.levers.map((l) => {
    stat.bevel(1.2, 0.35, 0.8, 0.08, '#7f9484', [l.x, l.y + 0.17, l.z]).cyl(0.24, 0.24, 0.5, '#e0b050', [l.x, l.y + 0.42, l.z], [Math.PI / 2, 0, 0], 16)
    const o = mesh(new Builder().cyl(0.075, 0.09, 1.3, '#5a4030', [0, 0.65, 0]).ball(0.23, '#ffd23f', [0, 1.35, 0]).build(), vc); o.position.set(l.x, l.y + 0.42, l.z); scene.add(o); return { o, l }
  })
  for (const r of [0, 1]) {
    const x = L.goal.x + (r ? 2.6 : -2.6), d = mesh(tint(parts.door, EL[r]), paint({ roughness: 0.6 })); d.position.set(x, L.goal.y, L.goal.z - 1.7); scene.add(d)
    stat.cyl(1.45, 1.5, 0.08, '#b9c2a8', [x, L.goal.y + 0.03, L.goal.z], undefined, 32).torus(1.35, 0.09, EL[r], [x, L.goal.y + 0.08, L.goal.z], [Math.PI / 2, 0, 0])
  }
  scene.add(mesh(stat.build(), vc))
  let bub = 0, hiss = 0

  return {
    /** Vòng màu, mũ lửa hay giọt nước để nhận ra ai là ai. */
    dress(rig: THREE.Group, g: THREE.Group, role: number) {
      const m = new THREE.MeshStandardMaterial({ color: EL[role], emissive: role ? '#0a6ad8' : '#ff4a08', emissiveIntensity: 1.1, roughness: 0.2, transparent: true, opacity: 0.92 }), b = new Builder()
      if (role) b.ball(0.24, '#ffffff', [0, 2.02, 0]).cone(0.2, 0.36, '#ffffff', [0, 2.3, 0], undefined, 16)
      else for (const [x, h, t] of [[0, 0.62, 0], [-0.2, 0.42, 0.35], [0.2, 0.42, -0.35]]) b.cone(0.17, h, '#ffffff', [x, 1.86 + h / 2, 0], [0, 0, t], 10)
      const hat = mesh(b.build(), m, false); rig.add(hat)
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: EL[role], transparent: true, opacity: 0.85, depthWrite: false })); ring.position.y = 0.07; g.add(ring)
      return hat
    },
    hero(h: Hero, hat: THREE.Object3D, t: number) {
      hat.scale.set(1, 1 + Math.sin(t * (h.role ? 4 : 17)) * (h.role ? 0.05 : 0.14), 1); hat.rotation.y = t * (h.role ? 0.6 : 2.2)
      if (Math.random() < 0.3) fx.emit(h.role ? { x: h.x + (Math.random() - 0.5) * 0.7, y: h.y + 1.9, z: h.z + (Math.random() - 0.5) * 0.7, n: 1, spread: 0.3, vy: -0.6, color: '#8ad8ff', size: 0.13, life: 0.6, gravity: 5 } : { x: h.x + (Math.random() - 0.5) * 0.5, y: h.y + 1.9, z: h.z, n: 1, spread: 0.4, vy: 1.8, color: '#ffa03a', size: 0.24, life: 0.45, glow: 1 })
      const pool = L.pools.some((p) => Math.abs(h.x - p.x) < p.w / 2 && Math.abs(h.z - p.z) < p.d / 2 && Math.abs(h.y - p.y) < 0.12)
      if (pool && h.mv > 1 && Math.random() < 0.6) fx.emit({ x: h.x, y: h.y + 0.1, z: h.z, n: 2, spread: 1.6, vy: 2.4, color: h.role ? '#c8f0ff' : '#ffb03a', size: 0.2, life: 0.4, gravity: 9, glow: h.role ? 0.2 : 0.9 })
      if (!h.act) return
      const x = Math.sin(h.h), z = Math.cos(h.h)
      for (let i = 0; i < 3; i++) fx.emit({ x: h.x + x * 0.8, y: h.y + 0.9 + (Math.random() - 0.5) * 0.25, z: h.z + z * 0.8, vx: x * 8, vy: h.role ? 2.6 : 0.8, vz: z * 8, n: 1, spread: h.role ? 0.8 : 1.4, color: h.role ? ['#8ad8ff', '#e8faff', '#3aa0ff'][i] : ['#ff5a1a', '#ff9a2a', '#ffe06a'][i], size: h.role ? 0.24 : 0.42, grow: h.role ? 0 : 0.8, gravity: h.role ? 9 : 0, life: 0.42, glow: h.role ? 0.15 : 0.95 })
      if ((hiss -= 1 / 60) < 0) { hiss = h.role ? 0.5 : 0.16; sfx(h.role ? 'splash' : 'flame', h.role ? 0.22 : 0.3) }
    },
    event(k: string, x: number, y: number, z: number, a: number) {
      const puff = (c: string, n: number, glow = 0) => fx.emit({ x, y: y + 0.4, z, n, spread: 3, vy: 3, color: c, size: 0.7, grow: 1.4, life: 0.9, glow })
      if (k === 'lever') { sfx('lock', 0.9); puff('#ffe8a0', 8, 0.5) }
      else if (k === 'turn') { sfx(a ? 'splash' : 'flame', 0.8); const p = L.pools.find((q) => q.x === x && q.z === z); if (p) for (let i = 0; i < 40; i++) fx.emit({ x: x + (Math.random() - 0.5) * p.w, y: y + 0.2, z: z + (Math.random() - 0.5) * p.d, n: 1, spread: 0.8, vy: 2.2, color: '#8fa6a2', size: 0.55, grow: 1, life: 0.7 }) }
      else if (k === 'steam') { sfx('flame', 0.8); puff('#e8f6ff', 26) } else if (k === 'fizz') { sfx('splash', 0.9); puff('#d8dce0', 26) }
      else if (k === 'pull') { fx.emit({ x, y: y + 0.8, z, n: 14, spread: 3, color: '#ffffff', size: 0.3, life: 0.5, glow: 0.5 }) }
      else if (k === 'drag') { sfx('stone', 0.4); fx.emit({ x, y: y + 0.15, z, n: 6, spread: 2, vy: 0.8, color: '#c8c8b0', size: 0.35, grow: 1, life: 0.5 }) }
    },
    render(s: DuoGame, dt: number) {
      time.value += dt
      const mz = s.heroes.reduce((a, h) => a + h.z, 0) / s.heroes.length, near = (z: number, r = 24) => Math.abs(z - mz + 5) < r
      pools.forEach((q, i) => { const k = s.pools[i]; q.w.set(damp(q.w.x, +(k === 0), 9, dt), damp(q.w.y, +(k === 1), 9, dt), damp(q.w.z, +(k === 2), 9, dt)) })
      if ((bub -= dt) < 0) { bub = 0.05; const l = pools.filter((q) => near(q.p.z)), q = l[Math.floor(Math.random() * l.length)]; if (q) { const k = s.pools[pools.indexOf(q)], x = q.p.x + (Math.random() - 0.5) * q.p.w * 0.9, z = q.p.z + (Math.random() - 0.5) * q.p.d * 0.9, y = q.p.y + 0.1; if (k === 0) fx.emit({ x, y, z, n: 1, spread: 0.5, vy: 1.8, color: '#ffa040', size: 0.16, life: 1.3, glow: 1 }); else if (k === 2) fx.emit({ x, y, z, n: 2, spread: 0.4, vy: 0.9, color: '#c86aff', size: 0.3, life: 0.6 }); else fx.emit({ x, y, z, n: 1, spread: 0.2, vy: 0.4, color: '#d8f6ff', size: 0.2, life: 0.8 }) } }
      for (const q of jets) {
        const on = jetOn(q.j, s.time), rest = jetRest(q.j, s.time)
        q.k.value = damp(q.k.value, on ? 1 : rest < 0.45 ? 0.16 : 0, on ? 16 : 9, dt)
        if (on !== q.on) { q.on = on; if (on && near(q.j.z, 14)) sfx(q.j.el === 1 ? 'splash' : 'flame', 0.35) }
        if (near(q.j.z) && (on || rest < 0.45)) for (let i = 0; i < (on ? 2 : 1); i++) fx.emit({ x: q.j.x + (Math.floor(Math.random() * 9) - 4) * 1.2, y: q.j.y + 0.2, z: q.j.z, n: 1, spread: 0.7, vy: on ? 7.5 : 2, color: EL[q.j.el], size: 0.4, grow: 0.6, life: on ? 0.42 : 0.3, gravity: q.j.el === 1 ? 6 : 0, glow: q.j.el === 0 ? 0.9 : 0.3 })
      }
      gems.forEach((g, i) => { if (!g) return; g.visible = !s.stars.includes(i); g.rotation.y = time.value * 1.8 + i; g.position.y = L.stars[i].y + Math.sin(time.value * 2.4 + i) * 0.12 })
      fires.forEach((o, i) => { if (!o) return; const m = L.mills[i], k = s.mills[i]; (o.material as THREE.MeshStandardMaterial).emissiveIntensity = k * 0.8; if (m.role) { o.scale.setScalar(1 + k * 0.18); if (k > 0.3 && Math.random() < 0.4) fx.emit({ x: m.x + (Math.random() - 0.5), y: m.y + 1.3, z: m.z + (Math.random() - 0.5), n: 1, spread: 0.4, vy: 1.2, color: '#9ae4ff', size: 0.2, life: 0.8, glow: 0.8 }) } else if (k > 0.05 && Math.random() < 0.35 + k) fx.emit({ x: m.x, y: m.y + 1.2, z: m.z, n: 1 + Math.round(k), spread: 1, vy: 2.4 * k + 0.6, color: Math.random() < 0.5 ? '#ff8a2a' : '#ffd23f', size: 0.4 + k * 0.4, grow: -0.4, life: 0.5, glow: 0.95 }) })
      pots.forEach(({ o, p, i }) => { const a = s.mills[i], b = s.mills[i + 1], on = s.flags.includes(p.f), k = on ? 1 : Math.min(a, b); o.rotation.z = Math.sin(time.value * 40) * 0.02 * k; if (near(p.z)) { if (a > 0.2 || on) fx.emit({ x: p.x - 1.1, y: p.y + 0.4, z: p.z + 0.55, n: 1, spread: 0.7, vy: 1, color: '#ff9a3a', size: 0.4, life: 0.35, glow: 1 }); if (b > 0.2) fx.emit({ x: p.x + 1.75, y: p.y + 3.1, z: p.z, n: 1, spread: 0.6, vy: 0.8, color: '#8ad8ff', size: 0.22, life: 0.4, gravity: 6 }); if (Math.random() < k * 0.3) fx.emit({ x: p.x, y: p.y + 3.1, z: p.z, n: 1, spread: 0.6, vy: 3, color: '#a8bcb8', size: 0.4, grow: 0.7, life: 0.8 }) } })
      levers.forEach(({ o, l }) => { o.rotation.x = damp(o.rotation.x, s.flags.includes(l.f) ? -0.65 : 0.65, 14, dt) })
    },
  }
}
