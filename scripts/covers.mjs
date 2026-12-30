// Chụp ảnh bìa ngay trong game với góc máy riêng: node scripts/covers.mjs [game,game] → games/<id>/cover.webp
// Máy tự chơi tới lúc đẹp rồi dừng lại, ống kính được đặt theo nhân vật hoặc xoay quanh chỗ game đang nhìn. Cần bản lab (node scripts/build.mjs lab).
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { run, sleep } from './lab.mjs'
const root = join(import.meta.dirname, '..')
/**
 * warm, o, bots, when: như scripts/clips.mjs. h: số thứ tự nhân vật cần chụp (nhiều số thì lấy điểm giữa), không ghi thì xoay quanh tâm hình.
 * az, el: góc ngang, góc cao (độ); d: khoảng cách (lần chiều cao nhân vật, hoặc lần khoảng cách máy gốc); up: nâng điểm nhìn; h còn nhận 'cap', 'all'; abs: đo góc theo thế giới, cam: theo máy quay gốc; at: biểu thức theo trạng thái game (s, g) trả về [x, y, z, cỡ, hướng]; head: game chỉ có đầu thú; side, ahead: dời điểm nhìn; fov: góc ống kính.
 */
const SHOTS = JSON.parse(readFileSync(join(import.meta.dirname, 'covers.json'), 'utf8'))
const only = process.argv[2]?.startsWith('--') ? null : process.argv[2]?.split(','), probe = process.argv.includes('--probe'), draft = process.argv.includes('--draft')
const ids = readdirSync(join(root, 'games')).filter((g) => SHOTS[g] !== null && (!only || only.includes(g)))
await Promise.all(Array.from({ length: Math.min(2, ids.length) }, (_, k) => run({ phones: 1, port: 21610 + k * 3 + (process.pid % 90) * 10, wide: [960, 600] }, async (l) => {
  while (ids.length) {
    const id = ids.shift(), c = SHOTS[id] ?? {}
    try {
      await l.play(id, c.o ?? {}, c.bots ?? 3)
      await l.tv.evaluate((warm, when) => { const h = window.__host, g = h.game; g.setOnline?.(h.st.players[0].id, false); for (let i = 0; i < 60 * warm; i++) g.step(1 / 60); const ok = when && new Function('s', 'g', 'return ' + when); for (let i = 0; ok && i < 14400 && !ok(g.state, g); i++) g.step(1 / 60) }, c.warm ?? 12, c.when)
      await sleep(c.settle ?? 900)
      const info = await l.tv.evaluate((c, probe) => {
        const st = window.__stage; if (!st) return 'không có cảnh 3D'
        window.__host.game.step = () => {}; if (c.run) new Function('st', 'g', c.run)(st, window.__host.game)
        if (!document.getElementById('bia')) { const s = document.createElement('style'); s.id = 'bia'; s.textContent = 'canvas.bia{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:99999!important}'; document.head.append(s) }
        const heroes = []; st.scene.traverseVisible((o) => { if (o.name === (c.head ? 'head' : 'hero')) heroes.push(o) })
        const spot = c.at && new Function('s', 'g', 'return ' + c.at)(window.__host.game.state, window.__host.game)
        const R = Math.PI / 180, real = st.render.bind(st); let done = false, V
        st.render = (cams, _r, dt, before) => {
          const cam = cams[0]; before?.(0); cam.updateMatrixWorld(); V ??= cam.position.constructor
          const at = new V(), dir = cam.getWorldDirection(new V()), eye = cam.getWorldPosition(new V()); let yaw = Math.atan2(-dir.x, -dir.z), size = 1
          if (spot) { at.set(spot[0], spot[1], spot[2]); size = spot[3] ?? 1; if (spot[4] !== undefined) yaw = spot[4]; else if (c.abs) yaw = 0 } else if (c.h !== undefined && heroes.length) {
            const pos = heroes.map((h) => h.getWorldPosition(new V())), p = new V(); let ix = [c.h].flat()
            // cap: hai nhân vật đứng gần nhau nhất, nhìn ngang
            if (c.h === 'cap') { let near = 1e9; pos.forEach((a, i) => pos.forEach((b, j) => { const d = a.distanceTo(b); if (j > i && d > .6 && d < near) { near = d; ix = [i, j] } })) } else if (c.h === 'all') ix = heroes.map((_, i) => i)
            const list = ix.map((i) => heroes[i]).filter(Boolean); if (!list.length) list.push(heroes[0]); for (const h of list) { h.getWorldPosition(p); at.addScaledVector(p, 1 / list.length) }
            const f = new V(0, 0, 1).transformDirection(list[0].matrixWorld); if (c.h === 'cap') { const [a, b] = ix.map((i) => pos[i]); let q = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2; if (Math.sin(q) * dir.x + Math.cos(q) * dir.z > 0) q += Math.PI; yaw = q } else if (!c.cam) yaw = c.abs ? 0 : Math.atan2(f.x, f.z); size = 1.7 * list[0].getWorldScale(p).y; at.y += size * (c.up ?? .55)
          } else { const t = dir.y < -.05 ? Math.min(400, (eye.y - (c.y ?? 0)) / -dir.y) : 14; at.copy(eye).addScaledVector(dir, t); size = t; at.y += (c.up ?? 0) * t }
          at.x += (Math.cos(yaw) * (c.side ?? 0) + Math.sin(yaw) * (c.ahead ?? 0)) * size; at.z += (-Math.sin(yaw) * (c.side ?? 0) + Math.cos(yaw) * (c.ahead ?? 0)) * size
          const a = yaw + (c.az ?? 0) * R, e = (c.el ?? 14) * R, d = size * (c.d ?? (c.h !== undefined || spot ? 2.6 : .7)), o = cam.clone()
          if (o.isPerspectiveCamera) { o.fov = c.fov ?? 38; o.aspect = st.W / st.H; o.zoom = 1; o.near = Math.min(o.near, .1) } else o.zoom *= 1 / (c.d ?? 1)
          o.position.set(at.x + Math.sin(a) * Math.cos(e) * d, at.y + Math.sin(e) * d, at.z + Math.cos(a) * Math.cos(e) * d); o.up.set(0, 1, 0); o.lookAt(at); if (c.roll) o.rotateZ(c.roll * R)
          o.updateProjectionMatrix(); o.updateMatrixWorld()
          // Bảng tên và vạch đánh dấu không hợp với ảnh bìa
          st.scene.traverse((q) => { if (q.isSprite && Math.abs(q.scale.x / q.scale.y - 4) < .1) q.visible = false })
          const r = st.renderer; r.setScissorTest(false); r.setViewport(0, 0, st.W, st.H); r.render(st.scene, o); st.renderer.domElement.classList.add('bia'); done = true
        }
        st.el.querySelectorAll('.g-hud').forEach((e) => (e.style.display = 'none')); void real; void done
        const p = heroes.map((h) => { const e = h.matrixWorld.elements; return [e[12], e[13], e[14], Math.atan2(e[8], e[10])].map((v) => Math.round(v * 10) / 10).join(',') })
        return probe ? p.join(' | ') : heroes.length + ' nhân vật'
      }, c, probe)
      await sleep(500); await l.shot(l.tv, 'bia-' + id)
      if (!draft) execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(root, 'artifacts/tmp', `bia-${id}.jpg`), '-vf', 'scale=640:400:flags=lanczos', '-c:v', 'libwebp', '-quality', '82', join(root, 'games', id, 'cover.webp')])
      console.log(id, info, draft ? '' : Math.round(statSync(join(root, 'games', id, 'cover.webp')).size / 1024) + ' KB'); await l.tv.evaluate(() => { delete window.__stage })
    } catch (e) { console.log(id, 'hỏng:', e.message.slice(0, 160)) }
  }
})))
process.exit()
