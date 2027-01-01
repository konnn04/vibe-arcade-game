// Quay clip giới thiệu ngắn, không tiếng: node scripts/clips.mjs [game,game] → games/<id>/clip.mp4
// Máy tự chơi hết, nên thêm game mới chỉ cần chạy lại với tên game đó. Cần bản dựng có đủ game (LAB_BIN).
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { run, sleep } from './lab.mjs'
/** Cảnh đẹp nằm ở đâu: warm = số giây chơi trước khi quay, o = tuỳ chọn, bots = số máy, when = chạy tiếp tới lúc trạng thái s thoả điều kiện. Không ghi thì dùng mặc định. */
const AT = {
  survival: { warm: 2.5, bots: 0, o: { size: '100' } },
  fruit: { warm: 26, bots: 3, o: { bots: 'hard' } },
  duck: { warm: 14, bots: 3, o: { mode: 'duel' } },
  party: { warm: 60, o: { board: 'nui' }, when: "s.phase === 'board' && s.board.sub === 'aim' && s.board.aim.k !== 0" }, moba: { warm: 70, bots: 7 }, dungeon: { warm: 45 }, zombie: { warm: 40, o: { mission: '1' } }, net: { warm: 16, bots: 5, o: { sport: 'vol', team: '3', venue: '2' } }, hide: { warm: 32, bots: 7, o: { screen: 'all' } },
  bluff: { warm: 20 }, buckshot: { warm: 22 }, poker: { warm: 25 }, cook: { warm: 25 }, ball: { warm: 14 }, band: { warm: 12 }, kart: { warm: 8 }, fps: { warm: 25, bots: 7 }, goose: { warm: 30, bots: 7 }, wolf: { warm: 75, bots: 7 },
  tycoon: { warm: 150, o: { map: '24', rules: 'festival', speed: 'fast' } }, ludo: { warm: 60 }, tuong: { warm: 40 }, caro: { warm: 30 }, uno: { warm: 25 }, tienlen: { warm: 25 }, movers: { warm: 25 }, tower: { warm: 40 }, golf: { warm: 14 }, draw: { warm: 26, bots: 4, o: { mode: 'doan' } }, duo: { warm: 12, bots: 1 }, fight: { warm: 12, bots: 1 }, pool: { warm: 16, bots: 1 },
}
const SEC = 7, LANES = 3, only = process.argv[2]?.split(','), root = join(import.meta.dirname, '..'), work = join(root, 'artifacts/tmp/clips'), ids = readdirSync(join(root, 'games')).filter((g) => !only || only.includes(g))
mkdirSync(work, { recursive: true })
await Promise.all(Array.from({ length: Math.min(LANES, ids.length) }, (_, k) => run({ phones: 1, port: 19610 + k * 3 + (process.pid % 90) * 10, wide: [960, 540] }, async (l) => {
  while (ids.length) {
    const id = ids.shift(), c = AT[id] ?? {}, dir = join(work, id)
    try {
      await l.play(id, c.o ?? {}, c.bots ?? 3)
      await l.tv.evaluate((warm, when) => { const h = window.__host, g = h.game; g.setOnline?.(h.st.players[0].id, false); for (let i = 0; i < 60 * warm; i++) g.step(1 / 60); const ok = when && new Function('s', 'return ' + when); for (let i = 0; ok && i < 14400 && !ok(g.state); i++) g.step(1 / 60) }, c.warm ?? 12, c.when)
      await sleep(1200); rmSync(dir, { recursive: true, force: true }); mkdirSync(dir)
      const s = await l.tv.createCDPSession(), fr = []
      s.on('Page.screencastFrame', (f) => { const n = `${String(fr.length).padStart(4, '0')}.jpg`; writeFileSync(join(dir, n), Buffer.from(f.data, 'base64')); fr.push([n, f.metadata.timestamp]); s.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}) })
      await s.send('Page.startScreencast', { format: 'jpeg', quality: 88, everyNthFrame: 2 }); await sleep(SEC * 1000); await s.send('Page.stopScreencast'); await s.detach()
      writeFileSync(join(dir, 'l.txt'), fr.map(([n, t], i) => `file '${n}'\nduration ${((fr[i + 1]?.[1] ?? t + 0.04) - t).toFixed(4)}`).join('\n') + `\nfile '${fr.at(-1)[0]}'\n`)
      const out = join(root, 'games', id, 'clip.mp4')
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', join(dir, 'l.txt'), '-vf', 'fps=24,scale=560:-2:flags=lanczos', '-t', String(SEC), '-an', '-c:v', 'libx264', '-profile:v', 'main', '-crf', '27', '-maxrate', '800k', '-bufsize', '1600k', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out])
      rmSync(dir, { recursive: true }); console.log(id, fr.length, 'khung', Math.round(statSync(out).size / 1024), 'KB')
    } catch (e) { console.log(id, 'hỏng:', e.message.slice(0, 160)) }
  }
})))
process.exit()
