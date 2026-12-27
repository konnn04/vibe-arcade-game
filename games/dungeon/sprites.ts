import * as THREE from 'three'
import { BULS, spot, unpack, VN, type Pt, type Vol } from './pat'
/** Đạn, dấu trên đất và thanh máu: mỗi thứ một lần vẽ cho cả trăm cái, hình vẽ bằng công thức nên sắc nét ở mọi cỡ. */
const C = new THREE.Color(), COL = BULS.map((b) => new THREE.Color(b.c)), COMMON = '\n#include <colorspace_fragment>\n'
class Batch {
  mesh: THREE.Mesh; n = 0; private g = new THREE.InstancedBufferGeometry(); a: Float32Array; b: Float32Array; c: Float32Array
  constructor(public max: number, plane: THREE.BufferGeometry, vs: string, fs: string, o: Partial<THREE.ShaderMaterialParameters>, order: number) {
    this.g.index = plane.index; this.g.setAttribute('position', plane.attributes.position); this.a = new Float32Array(max * 4); this.b = new Float32Array(max * 4); this.c = new Float32Array(max * 4)
    for (const [k, v] of [['A', this.a], ['B', this.b], ['D', this.c]] as const) this.g.setAttribute(k, new THREE.InstancedBufferAttribute(v, 4).setUsage(THREE.DynamicDrawUsage))
    this.mesh = new THREE.Mesh(this.g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: vs, fragmentShader: fs, ...o })); this.mesh.frustumCulled = false; this.mesh.renderOrder = order
  }
  put(a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number) { if (this.n >= this.max) return; const o = this.n++ * 4, { a: A, b: B, c: D } = this; A[o] = a; A[o + 1] = b; A[o + 2] = c; A[o + 3] = d; B[o] = e; B[o + 1] = f; B[o + 2] = g; B[o + 3] = h; D[o] = i; D[o + 1] = j; D[o + 2] = k; D[o + 3] = l }
  flush(t: number) { this.g.instanceCount = this.n; for (const k of ['A', 'B', 'D']) { const q = this.g.attributes[k] as THREE.InstancedBufferAttribute; q.clearUpdateRanges(); q.addUpdateRange(0, this.n * 4); q.needsUpdate = true } (this.mesh.material as THREE.ShaderMaterial).uniforms.t.value = t; this.mesh.visible = this.n > 0; this.n = 0 }
  dispose() { this.g.dispose(); (this.mesh.material as THREE.Material).dispose() }
}

const O: Pt = { x: 0, y: 0, a: 0, q: 0 }, U = {} as Vol
/** A: chỗ và góc; B: cỡ, kéo dài, hình, mờ; D: màu và xoay. */
export class Bullets extends Batch {
  constructor(max: number) {
    super(max, new THREE.PlaneGeometry(2, 2), `attribute vec4 A,B,D; varying vec2 u; varying vec4 vD; varying vec3 vB; uniform float t;
      void main(){ vec4 p=modelViewMatrix*vec4(A.xyz,1.); vec2 d=(modelViewMatrix*vec4(cos(A.w),0.,sin(A.w),0.)).xy; float l=length(d); d=l>.01?d/l:vec2(1.,0.); vec2 q=position.xy*vec2(B.y,1.); p.xy+=(d*q.x+vec2(-d.y,d.x)*q.y)*B.x*.5*1.25; p.z+=.6; u=position.xy*1.25; vD=D; vB=vec3(B.y,B.z,B.w); gl_Position=projectionMatrix*p; }`,
      `varying vec2 u; varying vec4 vD; varying vec3 vB; uniform float t;
      float shp(vec2 p,int s){
        if(s==1){ p.x*=1.; return max(abs(p.y)*2.1+max(0.,p.x)*.75, abs(p.x)); }
        if(s==2) return abs(p.x)+abs(p.y)*1.25;
        if(s==3){ float a=atan(p.y,p.x)+t*4.; return length(p)*(1.18+.32*cos(a*5.)); }
        if(s==4){ float o=length(p-vec2(-.35,0.))/1.3, i=length(p-vec2(-.78,0.))/1.22; return max(o, 1.9-i*1.15); }
        if(s==5){ p.x+=.12; float w=.2*sin(p.x*9.-t*24.)*(1.-smoothstep(-1.,.4,p.x)); return length(vec2(p.x*(p.x<0.?.85:1.15),(p.y+w)*(p.x<0.?1.35+-p.x*.9:1.1))); }
        if(s==6) return abs(p.x)*.92+abs(p.y)*(1.3+abs(p.x)*1.4);
        if(s==7){ float a=length((p-vec2(-.35,-.35))*vec2(1.6,2.)); float b=max(abs(p.x-.08)*9.,abs(p.y-.2)*1.6); float c=max(abs(p.x-.3)*3.2,abs(p.y-.72)*5.); return min(a,min(b,c)); }
        if(s==8){ float r=length(p-vec2(-1.1,0.)); float a=abs(atan(p.y,p.x+1.1)); return max(abs(r-1.75)*4.2, a*1.35); }
        return length(p); }
      void main(){ int s=int(vB.y+.5); bool foe=s>9; if(foe) s-=10; float d=shp(u,s), aa=fwidth(d)+.02; vec3 c; float a;
        if(foe){ a=1.-smoothstep(1.-aa,1.,d); vec3 rim=vD.rgb; c=mix(vec3(1.),mix(vec3(1.,.93,.96),rim,.35),smoothstep(.3,.5,d)); c=mix(c,rim,smoothstep(.46,.6,d)); c=mix(c,rim*.16,smoothstep(.8,.88,d)); }
        else if(s==5){ float k=1.-smoothstep(.1,1.,d); a=k*.95; c=mix(vD.rgb,vec3(1.,.95,.7),smoothstep(.35,.95,k)); }
        else if(s==8){ a=(1.-smoothstep(.35,1.,d))*.85; c=mix(vD.rgb,vec3(1.),smoothstep(.6,0.,d)); }
        else { a=1.-smoothstep(.86,1.,d); c=mix(vec3(1.),vD.rgb,smoothstep(.05,.55,d)); c=mix(c,vD.rgb*.42,smoothstep(.7,.92,d)); }
        a*=vB.z; if(a<.01) discard; gl_FragColor=vec4(c,a); ${COMMON} }`, { depthTest: true, toneMapped: false }, 8)
  }
  add(x: number, y: number, z: number, a: number, b: number, k = 1) { const B = BULS[b], c = COL[b]; this.put(x, y, z, a, B.z * k, B.l, B.s, 1, c.r, c.g, c.b, 0) }
  dot(x: number, y: number, z: number, size: number, c: THREE.Color, al = 1, a = 0, l = 1, s = 0) { this.put(x, y, z, a, size, l, s, al, c.r, c.g, c.b, 0) }
  /** Vẽ mọi loạt đạn ở giờ t. see: bỏ viên ngoài tầm nhìn. warp: dời loạt của mình về đúng nòng súng đang thấy. */
  volleys(v: number[], t: number, see: (x: number, y: number) => boolean, warp?: (v: Vol) => { x: number; y: number } | null) {
    for (let i = 0; i < v.length; i += VN) { unpack(v, i, U); const w = warp?.(U); for (let k = 0; k < U.n; k++) if (!(U.mask & (1 << k)) && spot(U, k, t, O) && see(O.x, O.y)) { const age = BULS[U.b].s === 5 ? 0.55 + O.q * 1.5 : O.q < 0.05 ? 0.5 + O.q * 10 : 1, left = U.life - O.q; let dx = 0, dy = 0; if (w) { const f = max0(1 - O.q / 0.25); dx = w.x * f; dy = w.y * f } this.add(O.x + dx, 0.62, O.y + dy, O.a, U.b, age * (left < 0.08 ? left / 0.08 : 1)) } }
  }
}
const max0 = (v: number) => (v > 0 ? v : 0)

/** Dấu phẳng trên đất. A: chỗ, bán kính, góc; B: nửa bề ngang hoặc cung, tiến độ, loại, cao; D: màu và độ đậm. Loại: xem fs. */
export class Decals extends Batch {
  constructor(max: number, over = false) {
    super(max, new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), `attribute vec4 A,B,D; varying vec2 u; varying vec4 vB,vD; varying float R; uniform float t;
      void main(){ vec2 p=position.xz; float k=B.z; bool line=k==1.||k==10.||k==23.; float c=cos(A.w),s=sin(A.w); vec2 q; if(line){ float w=B.x+.35; q=vec2((p.x*.5+.5)*(A.z+.3),p.y*w); u=vec2(q.x,q.y); } else { q=p*(A.z*1.12+.05); u=q/A.z; }
        vB=B; vD=D; R=A.z; gl_Position=projectionMatrix*viewMatrix*vec4(A.x+q.x*c-q.y*s,B.w,A.y+q.x*s+q.y*c,1.); }`,
      `varying vec2 u; varying vec4 vB,vD; varying float R; uniform float t; const float P=3.14159;
      float h2(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5); } float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
      void main(){ int k=int(vB.z+.5); vec3 c=vD.rgb; float a=0.,r=length(u),p=vB.y,e=.1/max(R,.3),an=atan(u.y,u.x);
        if(k==0){ float fill=smoothstep(p,p-.04,r)*.34, rim=smoothstep(1.-e*1.6,1.-e,r)*smoothstep(1.03,1.,r); a=fill+rim*.95+smoothstep(1.,.97,r)*.16; }
        else if(k==1){ float w=vB.x,y=abs(u.y); float in_=smoothstep(w,w-.05,y)*step(0.,u.x)*step(u.x,R); a=in_*(.16+.3*step(u.x,R*p))+in_*smoothstep(w-.12,w-.05,y)*.8; }
        else if(k==2){ float w=vB.x*.5,q=abs(an); float in_=smoothstep(w,w-.04,q)*smoothstep(1.,.98,r); a=in_*(.18+.32*step(r,p))+in_*max(smoothstep(w-.1,w-.05,q)*step(.12,r),smoothstep(1.-e*1.6,1.-e,r))*.8; }
        else if(k==3){ float q=fract(an/P*3.+t*.6); a=(smoothstep(1.,.96,r)*smoothstep(.78,.84,r)*step(.35,q)+smoothstep(.75*p,.7*p,r)*.35+smoothstep(.12,.05,min(abs(u.x),abs(u.y)))*step(r,.5)*.8); }
        else if(k==4||k==15){ float n=ns(u*3.*max(1.,R)+vec2(t*.9,-t*1.4))+.5*ns(u*7.*max(1.,R)-vec2(t,t*2.)); float b=1.-smoothstep(.55,1.,r+n*.22); a=b*.9; c=mix(c,vec3(1.,.92,.5),smoothstep(.75,1.15,n)*b); }
        else if(k==5){ float n=ns(vec2(an*3.,t*4.+r*3.)); a=smoothstep(1.,.93,r)*smoothstep(.55,.85,r+n*.12)*(.6+n*.5)+smoothstep(1.,.9,r)*.12; c=mix(c,vec3(1.,.9,.5),n*.6); }
        else if(k==6){ float n=ns(u*4.*max(1.,R*.6)+t*.3); a=(1.-smoothstep(.75,.98,r+n*.12))*(.5+n*.3); c=mix(c,c*1.7,step(.68,n)); }
        else if(k==7){ float n=smoothstep(.82,.86,sin(u.x*17.)*sin(u.y*17.)); a=smoothstep(1.,.97,r)*(.2+.14*sin(t*3.)*(1.-r)+n*.35)+smoothstep(.92,.95,r)*smoothstep(1.,.98,r)*.8; }
        else if(k==8){ float q=fract(length(fract(u*3.*max(1.,R*.4))-.5)*2.-t*1.6+h2(floor(u*3.*max(1.,R*.4)))); a=smoothstep(1.,.9,r)*(.18+.4*smoothstep(.85,1.,q)); }
        else if(k==9){ float s=sin(an*3.+8.*log(r+.05)+t*9.); a=smoothstep(1.,.6,r)*(.45+.4*s)+smoothstep(.35,.2,r); c=mix(c,vec3(.02,0.,.06),smoothstep(.45,.15,r)); }
        else if(k==10){ float w=vB.x*(.85+.12*sin(t*50.)),y=abs(u.y); float core=smoothstep(w*.55,w*.3,y); a=(smoothstep(w+.18,w*.4,y)*.75+core)*step(0.,u.x)*smoothstep(R+.1,R-.1,u.x); c=mix(c,vec3(1.),core); }
        else if(k==11){ a=smoothstep(1.,.97,r)*(.25+.12*sin(t*8.))+smoothstep(.86,.9,r)*smoothstep(1.,.98,r)*(.6+.4*step(.5,fract(an/P*6.+t))); }
        else if(k==13){ a=smoothstep(1.,.98,r)*(.12+.5*smoothstep(.75,1.,r)+.12*step(.93,fract(r*4.-t))); }
        else if(k==20){ float w=.22*(1.-p)+.02; float q=.25+.75*(1.-pow(1.-p,3.)); a=smoothstep(q-w,q,r)*smoothstep(q+.03,q,r)*(1.-p); }
        else if(k==21){ a=(1.-smoothstep(.2,1.,r))*(1.-p); }
        else if(k==22){ float w=vB.x*.5, q=an/max(w,.01), sw=mix(-1.2,1.3,min(1.,p*1.7)); float tr=smoothstep(sw-1.5,sw,q)*smoothstep(sw+.05,sw,q); a=smoothstep(1.,.95,r)*smoothstep(.42,.9,r)*tr*(1.-smoothstep(.55,1.,p))*step(abs(q),1.); c=mix(c,vec3(1.),smoothstep(.84,.96,r)); }
        else if(k==23){ float n=(ns(vec2(u.x*2.5,floor(t*30.)))-.5)*.5*min(1.,min(u.x,R-u.x)*2.),y=abs(u.y-n); float core=smoothstep(.09,.02,y); a=(smoothstep(.32,.0,y)*.6+core)*step(0.,u.x)*step(u.x,R)*(1.-p); c=mix(c,vec3(1.),core); }
        else if(k==24){ a=smoothstep(1.,.2,r)*(.55+.2*sin(t*4.))+smoothstep(.8,.86,r)*smoothstep(.96,.92,r)*.9; }
        else if(k==25){ a=(1.-smoothstep(.1,1.,r))*.45; c=vec3(0.); }
        else if(k==26){ float q=smoothstep(1.,.94,r)*smoothstep(.72,.8,r); a=q*(.25+.75*step((an+P)/(2.*P),p)); }
        else if(k==27){ a=smoothstep(1.,.93,r)*smoothstep(.74,.8,r)*.95; }
        else if(k==28){ float s=sin(an*2.+6.*r-t*3.); a=smoothstep(1.,.85,r)*(.35+.3*s+.35*smoothstep(.5,0.,r)); c=mix(c,vec3(1.),smoothstep(.4,0.,r)*.8); }
        else if(k==29){ a=smoothstep(1.,.98,r)*smoothstep(1.-e*1.4,1.-e*.6,r)*(.45+.55*step(.5,fract(an/P*5.-t*.8))); }
        else a=smoothstep(1.,.9,r);
        a*=vD.a; if(a<.01) discard; gl_FragColor=vec4(c,min(a,1.)); ${COMMON} }`, { depthTest: !over, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide }, over ? 7 : 1)
  }
  add(k: number, x: number, y: number, r: number, c: THREE.ColorRepresentation, al = 1, p = 0, a = 0, w = 0, h = 0.04) { C.set(c); this.put(x, y, r, a, w, p, k, h, C.r, C.g, C.b, al) }
}
/** Thanh máu nổi trên đầu. A: chỗ, dài; B: phần còn, phần khiên. */
export class Bars extends Batch {
  constructor(max: number) {
    super(max, new THREE.PlaneGeometry(2, 2), `attribute vec4 A,B,D; varying vec2 u; varying vec4 vB,vD; void main(){ vec4 p=viewMatrix*vec4(A.xyz,1.); p.xy+=position.xy*vec2(A.w*.5,.075); u=position.xy; vB=vec4(B.x,A.w,B.z,B.w); vD=D; gl_Position=projectionMatrix*p; }`,
      `varying vec2 u; varying vec4 vB,vD; void main(){ float x=u.x*.5+.5; vec3 c=vec3(.07,.05,.12); vec2 q=vec2((1.-abs(u.x))*vB.y*.5,(1.-abs(u.y))*.075); if(min(q.x,q.y)>.018){ float w=.018/vB.y; float k=(x-w)/(1.-2.*w); c=k<vB.x?vD.rgb*(u.y>0.2?1.25:1.):vec3(.2,.17,.28); } gl_FragColor=vec4(c,vD.a); ${COMMON} }`, { depthTest: false, toneMapped: false }, 9)
  }
  add(x: number, h: number, y: number, w: number, k: number, c: THREE.Color, al = 1) { this.put(x, h, y, w, k, 0, 0, 0, c.r, c.g, c.b, al) }
}
