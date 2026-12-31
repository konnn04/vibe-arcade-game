import type { Gfx } from '@arcade/sdk'
import * as THREE from 'three'
import type { Rect } from './stage'

/** Hậu kỳ: ánh sáng toả, bóng khe, mặt bóng, nhoè chuyển động, hạt phim. Chỉ chạy khi có mục nào được bật. */
export const wantsPost = (g: Gfx) => g.aa === 'fxaa' || g.bloom > 0 || g.ao || g.mirror || g.rays || g.dof || g.blur > 0 || g.grain > 0 || g.bright !== 1

const STOCK = THREE.ShaderLib.physical.fragmentShader
/** Vật liệu bóng ghi độ bóng vào kênh alpha để bước soi gương biết chỗ nào phản chiếu. */
export function markGloss(on: boolean) {
  THREE.ShaderLib.physical.fragmentShader = on ? STOCK.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n#ifdef OPAQUE\n gl_FragColor.a = 0.2 + 0.8 * smoothstep( 0.08, 0.62, roughnessFactor );\n#endif') : STOCK
}

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
const quad = (fs: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false })
const v2 = () => ({ value: new THREE.Vector2() }), tex = () => ({ value: null as THREE.Texture | null })

const DOWN = `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float cut;
void main(){ vec3 c = texture2D(t, vUv).rgb * 4.0;
 c += texture2D(t, vUv + px * vec2(-1., -1.)).rgb + texture2D(t, vUv + px * vec2(1., -1.)).rgb + texture2D(t, vUv + px * vec2(-1., 1.)).rgb + texture2D(t, vUv + px).rgb; c /= 8.0;
 // For detailed scenes isolate luminous sources in linear light. Reduce
 // energy from flat white paper, sky and other large light surfaces.
 if (cut < 0.) {
   vec3 lin = pow(max(c, vec3(0.)),vec3(2.2));
   float peak = max(lin.r,max(lin.g,lin.b)), light = dot(lin,vec3(.2126,.7152,.0722));
   float hot = smoothstep(.55,1.,light*.65+peak*.35);
   c = lin * (hot*.52 + .56*smoothstep(.66,1.,peak)*(peak-light));
 } else if (cut > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(cut, 1.02, l); }
 gl_FragColor = vec4(c, 1.0); }`
const UP = `varying vec2 vUv; uniform sampler2D t, u; uniform vec2 px;
void main(){ vec3 c = vec3(0.0);
 c += texture2D(t, vUv + px * vec2(-1., 0.)).rgb * 2. + texture2D(t, vUv + px * vec2(1., 0.)).rgb * 2. + texture2D(t, vUv + px * vec2(0., 1.)).rgb * 2. + texture2D(t, vUv + px * vec2(0., -1.)).rgb * 2.;
 c += texture2D(t, vUv + px * vec2(-1., -1.)).rgb + texture2D(t, vUv + px * vec2(1., -1.)).rgb + texture2D(t, vUv + px * vec2(-1., 1.)).rgb + texture2D(t, vUv + px).rgb;
 gl_FragColor = vec4(c / 12.0 + texture2D(u, vUv).rgb, 1.0); }`
/** Toạ độ vUv chạy 0..1 trong khung của từng người; box đổi sang chỗ của khung đó trên cả màn. */
const MIX = `#include <packing>
varying vec2 vUv; uniform sampler2D t, d, b; uniform vec4 box; uniform vec2 px; uniform mat4 P, Q, R; uniform vec2 nf; uniform float kFxaa, kBloom, kAo, kMir, kBlur, kGrain, kBright, kRay, kDof, kDetail, time; uniform vec3 sun, glow;
vec2 at(vec2 u){ return box.xy + clamp(u, 0.001, 0.999) * box.zw; }
float dep(vec2 u){ return texture2D(d, at(u)).r; }
vec3 pos(vec2 u){ vec4 q = Q * vec4(vec3(u, dep(u)) * 2.0 - 1.0, 1.0); return q.xyz / q.w; }
float luma(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 fxaa(vec2 u){
 vec2 w = at(u); vec3 m = texture2D(t, w).rgb; float a = luma(texture2D(t, w + px * vec2(-1., -1.)).rgb), e = luma(texture2D(t, w + px * vec2(1., -1.)).rgb), f = luma(texture2D(t, w + px * vec2(-1., 1.)).rgb), g = luma(texture2D(t, w + px).rgb), h = luma(m);
 float lo = min(h, min(min(a, e), min(f, g))), hi = max(h, max(max(a, e), max(f, g))); if (hi - lo < max(.04, hi * .1)) return m;
 vec2 dir = vec2(-((a + e) - (f + g)), (a + f) - (e + g)); float r = max((a + e + f + g) * .03125, .0078); dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + r), -8., 8.) * px;
 vec3 A = .5 * (texture2D(t, w + dir * (1. / 3. - .5)).rgb + texture2D(t, w + dir * (2. / 3. - .5)).rgb), B = A * .5 + .25 * (texture2D(t, w - dir * .5).rgb + texture2D(t, w + dir * .5).rgb); float l = luma(B);
 return l < lo || l > hi ? A : B; }
void main(){
 vec2 u = vUv; float z = dep(u); vec4 raw = texture2D(t, at(u)); vec3 c = kFxaa > 0.5 ? fxaa(u) : raw.rgb; float n0 = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))));
 if (kBlur > 0.0 && z < 1.0) {
  vec4 o = R * vec4(vec3(u, z) * 2.0 - 1.0, 1.0); vec2 v = (u - (o.xy / o.w * .5 + .5)) * kBlur; float L = length(v); v *= min(1.0, .06 / max(L, 1e-5));
  // Súng và tay sát ống kính đứng yên theo người cầm, không được nhoè
  if (L > .0008 && -pos(u).z > 1.4) { vec3 s = c; for (int i = 1; i < 8; i++) s += texture2D(t, at(u - v * (float(i) + n0 - .5) / 7.0)).rgb; c = s / 8.0; }
 }
 if ((kAo > 0.0 || kMir > 0.0) && z < 1.0) {
  vec3 p = pos(u); vec2 e = px / box.zw; vec3 r1 = pos(u + vec2(e.x, 0.)) - p, l1 = p - pos(u - vec2(e.x, 0.)), t1 = pos(u + vec2(0., e.y)) - p, b1 = p - pos(u - vec2(0., e.y));
  vec3 N = normalize(cross(abs(r1.z) < abs(l1.z) ? r1 : l1, abs(t1.z) < abs(b1.z) ? t1 : b1));
  if (kAo > 0.0) {
   float R0 = clamp(-p.z * mix(.026,.021,kDetail), mix(.1,.055,kDetail), .6), occ = 0.0, asp = P[1][1] / P[0][0];
   for (int i = 0; i < 14; i++) { float k = (float(i) + .35 + n0 * .3) / 14.0, g = float(i) * 2.399963 + n0 * 6.2832; vec2 w = vec2(cos(g), sin(g)) * mix(sqrt(k),k,kDetail) * R0 * P[1][1] * .5 / -p.z; w.x /= asp; vec3 q = pos(u + w) - p; float dd = dot(q, q); occ += max(0.0, dot(N, q) - .02 * R0 - .0012 * -p.z) / (dd + .02 * R0) * R0 * max(0.0, 1.0 - dd / (R0 * R0 * 2.2)); }
   c *= mix(1.0, clamp(1.0 - occ * .15, .58, 1.0), kAo * (1. - smoothstep(60., 140., -p.z)));
  }
  float gl = (1.0 - raw.a) * kMir;
  if (gl > .04) {
   vec3 V = normalize(p), D = reflect(V, N); float F = .25 + .75 * pow(1.0 - max(0.0, dot(-V, N)), 4.0), far = 0.0; vec3 hit = c; float L = max(.3, -p.z * .9) * 2.2, s0 = 0.0;
   for (int i = 1; i <= 20; i++) { float s = L * pow((float(i) - .6 * n0) / 20.0, 1.6); vec3 q = p + D * s; vec4 k = P * vec4(q, 1.0); vec2 w = k.xy / k.w * .5 + .5; if (q.z > -nf.x || w.x < 0. || w.x > 1. || w.y < 0. || w.y > 1.) break; float gap = pos(w).z - q.z;
    if (gap > 0.0 && gap < (s - s0) * 1.4 + .15) { float a = s0, bb = s; for (int j = 0; j < 5; j++) { float m = (a + bb) * .5; vec4 kk = P * vec4(p + D * m, 1.0); w = kk.xy / kk.w * .5 + .5; if (pos(w).z > (p + D * m).z) bb = m; else a = m; } vec2 ed = min(w, 1.0 - w); far = smoothstep(0.0, .12, min(ed.x, ed.y)) * (1.0 - s / L * .6); hit = texture2D(t, at(w)).rgb; break; }
    s0 = s; }
   c = mix(c, hit, clamp(gl * F * far, 0.0, .85));
  }
 }
 // Xoá phông: càng xa điểm nét càng nhoè, chỗ nét không loang vào nền
 if (kDof > 0.0) {
  float me = z < 1.0 ? -pos(u).z : 400.0, R0 = clamp(abs(me - kDof) / max(me, .1) - .12, 0.0, 1.0) * .016;
  if (R0 > .0006) { vec3 s = c; float n = 1.0, asp = P[1][1] / P[0][0]; for (int i = 0; i < 28; i++) { float g = float(i) * 2.399963 + n0 * 6.2832; vec2 w = vec2(cos(g), sin(g)) * sqrt((float(i) + .5) / 28.0) * R0; w.x /= asp; float q = dep(u + w), far = q < 1.0 ? -pos(u + w).z : 400.0, k = far < me - .5 ? clamp(abs(far - kDof) / max(far, .1) - .12, 0.0, 1.0) * 1.2 : 1.0; vec3 t0 = texture2D(t, at(u + w)).rgb; k *= .6 + luma(t0); s += t0 * k; n += k; } c = s / n; }
 }
 // Tia nắng: đi dần về phía mặt trời, gặp trời trống thì sáng thêm, gặp vật chắn thì không
 if (kRay > 0.0 && sun.z > 0.0) {
  vec2 v = (sun.xy - u) / 40.0; float a = 0.0, w = 1.0; vec2 q = u + v * n0;
  for (int i = 0; i < 40; i++) { q += v; if (q.x < 0. || q.x > 1. || q.y < 0. || q.y > 1.) break; if (dep(q) >= .99999) a += w * (.35 + .65 * smoothstep(.55, .95, luma(texture2D(t, at(q)).rgb))); w *= .955; }
  float asp = P[1][1] / P[0][0]; vec2 e = (u - sun.xy) * vec2(asp, 1.0);
  c += glow * a / 18.5 * kRay * sun.z * exp(-dot(e, e) * 1.5) * (z < 1.0 ? .15 : .04) * (1.0 - c * .85);
 }
 c += texture2D(b, at(u)).rgb * kBloom * (1.0 - c * c) * (z < 1.0 ? 1.0 : .3);
 if(kDetail > .5) {
   // A restrained S curve preserves near blacks and white highlights.
   vec3 bounded = clamp(c,0.,1.);
   c += .32 * bounded * (1.-bounded) * (bounded-.44);
 }
 c *= kBright;
 if (kGrain > 0.0) { vec2 q = u - .5; c *= 1.0 - dot(q, q) * .55 * min(1.0, kGrain); c += (hash(gl_FragCoord.xy + fract(time * 7.13) * 911.0) - .5) * .075 * kGrain * (1.15 - luma(c)); }
 gl_FragColor = vec4(c, 1.0);
}`

export class Post {
  private rt: THREE.WebGLRenderTarget | null = null
  private mips: THREE.WebGLRenderTarget[] = []
  private ups: THREE.WebGLRenderTarget[] = []
  private down = quad(DOWN, { t: tex(), px: v2(), cut: { value: 0 } })
  private up = quad(UP, { t: tex(), u: tex(), px: v2() })
  private mix = quad(MIX, { t: tex(), d: tex(), b: tex(), box: { value: new THREE.Vector4() }, px: v2(), P: { value: new THREE.Matrix4() }, Q: { value: new THREE.Matrix4() }, R: { value: new THREE.Matrix4() }, nf: v2(), sun: { value: new THREE.Vector3() }, glow: { value: new THREE.Color('#ffd9a0').convertLinearToSRGB() }, time: { value: 0 }, ...Object.fromEntries(['kFxaa', 'kBloom', 'kAo', 'kMir', 'kBlur', 'kGrain', 'kBright', 'kRay', 'kDof', 'kDetail'].map((k) => [k, { value: 0 }])) })
  private mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mix)
  private scene = new THREE.Scene()
  private cam = new THREE.OrthographicCamera()
  /** Ma trận nhìn của khung trước, theo từng ống kính, để biết cảnh vừa trượt đi đâu. */
  private was = new WeakMap<THREE.Camera, { m: THREE.Matrix4; p: THREE.Vector3; q: THREE.Quaternion }>()
  private black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)
  private key = ''
  private v = new THREE.Vector3()
  constructor(private r: THREE.WebGLRenderer) { this.mesh.frustumCulled = false; this.scene.add(this.mesh); this.black.needsUpdate = true }

  private size(w: number, h: number, ms: number, bloom: boolean) {
    const k = `${w}|${h}|${ms}|${bloom}`; if (k === this.key) return
    this.key = k; this.free()
    const rt = (this.rt = new THREE.WebGLRenderTarget(w, h, { samples: ms, colorSpace: THREE.SRGBColorSpace, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }))
    // Cho vật liệu tô màu y như khi vẽ thẳng ra màn, nhờ vậy bật hậu kỳ không làm đổi màu cả game
    ;(rt as any).isXRRenderTarget = true
    // Ép cùng một định dạng, không thì khung nhiều mẫu và ảnh gộp lệch nhau, ra màn đen
    rt.texture.internalFormat = 'RGBA8'
    if (!bloom) return
    const type = this.r.extensions.has('EXT_color_buffer_float') || this.r.extensions.has('EXT_color_buffer_half_float')
      ? THREE.HalfFloatType : THREE.UnsignedByteType
    for (let i = 0, a = w, b = h; i < 4; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); const o = { depthBuffer: false, type }; this.mips.push(new THREE.WebGLRenderTarget(a, b, o)); if (i < 3) this.ups.push(new THREE.WebGLRenderTarget(a, b, o)) }
  }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.mesh.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam) }

  render(scene: THREE.Scene, cams: THREE.PerspectiveCamera[], rects: Rect[], W: number, H: number, dt: number, g: Gfx, ms: number, before?: (i: number) => void, sun: THREE.Vector3 | null = null, focus = 0) {
    const r = this.r, pr = r.getPixelRatio(), w = Math.max(2, Math.floor(W * pr)), h = Math.max(2, Math.floor(H * pr))
    this.size(w, h, Math.min(ms, r.capabilities.maxSamples), !!g.bloom)
    const rt = this.rt!, U = this.mix.uniforms, many = cams.length > 1, auto = r.info.autoReset
    r.info.autoReset = false; r.info.reset()
    cams.forEach((c, i) => {
      before?.(i); const v = rects[i]
      rt.viewport.set(v.x * pr, (H - v.y - v.h) * pr, v.w * pr, v.h * pr).round(); rt.scissor.copy(rt.viewport); rt.scissorTest = many
      r.setRenderTarget(rt); r.render(scene, c)
    })
    if (g.bloom) {
      let from: THREE.Texture = rt.texture, a = w, b = h
      this.mips.forEach((m, i) => { const u = this.down.uniforms; u.t.value = from; u.px.value.set(1 / a, 1 / b); u.cut.value = i ? 0 : g.detail ? -1 : 0.8; this.pass(this.down, m); from = m.texture; a = m.width; b = m.height })
      for (let i = 2; i >= 0; i--) { const u = this.up.uniforms, s = i === 2 ? this.mips[3] : this.ups[i + 1]; u.t.value = s.texture; u.u.value = this.mips[i].texture; u.px.value.set(1 / s.width, 1 / s.height); this.pass(this.up, this.ups[i]) }
    }
    U.t.value = rt.texture; U.d.value = rt.depthTexture; U.b.value = g.bloom ? this.ups[0].texture : this.black; U.px.value.set(1 / w, 1 / h); U.time.value = (U.time.value + dt) % 60
    U.kDetail.value = g.detail ? 1 : 0
    U.kFxaa.value = g.aa === 'fxaa' ? 1 : 0; U.kBloom.value = [0, 0.11, 0.21][g.bloom]; U.kAo.value = g.ao ? 1 : 0; U.kMir.value = g.mirror ? 1 : 0; U.kGrain.value = [0, 0.7, 1.4][g.grain]; U.kBright.value = g.bright; U.kRay.value = g.rays && sun ? 1 : 0; U.kDof.value = g.dof ? focus : 0
    r.setRenderTarget(null); r.setScissorTest(many)
    cams.forEach((c, i) => {
      const v = rects[i], y = H - v.y - v.h; r.setViewport(v.x, y, v.w, v.h); r.setScissor(v.x, y, v.w, v.h)
      U.box.value.set(v.x / W, y / H, v.w / W, v.h / H); U.P.value.copy(c.projectionMatrix); U.Q.value.copy(c.projectionMatrixInverse); U.nf.value.set(c.near, c.far)
      if (g.rays && sun) {
        // Mặt trời ở sau lưng hoặc quá lệch khung thì tắt dần
        const d = this.v.copy(sun).transformDirection(c.matrixWorldInverse), a = -d.z; this.v.set(d.x / Math.max(a, 1e-3) * c.projectionMatrix.elements[0], d.y / Math.max(a, 1e-3) * c.projectionMatrix.elements[5], 0)
        const off = Math.max(Math.abs(this.v.x), Math.abs(this.v.y)); U.sun.value.set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5, a <= 0.05 ? 0 : THREE.MathUtils.smoothstep(2.4 - off, 0, 1.2))
      }
      const cur = new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), p = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld), q = new THREE.Quaternion().setFromRotationMatrix(c.matrixWorld), old = this.was.get(c)
      // Máy quay nhảy sang chỗ khác thì đó là cắt cảnh, không phải chuyển động
      const ok = g.blur > 0 && dt > 0 && old && old.p.distanceTo(p) < 40 * dt + 0.5 && old.q.angleTo(q) < 0.5
      U.kBlur.value = ok ? [0, 0.35, 0.8][g.blur] * Math.min(1.5, 1 / 60 / dt) : 0
      if (ok) U.R.value.multiplyMatrices(old!.m, c.matrixWorld).multiply(c.projectionMatrixInverse)
      if (old) { old.m.copy(cur); old.p.copy(p); old.q.copy(q) } else this.was.set(c, { m: cur, p, q })
      this.pass(this.mix, null)
    })
    r.info.autoReset = auto
  }
  private free() { this.rt?.depthTexture?.dispose(); this.rt?.dispose(); for (const m of [...this.mips, ...this.ups]) m.dispose(); this.rt = null; this.mips = []; this.ups = [] }
  dispose() { this.free(); this.black.dispose(); for (const m of [this.down, this.up, this.mix]) m.dispose(); this.mesh.geometry.dispose() }
}
