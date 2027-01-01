// Chơi thử toàn trình. Chạy hết: node scripts/e2e.mjs   Chạy riêng: node scripts/e2e.mjs flow tilt
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { run, sleep } from './lab.mjs'

/** Tua nhanh luật chơi trên màn hình chính tới khi hết trận. */
const finish = (l, max = 1800) => l.tv.evaluate((m) => { const h = window.__host; for (const p of h.st.players) if (!p.bot) h.game.setOnline(p.id, false); for (let t = 0; t < m && h.st.phase === 'playing'; t += 1 / 60) h.game.step(1 / 60); return h.st.phase }, max)
const has = (p, text) => p.waitForFunction((t) => document.body.innerText.includes(t), { timeout: 15000 }, text)

/** Đợi trạng thái đạt điều kiện. Máy không có GPU chạy chậm hơn nhiều nên không đếm giây cố định. */
const reach = async (l, ok, why, ms = 25000) => { let v; for (const t = Date.now(); Date.now() - t < ms; await sleep(60)) { v = (await l.st()).state; if (v && ok(v)) return v } assert.fail(`${why}: ${JSON.stringify(v)?.slice(0, 300)}`) }

// Máy đặt tiếng Anh: không được sót chữ Việt nào, kể cả nhãn cho trình đọc màn hình
const english = (games) => async (l) => {
    const left = new Set()
    const scan = async (where) => {
      // Tên riêng của người chơi và cầu thủ máy (Tẹt scores!) giữ nguyên ở mọi thứ tiếng
      const names = [...await l.tv.evaluate(() => window.__host.st.players.map((p) => p.name).sort((a, b) => b.length - a.length)), 'Cu Tỏi', 'Còi', 'Sún', 'Tẹt', 'Ròm', 'Mập', 'Xoăn', 'Lùn', 'Hí', 'Tí', 'Bơ', 'Mây']
      for (const [n, p] of [['tv', l.tv], ['phone1', l.pads[0]], ['phone2', l.pads[1]]]) {
        const all = await p.evaluate(() => [...document.body.innerText.split('\n'), ...[...document.querySelectorAll('[aria-label],[placeholder]')].flatMap((e) => [e.getAttribute('aria-label') ?? '', e.getAttribute('placeholder') ?? ''])])
        for (let t of all) { for (const x of names) t = t.split(x).join(''); t = t.replace('Tiếng Việt', ''); if (/[à-ỹđ]/i.test(t)) left.add(`${where} ${n}: ${t.trim()}`) }
      }
    }
    await scan('lobby'); await l.shot(l.tv, 'en-lobby'); await l.shot(l.pads[0], 'en-phone')
    for (const g of games) {
      // Game cầm dọc mà để máy ngang thì chỉ thấy lời nhắc xoay máy
      const tall = ['buckshot', 'pool', 'uno', 'tienlen', 'xidach', 'ludo', 'tycoon', 'tuong', 'caro', 'bluff', 'poker', 'golf'].includes(g)
      for (const p of l.pads) await p.setViewport({ ...(tall ? { width: 390, height: 844 } : { width: 844, height: 390 }), isMobile: true, hasTouch: true })
      await l.nav('lobby'); await l.nav('game', g); await sleep(300); await scan(g + ' mở'); await l.until('menu'); await sleep(400); await scan(g + ' menu'); await sleep(1500); await l.shot(l.tv, 'en-' + g + '-menu')
      await l.play(g, g === 'zombie' ? { mode: 'surv', waves: '3' } : g === 'golf' ? { holes: '3' } : {}, g === 'duo' ? 0 : 2)
      for (let i = 0; i < (g === 'buckshot' ? 14 : 6); i++) { await sleep(900); await scan(g) }
      await l.shot(l.tv, 'en-' + g); await l.shot(l.pads[0], 'en-' + g + '-phone')
      await l.nav('pause'); await sleep(300); await scan(g + ' dừng'); await l.nav('resume')
      await finish(l); await sleep(500); await scan(g + ' kết quả')
    }
    // Hai máy hai ngôn ngữ trong cùng phòng
    await l.nav('lobby'); await l.click(l.pads[1], 'Tiếng Việt'); await has(l.pads[1], 'Trưởng phòng mở game.'); await has(l.pads[0], 'Choose a game')
    assert.deepEqual([...left], [])
}
/** Mỗi game chơi hết một trận, bảng kết quả hiện đúng trên điện thoại. */
const full = (list) => async (l) => {
  for (const [g, o] of list) { await l.play(g, o, g === 'duo' ? 0 : 2); await sleep(600); assert.equal(await finish(l), 'results', g); const { m, a = [] } = [(await l.st()).result.title].map((t) => (typeof t === 'string' ? { m: t } : t))[0]; const title = m.replace(/\{(\d)\}/g, (_, i) => a[i].m ?? a[i]); await has(l.pads[1], title); console.log(g, '→', title) }
}

const S = {
  // Trưởng phòng điều khiển mọi thứ từ điện thoại
  flow: [18700, 2, async (l) => {
    const [a, b] = l.pads
    await l.click(a, 'Xem tất cả'); await l.click(a, 'Đua Kart'); await a.waitForSelector('.gs-intro .big'); await a.evaluate(() => document.querySelector('.gs-intro .big').click()); await l.until('menu'); await has(b, 'Sẵn sàng'); await l.click(a, 'Đường đua'); await l.click(a, 'Phố Đêm'); await l.click(b, 'Sẵn sàng'); await l.click(a, 'Bắt đầu')
    await l.until('playing'); for (const p of l.pads) await l.click(p, 'Xong'); await a.waitForSelector('.kc')
    const x0 = (await reach(l, (v) => v.karts[0].sp > 3, 'xe phải tự chạy sau khi đếm ngược')).karts[0]
    await l.press(a, 'Rẽ trái', true)
    await reach(l, (v) => v.karts[0].st < -0.5 && v.karts[0].h !== x0.h, 'giữ rẽ trái phải bẻ lái sang trái')
    await l.press(a, 'Rẽ trái', false)
    await reach(l, (v) => Math.abs(v.karts[0].st) < 0.1, 'nhả nút phải thẳng lái')
    await a.click('.menu-btn'); await l.until('paused'); await has(b, 'Chờ trưởng phòng')
    const t0 = (await l.st()).state.t; await sleep(500); assert.equal((await l.st()).state.t, t0, 'tạm dừng thì đồng hồ phải đứng')
    await l.click(a, 'Chơi tiếp'); await l.until('playing')
    assert.equal(await finish(l), 'results'); await has(b, 'về nhất'); await l.shot(l.tv, 'e2e-ketqua')
    await l.click(a, 'Chơi lại'); await l.until('playing')
    // Người thứ 5 vào chế độ TV thì phải được báo rõ
    for (const i of [2, 3, 4]) l.pads.push(await l.addPhone(i))
    await has(l.pads[4], 'Trận đang diễn ra')
    await l.nav('menu'); await l.nav('start', 'now'); assert.deepEqual((await l.st()).note.a, [4], 'phải báo giới hạn 4 người')
    await l.nav('option', { id: 'display', value: 'phone' }); await l.nav('start', 'now'); await l.until('playing')
    await l.pads[4].waitForSelector('.k-vp.pad', { timeout: 60000 })
  }],
  reconnect: [18720, 2, async (l) => {
    const [a, b] = l.pads
    await l.play('zombie', { mode: 'surv', cam: 'shared' }, 0)
    const id = await l.tv.evaluate(() => window.__host.st.players[0].id)
    // Tải lại trang giữa trận: vẫn là người đó
    await a.reload(); await has(l.tv, 'mất kết nối')
    await a.waitForSelector('#nm'); await l.click(a, 'Vào chơi'); await a.waitForSelector('.zc'); await a.waitForSelector('.zc-hp')
    assert.equal(await l.tv.evaluate(() => window.__host.st.players.find((p) => p.name === 'Tí').id), id)
    await l.stick(a, 'Di chuyển', 1, 0); await reach(l, (v) => v.heroes[0].mv > 2, 'vào lại phải điều khiển được ngay'); await l.stick(a, 'Di chuyển', null)
    // Màn hình thứ hai xem được cùng trận
    const tv2 = await l.ctxOf('tv2', 960, 540, false)
    await tv2.goto(l.base); await l.click(tv2, 'Màn hình'); await tv2.waitForSelector('.roomlist button'); await l.click(tv2, l.code); await tv2.waitForSelector('.z-card'); await l.shot(tv2, 'e2e-tv2')
    // Tắt hẳn server rồi bật lại: mọi máy tự quay về đúng phòng
    l.killHost(); await has(b, 'Đang kết nối lại'); await l.startHost()
    await l.until('lobby', 20000); await l.tv.waitForFunction(() => document.querySelectorAll('.slots .in').length === 2, { timeout: 20000 })
    assert.equal(await l.tv.$eval('.code', (e) => e.textContent), l.code)
    await sleep(3500); assert.ok(await l.tv.evaluate(() => { const s = window.__host.net.snap; return s.members.find((m) => m.id === s.me.id).host && s.members.filter((m) => m.role === 'screen').length === 2 }), 'màn hình chính phải giữ quyền, màn hình phụ phải quay lại')
    await l.play('buckshot', {}, 0); await b.waitForSelector('.bc')
  }],
  // Cảm biến nghiêng qua HTTPS tự ký, và đường dự phòng khi wss bị chặn
  tilt: [18740, 1, async (l) => {
    const [a] = l.pads
    for (const block of [false, true]) {
      const p = await l.ctxOf('tilt' + block, 844, 390, true)
      if (block) await p.evaluateOnNewDocument(() => { window.WebSocket = class { constructor() { setTimeout(() => this.onclose?.(), 5) } send() {} close() {} } })
      const cdp = await p.createCDPSession()
      // Cầm ngang, đầu máy bên trái: beta dương là hạ cạnh phải xuống, tức rẽ phải
      const hold = (deg) => cdp.send('DeviceOrientation.setDeviceOrientationOverride', { alpha: 0, beta: deg, gamma: -80 })
      await hold(0)
      await p.goto(`https://localhost:${l.port + 400}/?room=${l.code}&dev=1`); await p.waitForSelector('#nm'); await p.type('#nm', block ? 'SSE' : 'Gyro')
      const pump = setInterval(() => hold(cur + Math.random() * 0.01).catch(() => {}), 60); let cur = 0
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: true, screenOrientation: { type: 'landscapePrimary', angle: 90 } })
      await l.click(p, 'Vào chơi'); await has(p, 'có nghiêng')
      await l.play('kart', {}, 0); await l.click(p, 'Xong'); await p.waitForSelector('.kc-wheel'); await sleep(300)
      for (const [deg, sign] of [[30, 1], [-30, -1]]) { cur = deg; const v = (await reach(l, (x) => x.karts.at(-1).st * sign > 0.4, 'sai chiều lái')).karts.at(-1).st; console.log(block ? 'SSE' : 'WSS', 'nghiêng', deg, '→ lái', v) }
      clearInterval(pump); await l.nav('lobby'); await p.close()
    }
  }],
  // Bắn Tăng hợp sức: qua hai ải thì chọn nâng cấp trên điện thoại
  garage: [19220, 1, async (l) => {
    const p = l.pads[0]; await l.play('tank', { mode: 'coop', chap: '1', level: 'easy' }, 3)
    const st = () => l.tv.evaluate(() => { const q = window.__host.game.state; return { phase: q.phase, round: q.round, ups: q.ups } })
    for (let i = 0; i < 2; i++) await l.tv.evaluate((i) => { const g = window.__host.game; for (let n = 0; n < 4000 && g.state.wins[0] <= i; n++) { if (g.state.phase === 'play') for (const t of g.state.tanks) if (t.team === 9) t.hp = 0; g.step(1 / 60) } }, i)
    await l.tv.evaluate(() => { const g = window.__host.game; for (let n = 0; n < 400 && g.state.phase !== 'shop'; n++) g.step(1 / 60) })
    assert.equal((await st()).phase, 'shop'); await p.waitForSelector('.tc-shop .ups button'); await sleep(300); await l.shot(p, 'tank-chon'); await l.shot(l.tv, 'tank-chon-tv')
    const id = await l.tv.evaluate(() => window.__host.st.players[0].id)
    await p.click('.tc-shop .ups button'); await sleep(500); assert.equal(Object.keys((await st()).ups[id] ?? {}).length, 1, 'bấm phải nhận được nâng cấp')
    await p.waitForSelector('.tc-mine', { timeout: 20000 }); assert.equal((await st()).round, 3)
  }],
  // Zombie sinh tồn: hết đợt thì chọn kỹ năng trên điện thoại
  perks: [19240, 1, async (l) => {
    const p = l.pads[0]; await l.play('zombie', { mode: 'surv', waves: '0', level: 'easy' }, 3)
    await l.tv.evaluate(() => { const g = window.__host.game; for (let n = 0; n < 9000 && !(g.state.phase === 'rest' && g.state.wave === 1); n++) { if (g.state.phase === 'wave') for (const z of g.state.zeds) z.hp = 0; g.step(1 / 60) } })
    await p.waitForSelector('.zc-pick button'); await sleep(300); await l.shot(p, 'zb-chon'); await l.shot(l.tv, 'zb-chon-tv')
    await p.click('.zc-pick button'); await p.waitForFunction(() => !document.querySelector('.zc-pick'), { timeout: 5000 })
    const id = await l.tv.evaluate(() => window.__host.st.players[0].id)
    assert.equal(await l.tv.evaluate((id) => Object.keys(window.__host.game.hud(id).perks).length, id), 1)
    assert.equal(await l.tv.evaluate(() => window.__host.st.save.w_town), 1, 'phải lưu kỷ lục đợt')
  }],
  // Hành trình Kart: chọn xe trên điện thoại, qua chặng thì có sao và mở chặng sau
  tour: [19200, 1, async (l) => {
    const p = l.pads[0]
    await l.play('kart', { mode: 'tour', stage: '1' }, 0)
    await l.shot(p, 'kart-chon-xe'); await l.shot(l.tv, 'kart-chon-xe-tv')
    await l.click(p, 'Xe Ông Voi'); await l.click(p, 'Xong')
    const v = await reach(l, (q) => q.karts[0].sp > 3, 'chọn xe xong phải xuất phát'); assert.equal(v.karts.find((k) => k.car === 'heavy')?.car, 'heavy')
    await l.shot(l.tv, 'kart-hanh-trinh'); await l.shot(p, 'kart-lai')
    assert.equal(await finish(l), 'results')
    const r = await l.tv.evaluate(() => ({ save: window.__host.st.save, next: window.__host.st.result.next }))
    assert.equal(r.next.stage, r.save.r1 ? '2' : '1'); assert.ok(Object.keys(r.save).length >= (r.save.r1 ? 1 : 0)); console.log(r)
    await l.nav('menu'); await l.until('menu'); await l.shot(l.tv, 'kart-menu')
  }],
  // Giải đấu: điểm theo sang trận sau, về menu thì bỏ
  cup: [18840, 1, async (l) => {
    await l.play('kart', { mode: 'cup', cup: 'sun', laps: '2' }, 3)
    assert.equal(await finish(l), 'results'); await has(l.pads[0], 'Chặng 1/3')
    const one = (await l.st()).result.carry
    await l.click(l.pads[0], 'Chặng tiếp theo'); await l.until('playing')
    assert.equal(await l.tv.evaluate(() => window.__host.game.track.id), 'canyon')
    assert.equal(await finish(l), 'results')
    const sum = (c) => c.split(',').reduce((n, q) => n + Number(q.split('=')[1]), 0)
    assert.equal(sum((await l.st()).result.carry), sum(one) * 2)
    await l.nav('menu'); await l.nav('start', 'now'); await l.until('playing')
    assert.equal(await l.tv.evaluate(() => window.__host.game.track.id), 'bay', 'về menu rồi vào lại thì giải phải bắt đầu từ chặng 1')
  }],
  // Bấm thật trên điện thoại: bài úp chỉ máy đó thấy, đánh xong bài mới rời tay
  cards: [18800, 2, async (l) => {
    const [a, b] = l.pads
    for (const p of l.pads) await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true })
    const my = () => l.tv.evaluate(() => window.__host.game.hud(window.__host.st.players[0].id)), turn = async () => { for (const t = Date.now(); Date.now() - t < 40000; await sleep(100)) if ((await my()).mine) return my(); assert.fail('không tới lượt') }
    const tap = (p, sel) => p.waitForFunction((s) => { const e = document.querySelector(s); e?.click(); return !!e }, { timeout: 8000 }, sel)
    await l.play('uno', {}, 0); let h = await turn()
    if (h.ok.length) { await tap(a, '.hand .card:not(:disabled)'); if (h.ok[0] >= 52) await l.click(a, 'xanh lá') } else await l.click(a, 'Rút một lá')
    await a.waitForFunction((n) => document.querySelectorAll('.hand .card').length !== n, { timeout: 8000 }, h.hand.length)
    const names = (p) => p.$$eval('.hand .card', (e) => e.map((x) => x.getAttribute('aria-label')))
    assert.notDeepEqual(await names(a), await names(b))
    await l.play('tienlen', { white: 'off' }, 0); h = await turn(); await l.click(a, 'Gợi ý'); await a.waitForSelector('.card.up'); await l.click(a, 'Đánh')
    await a.waitForFunction((n) => document.querySelectorAll('.hand .card').length < n, { timeout: 8000 }, h.hand.length)
    await l.play('xidach', {}, 0); const boss = (await my()).boss, son = boss ? b : a
    await l.click(son, '20'); await has(son, 'Đã đặt 20 điểm'); await son.waitForSelector('.hand .card', { timeout: 20000 })
    assert.equal((await l.st()).state.seats[boss ? 1 : 0].bet, 20)
  }],
  'english-1': [18780, 2, english(['kart', 'zombie', 'buckshot']), 'en'],
  'english-2': [18860, 2, english(['pool', 'tank', 'duo']), 'en'],
  'english-3': [18820, 2, english(['uno', 'tienlen', 'xidach']), 'en'],
  // Hai game bàn cờ: bấm thật trên điện thoại, đổ xúc xắc, mua đất, đổi đất
  boards: [19040, 2, async (l) => {
    for (const p of l.pads) await p.setViewport({ width: 375, height: 667, isMobile: true, hasTouch: true })
    const st = () => l.tv.evaluate(() => JSON.parse(JSON.stringify(window.__host.game.snapshot()))), wait = async (f, why) => { for (const t = Date.now(); Date.now() - t < 30000; await sleep(80)) { const s = await st(); if (f(s)) return s } assert.fail(why) }
    await l.play('ludo', {}, 0); let s = await wait((s) => s.phase === 'roll', 'chưa tới lượt'); await l.click(l.pads[s.turn], 'Đổ xúc xắc'); const w = s.turn; s = await wait((s) => s.phase === 'pick' || s.turn !== w, 'đổ mà không có số'); if (s.phase === 'pick' && s.can.length) { await l.pads[w].waitForSelector('.lp-h .go'); const h = s.seats[w].h.join(); await l.pads[w].click('.lp-h .go'); await wait((s) => s.seats[w].h.join() !== h, 'chọn ngựa mà không đi') }
    // Cờ tỷ phú: tung xúc xắc thật trên điện thoại, rồi mua một ô
    const ty = (p, sel) => p.evaluate((sel) => { const b = [...(document.querySelector('.ty')?.shadowRoot?.querySelectorAll(sel) ?? [])].find((x) => !x.disabled); b?.click(); return !!b }, sel), board = () => l.tv.evaluate(() => { const s = window.__host.game.engine.getState(); return { a: s.activePlayerId, ph: s.phase, v: s.stateVersion, n: Object.values(s.properties).filter((p) => p.ownerId).length } }), until = async (f, why) => { for (const t = Date.now(); Date.now() - t < 30000; await sleep(150)) if (await f()) return; assert.fail(why) }
    await l.play('tycoon', { time: '60', speed: 'fast' }, 0); const v0 = (await board()).v; await until(async () => { for (const p of l.pads) await ty(p, '.pad .roll'); return (await board()).v > v0 }, 'bấm tung mà không đi')
    await l.tv.evaluate(() => { const g = window.__host.game, b = g.engine.getState(), s = structuredClone(b), t = g.engine.location.tiles.find((x) => x.type === 'PROPERTY' && !s.properties[x.id].ownerId); s.phase = 'DECISION'; s.stateVersion++; s.pendingDecision = { type: 'BUY_OR_DECLINE', playerId: s.activePlayerId, tileId: t.id, price: t.price }; g.engine.setState(s); g.commit([], b); g.busy = 0.1 }); const n0 = (await board()).n; await until(async () => { for (const p of l.pads) await ty(p, '.card.buy .btn.jade'); return (await board()).n > n0 }, 'mua mà chưa có đất')
  }],
  // Chạm thật trên sàn nhảy: đọc nốt sắp tới rồi dậm đúng làn, đúng lúc
  dance: [19120, 1, async (l) => {
    const p = l.pads[0]; await p.setViewport({ width: 667, height: 331, isMobile: true, hasTouch: true }); await l.play('dance', { song: 'still', level: 'easy' }, 0); await p.waitForSelector('.da-pad canvas')
    const st = () => l.tv.evaluate(() => { const g = window.__host.game; return { t: g.state.t, p: g.state.pl[0], n: g.notes.filter((n) => n.t > g.state.t).slice(0, 1).map((n) => ({ t: n.t, l: n.l, d: n.d }))[0] } })
    for (let k = 0; k < 14; k++) { let s = await st(); const n = s.n; if (n.t - s.t > 0.03) await sleep((n.t - s.t) * 1000 - 12); const x = 667 * (n.l + 0.5) / 2, f = await p.touchscreen.touchStart(x, 240); await sleep(n.d ? n.d * 1000 + 40 : 60); await f.end() }
    const s = await st(); console.log('chạm', s.p.h.join('/'), 'bù', s.p.off.toFixed(3)); assert.ok(s.p.h[0] + s.p.h[1] >= 7, 'dậm đúng mà không tính điểm: ' + s.p.h); assert.ok(s.p.sc > 500)
  }],
  // Leo mười bàn: đối thủ đúng tên, tỉ số mang sang ván sau, thắng thì mở bàn kế và lưu sao
  ladder: [19180, 1, async (l) => {
    const p = l.pads[0]; await p.setViewport({ width: 375, height: 667, isMobile: true, hasTouch: true })
    const opt = () => l.tv.evaluate(() => ({ o: window.__host.st.options, save: window.__host.st.save, names: window.__host.st.players.map((q) => q.name), carry: window.__host.st.result?.carry, next: window.__host.st.result?.next }))
    for (const g of ['uno', 'tienlen', 'xidach', 'buckshot']) {
      let at = '1', games = 0, tries = 0
      await l.play(g, { mode: 'ladder', table: '1' }, 5)
      const n = await opt(); assert.ok(n.names.includes('Cô Ba'), g + ' sai đối thủ: ' + n.names); await sleep(700); await l.shot(l.tv, 'lad-' + g); await l.shot(p, 'lad-' + g + '-p')
      for (; tries < 25 && at !== '3'; tries++) { await finish(l, 4000); await l.until('results'); const r = await opt(); if (r.carry) games++; if (r.next.table) at = r.next.table; if (at === '3') { assert.ok(r.save.b1 && r.save.b2); break } await l.nav('next'); await l.until('playing') }
      console.log(g, 'tới bàn', at, 'sau', tries + 1, 'ván, trong đó', games, 'ván dở dang'); assert.equal(at, '3', g + ' không lên được bàn 3')
      await l.nav('menu'); await l.until('menu'); assert.equal((await opt()).o.table, '2'); await l.shot(l.tv, 'lad-' + g + '-menu')
    }
  }],
  // Dời nút trong lúc tạm dừng: kéo, đổi cỡ, đổi tay, nhớ sau khi tải lại, về mặc định; và tìm game ở sảnh
  layout: [19180, 1, async (l) => {
    const a = l.pads[0], at = (n) => a.evaluate((n) => { const L = document.querySelectorAll(`[aria-label="${n}"]`), r = L[L.length - 1].getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), w: Math.round(r.width) } }, n)
    const tap = (t) => a.evaluate((t) => { const b = [...document.querySelectorAll('button')].filter((q) => q.textContent.trim() === t || q.getAttribute('aria-label') === t).pop(); if (!b) throw new Error('không thấy ' + t); b.click() }, t)
    const drag = (n, dx, dy) => a.evaluate((n, dx, dy) => { const L = document.querySelectorAll(`[aria-label="${n}"]`), e = L[L.length - 1], r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, o = (t, X, Y) => e.dispatchEvent(new PointerEvent(t, { pointerId: 5, bubbles: true, clientX: X, clientY: Y })); o('pointerdown', x, y); for (let i = 1; i < 6; i++) o('pointermove', x + dx * i / 5, y + dy * i / 5); o('pointerup', x + dx, y + dy) }, n, dx, dy)
    await l.click(a, 'Xem tất cả'); await a.waitForSelector('.finder input'); await a.evaluate(() => { const e = document.querySelector('.finder input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, 'nguoi que'); e.dispatchEvent(new Event('input', { bubbles: true })) }); await sleep(200); assert.equal(await a.evaluate(() => document.querySelectorAll('.cover').length), 1, 'tìm không dấu phải ra đúng một game'); await l.shot(a, 'lay-find')
    await l.play('stick', {}, 3); await sleep(500); const j0 = await at('Nhảy'); await l.nav('pause'); await l.until('paused'); await sleep(200); await tap('Chỉnh nút'); await sleep(500); await l.shot(a, 'lay-0')
    await drag('Nhảy', -140, -10); await sleep(150); const j1 = await at('Nhảy'); assert.ok(Math.abs(j1.x - (j0.x - 140)) < 4 && Math.abs(j1.y - (j0.y - 10)) < 4, `kéo sai chỗ ${JSON.stringify([j0, j1])}`); await tap('To ra'); await tap('To ra'); await sleep(100); assert.ok((await at('Nhảy')).w > j0.w + 8, 'chưa to ra'); await l.shot(a, 'lay-1')
    await tap('Xong'); await sleep(200); await l.nav('resume'); await l.until('playing'); await sleep(300); const j2 = await at('Nhảy'); assert.ok(Math.abs(j2.x - j1.x) < 4, 'trong trận chưa theo'); await a.reload(); await a.waitForSelector('#nm'); await l.click(a, 'Vào chơi'); await sleep(600); if ((await l.st()).phase === 'paused') await l.nav('resume'); await a.waitForFunction(() => document.querySelector('[aria-label="Nhảy"]'), { timeout: 15000 }); assert.ok(Math.abs((await at('Nhảy')).x - j1.x) < 4, 'tải lại thì quên')
    const before = (await l.st()).state?.p?.[0]; await l.press(a, 'Nhảy', true); await sleep(60); await l.press(a, 'Nhảy', false); void before
    await l.nav('pause'); await l.until('paused'); await sleep(200); await tap('Chỉnh nút'); await sleep(300); await tap('Đổi tay'); await sleep(150); assert.ok((await at('Đánh')).x < 250, 'chưa đổi tay'); await l.shot(a, 'lay-2'); await tap('Mặc định'); await sleep(150); const j3 = await at('Nhảy'); assert.ok(Math.abs(j3.x - j0.x) < 3 && Math.abs(j3.w - j0.w) < 3, 'chưa về mặc định')
  }],
  'english-8': [19200, 2, english(['stick', 'bomb']), 'en'],
  'english-9': [19240, 2, english(['fish']), 'en'],
  'english-16': [22500, 2, english(['hide', 'dungeon']), 'en'],
  'full-16': [22520, 2, full([['hide', { rds: '1', time: '90' }], ['hide', { mode: 'lay', rds: '1', map: '3', time: '90' }], ['dungeon', { len: 'quick' }]])],
  'english-17': [22540, 2, english(['bluff', 'poker']), 'en'],
  'full-17': [22560, 2, full([['bluff', {}], ['bluff', { mode: 'xx' }], ['poker', { mode: 'fast' }], ['poker', { mode: 'omaha', hands: '8' }]])],
  'english-18': [22580, 2, english(['net', 'band']), 'en'],
  'full-18': [22600, 2, full([['net', {}], ['net', { sport: 'pic', size: '2' }], ['net', { sport: 'vol' }]])],
  'english-19': [22620, 2, english(['wolf']), 'en'],
  'full-19': [22640, 2, full([['wolf', { talk: '60' }]])],
  'english-20': [22660, 2, english(['draw']), 'en'],
  'full-20': [22680, 2, full([['draw', {}], ['draw', { mode: 'doan' }], ['draw', { mode: 'gian' }]])],
  'english-21': [22700, 2, english(['goose']), 'en'],
  'full-21': [22720, 2, full([['goose', { mode: 'quick' }]])],
  'english-27': [22940, 2, english(['party', 'fps']), 'en'],
  'full-27': [22960, 2, full([['party', { mode: 'board', turns: '8' }], ['party', { mode: 'tour' }]])],
  'english-22': [22740, 2, english(['party']), 'en'],
  'full-22': [22760, 2, full([['party', { mode: 'quick' }]])],
  'english-14': [19440, 2, english(['moba']), 'en'],
  'english-23': [22780, 2, english(['dungeon', 'hide', 'fps', 'moba']), 'en'],
  'full-23': [22800, 2, full([['dungeon', {}], ['hide', {}], ['fps', {}]])],
  'english-24': [22820, 2, english(['golf']), 'en'],
  'full-24': [22840, 2, full([['golf', { holes: '3' }]])],
  'english-25': [22860, 2, english(['tower']), 'en'],
  'full-25': [22880, 2, full([['tower', {}]])],
  'english-26': [22900, 2, english(['movers']), 'en'],
  'full-26': [22920, 2, full([['movers', {}], ['movers', { mode: 'duel' }], ['movers', { mode: 'movein' }], ['movers', { mode: 'mini' }]])],
  'full-14': [19460, 2, full([['moba', { mode: 'quick', size: '2' }], ['moba', { mode: 'full', size: '3', side: 'one' }]])],
  'english-15': [22460, 2, english(['fps']), 'en'],
  'full-15': [22480, 2, full([['fps', { mode: 'ffa', map: '1' }], ['fps', { mode: 'zone', map: '2' }]])],
  'english-13': [19400, 2, english(['ball']), 'en'],
  'full-13': [19420, 2, full([['ball', { mode: 'match', time: '120', size: '3' }], ['ball', { mode: 'pen' }]])],
  'english-12': [19360, 2, english(['cook']), 'en'],
  'full-12': [19380, 2, full([['cook', { mode: 'duel', map: '0' }], ['cook', { mode: 'coop', stage: '1' }]])],
  'english-11': [19320, 2, english(['caro']), 'en'],
  'full-11': [19340, 2, full([['caro', { games: '1' }], ['caro', { mode: 'flash', time: '60' }], ['caro', { mode: 'free', games: '1' }]])],
  'english-10': [19280, 2, english(['tuong']), 'en'],
  'full-10': [19300, 2, full([['tuong', {}], ['tuong', { kind: 'up' }]])],
  'full-9': [19260, 2, full([['fish', { time: '2' }], ['fish', { mode: 'trip', stage: '1' }]])],
  'full-8': [19220, 2, full([['stick', { need: '5' }], ['stick', { mode: 'tower' }], ['bomb', { need: '2' }], ['bomb', { mode: 'coop' }]])],
  'english-7': [19140, 2, english(['dance']), 'en'],
  'full-7': [19160, 2, full([['dance', { mode: 'last', song: 'still' }]])],
  'english-6': [19060, 2, english(['ludo', 'tycoon']), 'en'],
  'full-6': [19080, 2, full([['ludo', { horses: '1' }], ['tycoon', { map: '24', rounds: '20', speed: 'fast' }]])],
  'english-5': [18960, 2, english(['dash', 'snake']), 'en'],
  'full-5': [18980, 2, full([['dash', { rounds: '3' }], ['snake', { wins: '2' }]])],
  'english-4': [18920, 2, english(['fight', 'brawl', 'raid']), 'en'],
  'full-1': [18760, 2, full([['kart', { track: 'canyon', laps: '2' }], ['kart', { track: 'aurora', laps: '2', mirror: 'on' }], ['zombie', { mode: 'surv', waves: '3' }], ['zombie', { mode: 'camp', mission: '1' }], ['buckshot', { hp: '2' }]])],
  'full-2': [18880, 2, full([['pool', {}], ['pool', { mode: 'quiz', stage: '3' }], ['tank', {}], ['duo', { mission: '1' }], ['duo', { mission: '10' }], ['duo', { mission: '13' }]])],
  'full-3': [18900, 2, full([['uno', { house: 'all' }], ['tienlen', { law: 'bac' }], ['xidach', {}]])],
  'full-4': [18940, 2, full([['fight', { goal: '2' }], ['brawl', { wins: '3' }], ['raid', { mission: '1' }]])],
}
const names = process.argv.slice(2).filter((n) => S[n])
if (names.length === 1) { const [port, phones, fn, lang = 'vi'] = S[names[0]]; await run({ port, phones, lang }, fn); console.log(process.exitCode ? '✗' : '✓', names[0]) }
else {
  // Mỗi kịch bản một tiến trình, cổng riêng, chạy song song tối đa ba để không quá tải máy.
  const list = names.length ? names : Object.keys(S)
  const one = (n) => new Promise((r) => { let o = ''; const c = spawn(process.execPath, [import.meta.filename, n]); c.stdout.on('data', (d) => (o += d)); c.stderr.on('data', (d) => (o += d)); c.on('close', (x) => { console.log(`--- ${n}\n${o.trim()}`); r(x) }) })
  const res = [], queue = [...list]
  // Máy CI không có GPU nên chạy lần lượt
  await Promise.all(Array.from({ length: process.env.CI ? 1 : 3 }, async () => { for (let n; (n = queue.shift()); ) res.push(await one(n)) }))
  process.exit(res.some(Boolean) ? 1 : 0)
}
