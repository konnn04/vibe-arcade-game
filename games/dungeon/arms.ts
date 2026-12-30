import { clamp, wrapAngle } from '@arcade/sdk'
import { FOE_ALL } from './foes'
import { at, T } from './gen'
import { GUNS, type Gun } from './guns'
import { BULS, endOf, spot, type BulName, type Pt } from './pat'
import type { Ally, DungeonSim, FO, HP, Proj, Shot } from './sim'
/** Mọi thứ phe mình bắn ra: vũ khí, chiêu, vật gọi ra; và đường bay của đạn hai phe. */
const { hypot, min, max, sin, cos, atan2, PI, abs, exp } = Math, TAU = PI * 2

/** Tự ngắm: con dễ trúng nhất, ưu tiên con đang bắn dở. Kéo nút thì chỉ hút nhẹ về phía con gần hướng kéo. */
export function aimAt(s: DungeonSim, h: HP, G: Gun, drag: number | null): { id: number; a: number } | null {
  let best: FO | null = null, top = 1e9; const far = G.k === 'beam' || G.k === 'lob' || G.k === 'hole' ? (G.reach ?? 9) + 2 : G.k === 'flame' ? 6.5 : 15, sp = G.sp ?? 0
  for (const f of s.foes) {
    if (f.hp <= 0 || f.born > 0.3 || f.mad > 0) continue
    const dx = f.x - h.x, dy = f.y - h.y, d = hypot(dx, dy) - f.D.r; if (d > far) continue
    const off = drag === null ? 0 : abs(wrapAngle(atan2(dy, dx) - drag)); if (drag !== null && off > 0.32) continue
    if (!G.ghost && !s.sees(h.x, h.y, f.x, f.y)) continue
    const v = d + off * 12 + (f.hide > 0 ? 8 : 0) - (f.id === h.tgt ? 2 : 0) - (f.st === 1 ? 0.8 : 0) - (f.D.guard ? -1.5 : 0); if (v < top) { top = v; best = f }
  }
  if (!best) {
    // Hết quái thì nhắm thùng gần nhất cho đỡ phải tự kéo
    if (drag === null && h.fire && s.active < 0) for (let i = 0, d0 = 5; i < s.brk.length; i++) if (s.brk[i]) { const b = s.F.brk[i], d = hypot(b.x - h.x, b.y - h.y); if (d < d0 && s.F.rooms[b.r].i === b.r) { d0 = d; top = atan2(b.y - h.y, b.x - h.x) } }
    return top < 9 ? { id: 0, a: top } : null
  }
  const lead = sp > 4 ? min(0.45, hypot(best.x - h.x, best.y - h.y) / sp) * 0.75 : 0
  return { id: best.id, a: atan2(best.y + best.sy * lead - h.y, best.x + best.sx * lead - h.x) }
}
/** Tâm nòng, để đạn không bay ra từ giữa bụng. */
const muzzle = (s: DungeonSim, h: HP, a: number, l = 0.55) => { const x = h.x + cos(a) * l, y = h.y + sin(a) * l; return s.stop(x, y, 1) ? { x: h.x, y: h.y } : { x, y } }

/** Vung tay: quái trong hình quạt trúng đòn, đạn quái bị chém rụng. */
export function melee(s: DungeonSim, h: HP, a: number, arc: number, reach: number, d: number, push: number, crit: number) {
  const wide = s.has(h, 'chem'); if (wide) { arc *= 1.25; reach *= 1.25 } let n = 0
  for (const f of [...s.foes]) { const dx = f.x - h.x, dy = f.y - h.y, l = hypot(dx, dy); if (l < reach + f.D.r && (l < f.D.r + 0.5 || abs(wrapAngle(atan2(dy, dx) - a)) < arc / 2 + f.D.r / max(l, 0.6)) && s.sees(h.x, h.y, f.x, f.y)) { s.harm(f, d, { who: h, push, a: atan2(dy, dx), crit }); n++ } }
  s.wipe(h.x, h.y, reach + 0.35, h, arc + 0.3, a, wide)
  for (const r of [0.7, reach * 0.75]) for (const o of [-0.3, 0, 0.3]) s.breakAt(h.x + cos(a + o * arc) * r, h.y + sin(a + o * arc) * r, 0.35, h)
  return n
}
const near = (s: DungeonSim, x: number, y: number, r: number, skip?: Set<number>) => { let b: FO | null = null, d = r; for (const f of s.foes) if (f.hp > 0 && f.born < 0.3 && !f.mad && !skip?.has(f.id)) { const l = hypot(f.x - x, f.y - y); if (l < d) { d = l; b = f } } return b }

/** Bắn một phát. m: hệ số sát thương, a: hướng, c: mức gồng 0..1. */
export function fire(s: DungeonSim, h: HP, G: Gun, m: number, a: number, c: number) {
  const g = GUNS.indexOf(G), d = G.d * m, big = s.has(h, 'gong') ? 1.25 : 1, p = muzzle(s, h, a), pierce = (G.pierce ?? 0) + (s.has(h, 'xuyen') ? 1 : 0), bounce = (G.bounce ?? 0) + (s.has(h, 'nay') ? 1 : 0), crit = G.crit ?? 0, boom = G.boom ?? 0, el = G.el ?? '', jit = G.jit ?? 0, own = h.i
  const say = (x?: unknown) => s.say('fire', h, g, x ?? h.i)
  const vol = (b: BulName, n: number, arc: number, ang = a, o: Partial<Shot> = {}) => s.vol(b, p.x, p.y, ang, n, arc, G.sp ?? 18, G.life ?? 0.7, 0, own, d, { who: h, pierce, bounce, crit, el, push: G.push ?? 1.2, acc: G.acc ?? 0, w: G.w ?? 0, jit, grow: G.grow ?? 0, split: G.split ?? 0, ghost: !!G.ghost, boom, ...o })
  const goal = () => { const t = s.foes.find((f) => f.id === h.tgt), L = G.reach ?? 7; if (t) { const l = hypot(t.x - h.x, t.y - h.y), k = min(1, L / l); return { x: h.x + (t.x - h.x) * k, y: h.y + (t.y - h.y) * k } } const l = min(L * 0.75, s.ray(h.x, h.y, a, L)); return { x: h.x + cos(a) * l, y: h.y + sin(a) * l } }
  h.x += 0; h.combo = h.at < 1.2 ? h.combo + 1 : 0
  if (G.kick && G.kick > 0.7) s.slide(h, -cos(a) * G.kick * 0.07, -sin(a) * G.kick * 0.07, 0.36)
  switch (G.k) {
    case 'shot': {
      if (G.id === 'may') { h.heat = min(1, h.heat + 0.07); vol(G.b!, 1, 0, a + (s.r() - 0.5) * 2 * jit * (0.35 + h.heat), { jit: 0 }) }
      else if (G.id === 'no') for (let i = 0; i < 3; i++) vol('bolt', 7, G.arc!, a, { t: s.t + i * 0.11, split: 0 })
      else if (G.id === 'phan') { const t = goal(); vol('chalk', 6, G.arc!, a + PI, { w: atan2(t.y - p.y, t.x - p.x), acc: max(0.5, hypot(t.x - p.x, t.y - p.y)) }) }
      else vol(G.b!, G.n ?? 1, G.arc ?? 0, (G.n ?? 1) < 2 && jit ? a + (s.r() - 0.5) * 2 * jit : a, (G.n ?? 1) < 2 ? { jit: 0 } : {})
      say(); break
    }
    case 'charge': { const k = 0.35 + 0.65 * c, full = c >= 0.98; vol(G.b!, 1, 0, a, { d: d * k * (full ? 1.45 * big : 1), sp: G.sp! * (0.6 + 0.4 * c), pierce: full ? pierce + 6 : pierce > 6 ? 1 : pierce, crit: full ? 0.3 : 0, push: 2 + c * 4 }); say(); break }
    case 'flame': { h.heat = (h.heat + 0.13) % TAU; if (G.n) vol('flame', G.n, G.arc!, a + sin(h.heat * 3) * 0.12); else vol('flame', 1, 0, a + (s.r() - 0.5) * 2 * jit, { jit: 0 }); say(); break }
    case 'beam': {
      const L = min(G.reach!, s.ray(h.x, h.y, a, G.reach!)); let hit: FO | null = null, far = L
      for (const f of s.foes) { const dx = f.x - h.x, dy = f.y - h.y, q = dx * cos(a) + dy * sin(a), e = abs(-dx * sin(a) + dy * cos(a)); if (q > 0 && q < far + f.D.r && e < f.D.r + 0.12 && f.hp > 0) { hit = f; far = max(0.6, q - f.D.r * 0.5) } }
      h.heat = hit && h.lx === hit.id ? min(1, h.heat + 0.06) : 0; h.lx = hit?.id ?? 0
      if (hit) s.harm(hit, d * (1 + h.heat * G.grow!), { who: h, el: h.heat > 0.35 ? 'fire' : '' })
      else s.breakAt(h.x + cos(a) * (L + 0.3), h.y + sin(a) * (L + 0.3), 0.3, h)
      s.ev.push('beam', { x: h.x, y: h.y, a: [h.i, Math.round(a * 100) / 100, Math.round(far * 10) / 10, Math.round(h.heat * 10) / 10], b: 0 }); break
    }
    case 'rail': {
      const L = s.ray(h.x, h.y, a, G.reach!)
      for (const f of [...s.foes]) { const dx = f.x - h.x, dy = f.y - h.y, q = dx * cos(a) + dy * sin(a), e = abs(-dx * sin(a) + dy * cos(a)); if (q > 0 && q < L + f.D.r && e < f.D.r + 0.28) s.harm(f, d, { who: h, crit, push: 5, a }) }
      for (let q = 1; q < L; q += 0.8) s.breakAt(h.x + cos(a) * q, h.y + sin(a) * q, 0.2, h)
      s.ev.push('rail', { x: h.x, y: h.y, a: Math.round(a * 100) / 100, b: Math.round(L * 10) / 10 }); say(); break
    }
    case 'home': {
      const K = { bong: 0, ongm: 1, phao: 2, ca: 3 }[G.id] ?? 0, n = G.id === 'ongm' ? 2 : 1
      for (let i = 0; i < n; i++) s.proj(K, p.x, p.y, a + (s.r() - 0.5) * (K === 1 ? 1.6 : K === 0 ? 0.7 : 0.12), h, d, { sp: G.sp! * (K === 0 ? 0.8 + s.r() * 0.5 : 1), turn: G.w!, life: G.life!, boom, el, pierce, r: K === 3 ? 0.6 : K === 0 ? 0.42 : 0.28 }); say(); break
    }
    case 'lob': {
      const t = goal(), n = G.n ?? 1, K = { khoai: 7, mam: 8, vit: 9, coi: 10 }[G.id] ?? 7
      for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 1.5, tx = t.x - sin(a) * o + (n > 1 ? cos(a) * (i % 2) * 0.8 : 0), ty = t.y + cos(a) * o, l = hypot(tx - p.x, ty - p.y); s.proj(K, p.x, p.y, atan2(ty - p.y, tx - p.x), h, d, { sp: l, tx, ty, life: 0.32 + l * 0.045 + i * 0.09, boom, el, bounce: G.bounce ?? 0 }) }
      say(); break
    }
    case 'boomer': s.proj(6, p.x, p.y, a, h, d, { sp: G.sp!, life: 1.3, r: 0.5, pierce: 99, tx: G.reach! }); say(); break
    case 'top': s.proj(11, p.x, p.y, a, h, d, { sp: G.sp!, life: G.life!, r: 0.55, pierce: 99, bounce: 99, h: 0.1 }); say(); break
    case 'mine': { const mine = s.projs.filter((q) => q.k === 12 && q.who === h); if (mine.length > 7) mine[0].t = 99; s.proj(12, h.x, h.y, a, h, d, { sp: 0, life: 25, boom, h: 0.1 }); say(); break }
    case 'chain': {
      const skip = new Set<number>(), rain = G.id === 'mua'; let x = p.x, y = p.y, n = G.n!, k = 1; const pts = [x, y]
      if (rain) { const l = s.foes.filter((f) => f.hp > 0 && f.born < 0.3 && hypot(f.x - h.x, f.y - h.y) < G.reach!).slice(0, n); for (const f of l) { s.ev.push('bolt', { x: f.x, y: f.y }); s.harm(f, d, { who: h, el, push: 3, a }) } say(); break }
      for (; n > 0; n--) { let f: FO | null = null; if (!skip.size) f = s.foes.find((q) => q.id === h.tgt && q.hp > 0 && hypot(q.x - x, q.y - y) < G.reach!) ?? null; f ??= near(s, x, y, skip.size ? 5 : G.reach! * 0.8, skip); if (!f) break; skip.add(f.id); x = f.x; y = f.y; pts.push(x, y); s.harm(f, d * k, { who: h, el }); k *= 0.85 }
      if (pts.length < 4) pts.push(p.x + cos(a) * 3, p.y + sin(a) * 3)
      s.ev.push('chain', { x: h.x, y: h.y, a: pts.map((q) => Math.round(q * 10) / 10), b: h.i }); break
    }
    case 'sweep': {
      const third = G.id === 'kiem' && h.combo % 3 === 2, tre = G.id === 'gay', reach = G.reach! + (tre ? min(2.6, h.heat * G.grow!) : 0), n = melee(s, h, a, (G.arc ?? 2) * (third ? 1.6 : 1), reach * (third ? 1.2 : 1), d * (third ? 1.6 : 1), G.push ?? 4, crit)
      if (tre) h.heat = n ? min(12, h.heat + n) : max(0, h.heat - 1.5)
      if (G.b) vol(G.b, G.id === 'guom' ? 3 : 1, G.id === 'guom' ? 0.5 : 0, a, { d: d * 0.6, el: G.id === 'guom' ? 'wet' : '' })
      s.say('swing', h, g, [h.i, Math.round(a * 100) / 100, third ? 1 : h.combo % 2, Math.round(reach * 10) / 10]); break
    }
    case 'thrust': { const L = G.reach! * (s.has(h, 'chem') ? 1.25 : 1); for (const f of [...s.foes]) { const dx = f.x - h.x, dy = f.y - h.y, q = dx * cos(a) + dy * sin(a), e = abs(-dx * sin(a) + dy * cos(a)); if (q > -0.3 && q < L + f.D.r && e < f.D.r + 0.45 && s.sees(h.x, h.y, f.x, f.y)) s.harm(f, d, { who: h, crit, push: G.push, a }) } s.wipe(h.x, h.y, L, h, 0.5, a, s.has(h, 'chem')); for (const q of [1, 2, 3]) s.breakAt(h.x + cos(a) * q, h.y + sin(a) * q, 0.4, h); s.say('swing', h, g, [h.i, Math.round(a * 100) / 100, 2, L]); break }
    case 'slam': { const k = G.chg ? 0.55 + 0.95 * c * big : 1, r = boom * (G.chg ? 0.8 + 0.4 * c : 1), L = min(G.reach! * 0.75, s.ray(h.x, h.y, a, G.reach!)), x = h.x + cos(a) * L, y = h.y + sin(a) * L; s.wipe(x, y, r, h); s.boom(x, y, r, d * k, h, '', G.push); for (const f of s.foes) if (!f.D.boss && hypot(f.x - x, f.y - y) < r + f.D.r) f.stun = max(f.stun, G.id === 'ghe' ? 0.7 : c * 0.8); s.say('swing', h, g, [h.i, Math.round(a * 100) / 100, 3, L]); break }
    case 'pulse': { const r = G.reach!; for (const f of [...s.foes]) if (hypot(f.x - h.x, f.y - h.y) < r + f.D.r) s.harm(f, d, { who: h, push: G.push, a: atan2(f.y - h.y, f.x - h.x), blast: true }); s.wipe(h.x, h.y, r + 0.4, h); s.breakAt(h.x, h.y, r, h); if (G.n) s.vol('paw', h.x, h.y, a, G.n, TAU * (1 - 1 / G.n), G.sp!, G.life!, 0, own, d * 0.6, { who: h, pierce }); s.ev.push('pulse', { x: h.x, y: h.y, a: r, b: h.i }); say(); break }
    case 'wind': { const r = G.reach!; for (const f of [...s.foes]) { const dx = f.x - h.x, dy = f.y - h.y, l = hypot(dx, dy); if (l < r + f.D.r && abs(wrapAngle(atan2(dy, dx) - a)) < G.arc! / 2 + 0.15) { s.harm(f, d, { who: h, push: G.push! * (1.2 - l / r / 2), a }); if (G.grow && !f.D.boss) f.stun = max(f.stun, 0.35) } } s.wipe(h.x, h.y, r, h, G.arc! + 0.2, a, !G.grow); s.ev.push('wind', { x: h.x, y: h.y, a: Math.round(a * 100) / 100, b: [r, G.arc, G.grow ? 1 : 0] }); say(); break }
    case 'hole': { const t = goal(); s.proj(16, p.x, p.y, a, h, d, { sp: hypot(t.x - p.x, t.y - p.y), tx: t.x, ty: t.y, life: 0.45, boom }); say(); break }
    case 'summon': {
      const mul = s.has(h, 'bay') ? 1.4 : 1, more = s.set(h, 'ban') ? 1.5 : 1, put = (k: number, n: number, o: Partial<Ally> = {}) => { const mine = s.allies.filter((q) => q.k === k && q.who === h); while (mine.length + n > (k === 0 ? 4 : k === 1 ? 2 : 3)) { const q = mine.shift(); if (!q) break; q.life = 0 } for (let i = 0; i < n; i++) { const q = s.clear(h.x + cos(a) * 1.1, h.y + sin(a) * 1.1, 0.5); s.allies.push({ id: s.id(), k, x: q.x, y: q.y, a, who: h, t: (i * TAU) / 3, life: G.life! * mul, hp: 9, d: d * mul * more, cd: 0.2, tgt: 0, ...o }) } }
      if (G.id === 'ga') put(0, 1); else if (G.id === 'den') put(1, 1); else if (G.id === 'dieu') put(2, 1, { t0: s.allies.filter((q) => q.k === 2 && q.who === h).length * 2.1 }); else put(3, 3); say(); break
    }
  }
}

/** Chiêu của mười hai con thú, mỗi con hai kiểu. */
export function cast(s: DungeonSim, h: HP) {
  const m = (s.has(h, 'manh') ? 1.5 : 1) * s.power(h) * s.scale() ** 0.85, a = h.a, L = hypot(h.mx, h.my), run = L > 0.2 ? atan2(h.my, h.mx) : a, long = s.has(h, 'manh') ? 1.35 : 1, id = h.k * 2 + h.v
  s.say('cast', h, id, [h.i, Math.round(a * 100) / 100])
  switch (id) {
    case 0: h.hide = 3 * long; h.amb = true; s.allies.push({ id: s.id(), k: 6, x: h.x, y: h.y, a, who: h, t: 0, life: 3.5 * long, hp: 6, d: 26 * m, cd: 0, tgt: 0 }); break
    case 1: h.dash = 0.24; h.dashA = h.aimOk && L < 0.2 ? a : run; h.dashHit = new Set(); break
    case 2: s.zone(7, h.x, h.y, 2.8, 7 * long, h); break
    case 3: { const z = s.zone(13, h.x, h.y, 3.1, 4 * long, h); z.d = 8 * m; break }
    case 4: for (let i = 0; i < 9; i++) s.proj(5, h.x, h.y, (i / 9) * TAU, h, 8 * m, { sp: 11, turn: 7, life: 2.2, el: 'fire', r: 0.32 }); break
    case 5: { const z = s.zone(5, h.x, h.y, 3.1, 5 * long, h); z.d = 10 * m; z.el = 'fire'; z.w = 1; break }
    case 6: h.air = 0.95; for (let i = 0; i < 12; i++) { const t = near(s, h.x + (s.r() - 0.5) * 12, h.y + (s.r() - 0.5) * 9, 5), x = t && i % 3 ? t.x + (s.r() - 0.5) : h.x + (s.r() - 0.5) * 9, y = t && i % 3 ? t.y + (s.r() - 0.5) : h.y + (s.r() - 0.5) * 7; const z = s.zone(12, x, y, 1.3, 0.3 + i * 0.055, h); z.w = 1; z.go = () => s.boom(x, y, 1.3, 15 * m, h, '', 3) } break
    case 7: s.proj(15, h.x, h.y, a, h, 12 * m, { sp: 8, turn: 5, life: 2.6 * long, boom: 1.8, pierce: 99, h: 0.2, r: 0.4 }); break
    case 8: s.wipe(h.x, h.y, 6.5, h); for (const f of [...s.foes]) { const l = hypot(f.x - h.x, f.y - h.y); if (l < 6) { f.stun = max(f.stun, f.D.boss ? 0.4 : 1.8 * long); if (f.st === 1) { f.st = 0; for (const z of f.zz) z.T = 0 } s.harm(f, 10 * m, { who: h, push: 7, a: atan2(f.y - h.y, f.x - h.x) }) } } break
    case 9: for (let i = 0; i < 3; i++) { const q = s.clear(h.x, h.y, 1); s.allies.push({ id: s.id(), k: 4, x: q.x, y: q.y, a, who: h, t: i, life: 9 * long * (s.has(h, 'bay') ? 1.4 : 1), hp: 9, d: 7 * m * (s.set(h, 'ban') ? 1.5 : 1), cd: 0.3, tgt: 0 }) } break
    case 10: h.dash = 0.42; h.dashA = h.aimOk && L < 0.2 ? a : run; h.dashHit = new Set(); break
    case 11: h.ar = min(h.ma, h.ar + 3); s.wipe(h.x, h.y, 4, h); s.boom(h.x, h.y, 5, 18 * m, h, '', 5); for (const f of s.foes) if (hypot(f.x - h.x, f.y - h.y) < 5.4) f.stun = max(f.stun, f.D.boss ? 0.4 : 2 * long); break
    case 12: s.wipe(h.x, h.y, 8, h, 1, a); for (let i = 0; i < 3; i++) s.vol('water', h.x, h.y, a, 10, 0.7, 19, 0.5, 0, h.i, 3.4 * m, { who: h, el: 'wet', push: 7, jit: 0.1, t: s.t + i * 0.1, pierce: 2 }); break
    case 13: s.zone(8, h.x, h.y, 4.8, 6.5 * long, h); break
    case 14: h.rage = 5 * long; break
    case 15: for (const f of s.foes) { f.mark = 6 * long; if (!f.D.boss) { f.stun = max(f.stun, 0.5); const q = atan2(h.y - f.y, h.x - f.x); f.vx += cos(q) * 5; f.vy += sin(q) * 5 } } break
    case 16: for (let i = 0; i < 4; i++) { const q = a + PI / 4 + (i * TAU) / 4, l = min(2.4, s.ray(h.x, h.y, q, 2.4) - 0.3); s.proj(12, h.x + cos(q) * l, h.y + sin(q) * l, q, h, 26 * m, { sp: 0, life: 20 * long, boom: 1.8, h: 0.1 }) } break
    case 17: h.hide = 2 * long; h.ar = min(h.ma, h.ar + 2); h.dash = 0.42; h.dashA = L < 0.2 ? a : run; h.dashHit = new Set(); break
    case 18: h.dash = 0.72; h.dashA = h.aimOk && L < 0.2 ? a : run; h.dashHit = new Set(); break
    case 19: s.wipe(h.x, h.y, 4.4, h); s.boom(h.x, h.y, 4.2, 22 * m, h, '', 10); s.vol('spark', h.x, h.y, a, 16, TAU * (15 / 16), 13, 0.7, 0, h.i, 8 * m, { who: h, pierce: 1 }); for (const o of s.hs) if (!o.st && hypot(o.x - h.x, o.y - h.y) < 5.5) o.ar = min(o.ma, o.ar + 3); break
    case 20: h.spin = 3 * long; h.spinT = 0; h.spinD = 10 * m; break
    case 21: s.vol('paw', h.x, h.y, a, 12, TAU * (11 / 12), 12, 1.6 * long, 0, h.i, 11 * m, { who: h, pierce: 2, bounce: 3, push: 3 }); break
    case 22: for (let i = 0; i < 3; i++) { const q = s.clear(h.x + cos(a + i * 2.1), h.y + sin(a + i * 2.1), 0.5); s.allies.push({ id: s.id(), k: 0, x: q.x, y: q.y, a, who: h, t: i, life: 9 * long * (s.has(h, 'bay') ? 1.4 : 1), hp: 9, d: 7 * m * (s.set(h, 'ban') ? 1.5 : 1), cd: 0.3, tgt: 0 }) } break
    case 23: s.wipe(h.x, h.y, 7, h); for (const f of [...s.foes]) if (hypot(f.x - h.x, f.y - h.y) < 6.5) s.harm(f, 16 * m, { who: h, el: 'fire', push: 6, a: atan2(f.y - h.y, f.x - h.x) }); for (const o of s.hs) if (!o.st && hypot(o.x - h.x, o.y - h.y) < 7) o.en = min(o.me, o.en + 35); s.ev.push('pulse', { x: h.x, y: h.y, a: 6.5, b: h.i }); break
  }
}

const O: Pt = { x: 0, y: 0, a: 0, q: 0 }, Q: Pt = { x: 0, y: 0, a: 0, q: 0 }
/** Đường bay của mọi viên đạn, và các vật tự đuổi. */
export function stepShots(s: DungeonSim, dt: number) {
  const t = s.t
  for (const v of s.shots) {
    if (v.life <= 0 || t < v.t) continue
    const B = BULS[v.b], all = v.n >= 30 ? 0x3fffffff : (1 << v.n) - 1, foe = v.team === 1
    if (v.mask === all) { v.life = -1; continue }
    for (let i = 0; i < v.n; i++) {
      const bit = 1 << i; if (v.mask & bit || !spot(v, i, t, O)) continue
      const r = B.r
      // Tường, thùng, vách nứt
      if (!v.ghost && s.stop(O.x, O.y, 1)) {
        const k = s.brkAt[at(O.x, O.y)]; if (k >= 0) s.crack(k, v.who); else if (!foe && s.F.t[at(O.x, O.y)] === T.crack) s.breakAt(O.x, O.y, 0.3, v.who)
        v.mask |= bit
        if (v.boom && !foe) s.boom(O.x, O.y, v.boom, v.d, v.who, v.el)
        else if (v.bounce > 0 && !foe && spot(v, i, t - dt, Q)) { const hx = s.stop(O.x, Q.y, 1), hy = s.stop(Q.x, O.y, 1); let a = O.a; if (hx) a = PI - a; if (hy) a = -a; if (!hx && !hy) a += PI; const left = v.life - O.q; if (left > 0.08) { const n = s.vol('pea', Q.x, Q.y, a, 1, 0, v.sp, left, 0, v.own, v.d * (1 + v.grow), { ...v, id: s.id(), b: v.b, x: Q.x, y: Q.y, t, n: 1, a, arc: 0, gap: 0, life: left, mask: 0, jit: 0, bounce: v.bounce - 1, d: v.d * (1 + v.grow), hits: null, acc: 0 }); if (v.acc) n.life = 0.18 } }
        continue
      }
      if (foe) {
        const f = { v, i, x: O.x, y: O.y, vx: 0, vy: 0 }; if (spot(v, i, t + 0.05, Q)) { f.vx = (Q.x - O.x) / 0.05; f.vy = (Q.y - O.y) / 0.05 } s.fb.push(f)
        for (const h of s.hs) {
          if (h.st) continue; const l = hypot(h.x - O.x, h.y - O.y)
          if (l < r + 0.24) { if (h.roll > 0 || h.dash > 0 || h.air > 0) continue; if (s.hurt(h, v.d)) { if (v.slow) h.slow = 1.6; v.mask |= bit } else if (h.inv > 0) v.mask |= bit; break }
          else if (l < r + 0.85 && s.has(h, 'luot') && !h.got.has('v' + v.id + '.' + i)) { h.got.add('v' + v.id + '.' + i); h.en = min(h.me, h.en + 2); h.cd = max(0.01, h.cd - 0.15); s.say('graze', h) }
        }
        for (const a of s.allies) if (a.k === 6 && hypot(a.x - O.x, a.y - O.y) < 0.5) { v.mask |= bit; a.hp-- }
        continue
      }
      for (const f of s.foes) {
        if (f.hp <= 0 || f.born > 0.3 || (f.mad > 0 && v.who) || hypot(f.x - O.x, f.y - O.y) > r + f.D.r) continue
        let hs = (v.hits ??= new Map()).get(i); if (hs?.has(f.id)) continue; if (!hs) v.hits.set(i, (hs = new Set<number>())); hs.add(f.id)
        s.harm(f, v.d, { who: v.who, el: v.el, crit: v.crit, push: v.push, a: O.a })
        if (BULS[v.b].s === 7 && !f.D.boss && s.r() < 0.3) f.mad = 4
        if (v.split > 0) s.vol('shard', O.x, O.y, O.a, v.split, 1.6, 15, 0.45, 0, v.own, v.d * 0.45, { who: v.who, hits: new Map(Array.from({ length: v.split }, (_, q) => [q, new Set<number>([f.id])] as const)) })
        if (hs.size > v.pierce) { v.mask |= bit; if (v.boom) s.boom(O.x, O.y, v.boom, v.d, v.who, v.el); break }
      }
      if (!(v.mask & bit) && !foe) for (const p of s.projs) if (p.team && p.hp > 0 && hypot(p.x - O.x, p.y - O.y) < r + 0.4) { p.hp -= v.d; if (!v.pierce) v.mask |= bit }
    }
  }
  if (s.shots.length) s.shots = s.shots.filter((v) => v.life > 0 && t < endOf(v))
  for (const p of s.projs) proj(s, p, dt)
  if (s.projs.length) s.projs = s.projs.filter((p) => p.hp > 0)
}
function proj(s: DungeonSim, p: Proj, dt: number) {
  p.t += dt; const h = p.who, done = (x = p.x, y = p.y) => { p.hp = 0; if (p.boom) s.boom(x, y, p.boom, p.d, h, p.el); else s.say('puff', p, p.k) }
  // Ném vồng: khoai, hũ, vịt, đạn cối, chum
  if ((p.k >= 7 && p.k <= 10) || p.k === 16) {
    const k = min(1, p.t / p.life); p.x = p.sx + (p.tx - p.sx) * k; p.y = p.sy + (p.ty - p.sy) * k; p.h = 0.6 + sin(k * PI) * (p.k === 10 ? 3.6 : 1.9) - 0.4 * k; p.a += dt * 3
    if (k < 1) return
    if (p.k === 16) { p.hp = 0; const z = s.zone(9, p.x, p.y, p.boom, 1.6, h); z.go = () => s.boom(z.x, z.y, p.boom, p.d, h, '', 9); return }
    if (p.k === 9 && p.bounce > 0) { p.bounce--; const f = near(s, p.x, p.y, 6), a = f ? atan2(f.y - p.y, f.x - p.x) : s.r() * TAU, l = min(2.6, s.ray(p.x, p.y, a, 2.6)); s.say('quack', p); if (near(s, p.x, p.y, 1.1)) { done(); return } p.sx = p.x; p.sy = p.y; p.tx = p.x + cos(a) * l; p.ty = p.y + sin(a) * l; p.t = 0; p.life = 0.42; return }
    done(); if (p.k === 7) { const z = s.zone(15, p.x, p.y, p.boom * 0.8, 2.6, h); z.d = 6 * s.scale() ** 0.8; z.el = 'fire' } if (p.k === 8) { const z = s.zone(6, p.x, p.y, p.boom, 5, h); z.d = p.d * 0.5; z.el = 'bane' } return
  }
  if (p.k === 12) { if (p.t > p.life || (p.t > 0.5 && near(s, p.x, p.y, 1.35))) { s.vol('spike', p.x, p.y, 0, 12, TAU * (11 / 12), 14, 0.45, 0, h!.i, p.d * 0.55, { who: h, pierce: 1 }); done() } return }
  if (p.k === 6) {
    const back = p.t > (p.tx * 0.95) / p.sp; if (back && h) { p.a = atan2(h.y - p.y, h.x - p.x); if (!p.sx) { p.sx = 1; p.hits.clear() } if (hypot(h.x - p.x, h.y - p.y) < 0.6) { p.hp = 0; h.cool = min(h.cool, 0.08); return } } else p.sx = 0
    const v = back ? p.sp * 1.1 : p.sp * (1 - 0.55 * ((p.t * p.sp) / p.tx) ** 2); p.x += cos(p.a) * v * dt; p.y += sin(p.a) * v * dt; if (!back && s.stop(p.x, p.y, 1)) p.t = 9; if (p.t > 12) p.hp = 0
  } else {
    if (p.t > p.life) { if (p.team || p.k === 1 || p.k === 4 || p.k === 5 || p.k === 11 || p.k === 3) { p.hp = 0; s.say('puff', p, p.k) } else done(); return }
    const team = p.team === 1
    if (p.turn) { let g: { x: number; y: number } | null = null; if (team) { let d = 99; for (const q of s.hs) if (!q.st && !q.hide) { const l = hypot(q.x - p.x, q.y - p.y); if (l < d) { d = l; g = q } } } else if (p.k !== 3 || p.t > 0.12) g = near(s, p.x, p.y, 10, p.pierce < 90 ? p.hits : undefined); if (g) { const q = wrapAngle(atan2(g.y - p.y, g.x - p.x) - p.a); p.a = wrapAngle(p.a + clamp(q, -p.turn * dt, p.turn * dt)) } else if (p.k === 1) p.a += (s.r() - 0.5) * 6 * dt }
    if (p.k === 0) p.sp += (2.6 - p.sp) * (1 - exp(-1.2 * dt))
    const dx = cos(p.a) * p.sp * dt, dy = sin(p.a) * p.sp * dt
    if (p.k === 11) { const bx = s.hit(p.x + dx, p.y, 0.35), by = s.hit(p.x, p.y + dy, 0.35); if (bx) p.a = PI - p.a; if (by) p.a = -p.a; if (bx || by) { s.say('knock', p); s.breakAt(p.x, p.y, 0.8, h) } else { p.x += dx; p.y += dy } }
    else { p.x += dx; p.y += dy; if (s.stop(p.x, p.y, 1)) { const k = s.brkAt[at(p.x, p.y)]; if (k >= 0 && !team) s.crack(k, h); if (p.k === 15) { p.a += PI; p.x -= dx * 2; p.y -= dy * 2 } else { p.x -= dx; p.y -= dy; if (p.k === 0) p.a += 2.4; else { done(); return } } } }
  }
  if (p.k === 15) { if ((p.v += dt) > 0.3) { p.v = 0; s.boom(p.x, p.y, p.boom, p.d, h, '', 4) } return }
  if (p.k === 13) { for (const q of s.hs) if (!q.st && hypot(q.x - p.x, q.y - p.y) < 0.55 && !q.roll && s.hurt(q, p.d)) { p.hp = 0; break } s.fb.push({ v: ORB(p), i: 0, x: p.x, y: p.y, vx: cos(p.a) * p.sp, vy: sin(p.a) * p.sp }); return }
  if (p.k === 11 && (p.v += dt) > 0.32) { p.v = 0; p.hits.clear() }
  for (const f of [...s.foes]) if (f.hp > 0 && f.born < 0.3 && !p.hits.has(f.id) && !f.mad && hypot(f.x - p.x, f.y - p.y) < p.r + f.D.r) { p.hits.add(f.id); if (p.boom && p.k !== 6) { done(); return } s.harm(f, p.d, { who: h, el: p.el, push: p.k === 11 ? 5 : 2.5, a: p.a, crit: p.k === 6 ? 0.12 : 0 }); if (p.hits.size > p.pierce && p.pierce < 90) { p.hp = 0; s.say('puff', p, p.k); return } }
}
/** Khối đuổi của trùm cũng tính là đạn để né và chém. */
const orbV = { mask: 0 } as Shot, ORB = (p: Proj) => (p.hp > 0 ? { ...orbV } : orbV)

export function stepAllies(s: DungeonSim, dt: number) {
  for (const q of s.allies) {
    q.t += dt; q.life -= dt; q.cd -= dt; const h = q.who
    if (q.life <= 0 || q.hp <= 0) { q.life = 0; if (q.k === 6) s.boom(q.x, q.y, 2.4, q.d, h, '', 8); else if (q.k === 3 && !h.st && h.hp < h.mh && s.r() < 0.34) { h.hp++; s.say('sip', h) } else s.say('puff', q, 20); continue }
    if (q.k === 6 || q.k === 7) continue
    if (hypot(q.x - h.x, q.y - h.y) > 16) { q.x = h.x; q.y = h.y }
    const f = near(s, q.k === 5 ? h.x : q.x, q.k === 5 ? h.y : q.y, 11)
    if (q.k === 1) { q.a += dt * 2.4; if (f && q.cd <= 0) { q.cd = 0.2; s.vol('rainbow', q.x, q.y, q.a, 4, TAU * 0.75, 11, 0.8, 0, h.i, q.d * 0.7, { who: h }) } continue }
    if (q.k === 2) { const R = 2.2, a = s.t * 3.4 + (q.t0 ?? 0); q.x = h.x + cos(a) * R; q.y = h.y + sin(a) * R; q.a = a + PI / 2; s.wipe(q.x, q.y, 0.75, h); if (q.cd <= 0) { let hit = false; for (const o of [...s.foes]) if (o.hp > 0 && hypot(o.x - q.x, o.y - q.y) < o.D.r + 0.8) { s.harm(o, q.d, { who: h, push: 3, a: a }); hit = true } if (hit) q.cd = 0.25 } continue }
    if (q.k === 5) { const a = h.i + s.t * 0.8, gx = h.x + cos(a) * 1.3, gy = h.y + sin(a) * 1.1, k = 1 - exp(-5 * dt); q.x += (gx - q.x) * k; q.y += (gy - q.y) * k; if (f) { q.a = atan2(f.y - q.y, f.x - q.x); if (q.cd <= 0 && s.sees(q.x, q.y, f.x, f.y)) { q.cd = 0.55; s.vol('pea', q.x, q.y, q.a, 1, 0, 17, 0.8, 0, h.i, (4 + s.depth * 1.3) * (s.has(h, 'bay') ? 1.4 : 1) * (s.set(h, 'ban') ? 1.5 : 1), { who: h }) } } continue }
    // Gà, cơm nắm, cún: chạy theo quái mà mổ
    const g = f ?? h, d = hypot(g.x - q.x, g.y - q.y), stop = f ? f.D.r + 0.45 : 1.6; if (d > 0.01) q.a = atan2(g.y - q.y, g.x - q.x)
    if (d > stop) { const v = (q.k === 0 ? 7.5 : q.k === 4 ? 6.8 : 5.4) * dt; if (s.slide(q, cos(q.a) * v, sin(q.a) * v, 0.25)) s.slide(q, cos(q.a + 1.2) * v, sin(q.a + 1.2) * v, 0.25) }
    else if (f && q.cd <= 0) { q.cd = q.k === 0 ? 0.34 : 0.5; s.harm(f, q.d, { who: h, push: 2, a: q.a, crit: 0.1 }); s.say('peck', q, q.k) }
  }
  s.allies = s.allies.filter((q) => q.life > 0)
}
void FOE_ALL; void max
