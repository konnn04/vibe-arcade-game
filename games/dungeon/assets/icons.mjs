// Chụp vũ khí từ dungeon.glb thành một tấm hình nhỏ cho điện thoại: node games/dungeon/assets/icons.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { join } from 'node:path'
const dir = import.meta.dirname, src = readFileSync(join(dir, '../guns.ts'), 'utf8'), ids = [...src.slice(src.indexOf('export const GUNS')).matchAll(/^\s+g\('(\w+)'/gm)].map((m) => m[1])
const b = readFileSync(join(dir, 'dungeon.glb')), n = b.readUInt32LE(12), J = JSON.parse(b.subarray(20, 20 + n)), B = b.subarray(28 + n)
const read = (i) => { const a = J.accessors[i], v = J.bufferViews[a.bufferView], w = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type], [T, s] = { 5120: ['readInt8', 1], 5121: ['readUInt8', 1], 5123: ['readUInt16LE', 2], 5125: ['readUInt32LE', 4], 5126: ['readFloatLE', 4] }[a.componentType], st = v.byteStride ?? w * s, o = []; for (let k = 0; k < a.count; k++) for (let j = 0; j < w; j++) o.push(B[T](v.byteOffset + k * st + j * s) / (a.normalized ? (s === 1 ? (a.componentType === 5120 ? 127 : 255) : 65535) : 1)); return o }
const S = 80, C = 8, R = Math.ceil(ids.length / C), W = S * C, H = S * R, K = 3, out = Buffer.alloc(W * H * 4)
ids.forEach((id, q) => {
  const p = J.meshes.find((m) => m.name === 'g_' + id).primitives[0], P = read(p.attributes.POSITION), N = read(p.attributes.NORMAL), c = read(p.attributes.COLOR_0), ix = read(p.indices), M = S * K, buf = new Float32Array(M * M * 4), z = new Float32Array(M * M).fill(-1e9)
  // Nhìn từ bên hông, chếch lên: trục nòng +z nằm ngang, hơi hếch
  const v = [], nn = []; for (let i = 0; i < P.length; i += 3) for (const [A, o] of [[P, v], [N, nn]]) { const x = A[i], y = A[i + 1], w = A[i + 2], a = 0.75, y1 = y * Math.cos(a) - x * Math.sin(a), d = y * Math.sin(a) + x * Math.cos(a), t = 0.45; o.push(w * Math.cos(t) - y1 * Math.sin(t), w * Math.sin(t) + y1 * Math.cos(t), d) }
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let i = 0; i < v.length; i += 3) { x0 = Math.min(x0, v[i]); x1 = Math.max(x1, v[i]); y0 = Math.min(y0, v[i + 1]); y1 = Math.max(y1, v[i + 1]) }
  const k = (M * 0.88) / Math.max(x1 - x0, y1 - y0, 0.4), X = (i) => (v[i * 3] - (x0 + x1) / 2) * k + M / 2, Y = (i) => M / 2 - (v[i * 3 + 1] - (y0 + y1) / 2) * k
  for (let t = 0; t < ix.length; t += 3) { const [a, e, f] = [ix[t], ix[t + 1], ix[t + 2]], ax = X(a), ay = Y(a), bx = X(e), by = Y(e), cx = X(f), cy = Y(f), D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(D) < 1e-6) continue
    for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy))); y <= Math.min(M - 1, Math.max(ay, by, cy)); y++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x <= Math.min(M - 1, Math.max(ax, bx, cx)); x++) { const u = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / D, w = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / D, r = 1 - u - w; if (u < -0.001 || w < -0.001 || r < -0.001) continue; const m = (A, s, j) => A[a * s + j] * r + A[e * s + j] * u + A[f * s + j] * w, d = m(v, 3, 2), i = y * M + x; if (d < z[i]) continue; z[i] = d; const l = 0.62 + 0.55 * Math.max(0, m(nn, 3, 0) * -0.3 + m(nn, 3, 1) * 0.75 + m(nn, 3, 2) * 0.55); for (let j = 0; j < 3; j++) buf[i * 4 + j] = m(c, 4, j) * l; buf[i * 4 + 3] = 1 } }
  // Viền đậm quanh hình cho dễ nhìn trên mọi nền
  const edge = new Uint8Array(M * M); for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) if (buf[(y * M + x) * 4 + 3]) for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) if (i * i + j * j < 26 && x + i >= 0 && y + j >= 0 && x + i < M && y + j < M) edge[(y + j) * M + x + i] = 1
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let r = 0, g = 0, l = 0, al = 0; for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const o = (y * K + j) * M + x * K + i, on = buf[o * 4 + 3]; if (on || edge[o]) { al++; r += on ? buf[o * 4] : 0.011; g += on ? buf[o * 4 + 1] : 0.0075; l += on ? buf[o * 4 + 2] : 0.03 } } const o = ((((q / C) | 0) * S + y) * W + (q % C) * S + x) * 4, f = (t) => Math.min(255, Math.round(255 * Math.min(1, t / (al || 1)) ** (1 / 2.2))); out[o] = f(r); out[o + 1] = f(g); out[o + 2] = f(l); out[o + 3] = Math.round((al / K / K) * 255) }
})
const crcT = Array.from({ length: 256 }, (_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xedb88320 ^ (i >>> 1) : i >>> 1; return i >>> 0 }), crc = (d) => { let r = ~0; for (const x of d) r = crcT[(r ^ x) & 255] ^ (r >>> 8); return ~r >>> 0 }
const chunk = (t, d) => { const o = Buffer.alloc(12 + d.length); o.writeUInt32BE(d.length); o.write(t, 4); d.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + d.length)), 8 + d.length); return o }
const raw = Buffer.alloc((W * 4 + 1) * H); for (let y = 0; y < H; y++) out.copy(raw, y * (W * 4 + 1) + 1, y * W * 4, (y + 1) * W * 4)
const h = Buffer.alloc(13); h.writeUInt32BE(W); h.writeUInt32BE(H, 4); h[8] = 8; h[9] = 6
writeFileSync(join(dir, 'guns.png'), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]))
console.log(ids.length, 'món', W, 'x', H)
