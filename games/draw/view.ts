/** Màn hình chung: một cuốn vở học sinh biết diễn, đủ to để đọc từ ghế sô pha. */
import { getGfx, EventReader, getLang, tr, type GameView, type Text, type ViewCtx } from '@arcade/sdk'
import { playMusic, sfx } from '@arcade/sdk/audio'
import { keepBook, loadBooks, saveBook, type Book, type Page } from './album'
import './hud.css'
import { blank, decode, makeCanvas, paint, paintStroke, Replay, S, type Op } from './ink'
import { EMOJI, modeOf } from './modes'
import type { DrawState, Item } from './sim'

export const say = (t: Text | null | undefined) => (t == null ? '' : typeof t === 'string' ? t : tr(t))
type Kid = Node | string | null | false | undefined
function h<K extends keyof HTMLElementTagNameMap = 'div'>(sel: string, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const [tag, ...cls] = sel.split('.'), e = document.createElement(tag || 'div') as HTMLElementTagNameMap[K]
  if (cls.length) e.className = cls.join(' ')
  for (const k of kids) if (k || k === '') e.append(k)
  return e
}
const tint = (e: HTMLElement, c: string) => { e.style.setProperty('--c', c); return e }
const button = (label: string, f: () => void) => { const b = h<'button'>('button.dt-btn', label); b.onclick = f; return b }

export function createView(el: HTMLElement, ctx: ViewCtx): GameView<DrawState> {
  const root = h('div.dt'), head = h('div.dt-head'), main = h('div.dt-main'), foot = h('div.dt-foot'), air = h('div.dt-air')
  root.classList.toggle('dt-detail', getGfx().detail)
  root.append(head, main, foot, air)
  el.append(root)
  const tv = ctx.mode === 'tv'
  const fit = () => root.style.setProperty('--u', Math.max(6, Math.min((el.clientWidth || 1280) / 66, (el.clientHeight || 720) / 40)) + 'px')
  fit()
  const evs = new EventReader()
  /** Máy xem phụ nhận tranh từng phần nên phải nhớ. */
  const pics: Record<string, Op[]> = {}
  const books = new Map<string, Book>(), shots = new Map<string, HTMLCanvasElement>()
  let key = '', headKey = '', footKey = '', song = '', time = 0, meter = 0, scratch = 0
  let tick: ((s: DrawState, dt: number) => void) | null = null

  const still = (ops: Op[], k: string) => {
    const id = k + ':' + ops.length + ':' + (ops[ops.length - 1]?.length ?? 0)
    let c = shots.get(id)
    if (!c) { const [big, g] = makeCanvas(); paint(g, ops); c = big; shots.set(id, c); if (shots.size > 40) shots.delete(shots.keys().next().value!) }
    const [copy, g] = makeCanvas(); g.drawImage(c, 0, 0)
    return copy
  }
  const seat = (s: DrawState, i: number) => s.seats[i]
  const who = (s: DrawState, i: number) => (i < 0 ? tr('Cả nhà') : seat(s, i)?.name ?? '')
  const tag = (s: DrawState, i: number, extra = '') => tint(h('span.dt-tag' + extra, who(s, i)), seat(s, i)?.color ?? '#9aa0ab')
  const roomy = () => (el.clientWidth || 1280) / (el.clientHeight || 720)

  /** Tấm giấy đang vẽ trực tiếp: nét mới của máy được diễn ra, nét đang kéo nằm lớp trên. */
  function livePaper() {
    const [base, g] = makeCanvas(), [top, t] = makeCanvas()
    top.className = 'over'
    blank(g)
    let have: Op[] = [], queue: Replay | null = null, at = 0, lastTop = ''
    const box = h('div.dt-paper', base, top)
    return {
      box,
      set(ops: Op[], strokes: Op[], dt: number) {
        const same = ops.length >= have.length && have.every((o, i) => ops[i] === o)
        if (!same || (queue && ops.length !== have.length)) { paint(g, ops); queue = null; have = [...ops] }
        else if (ops.length > have.length) {
          const fresh = ops.slice(have.length)
          // Một nét bút mới: diễn lại nhanh cho giống đang vẽ
          if (fresh.length === 1 && fresh[0][0] === 'p') { queue = new Replay(g, fresh, have); at = 0; sfx('pencil', 0.4) }
          else for (const o of fresh) paintStroke(g, decode(o))
          have = [...ops]
        }
        if (queue && queue.to((at += dt * 90))) queue = null
        const k = strokes.join('|')
        if (k !== lastTop) { lastTop = k; t.clearRect(0, 0, S, S); for (const o of strokes) paintStroke(t, decode(o)) }
      },
    }
  }

  /* ---------- Đầu trang, chân trang ---------- */
  function header(s: DrawState) {
    const m = modeOf(s.mode)
    const sub = s.phase === 'work' && s.steps > 1 ? tr('Chặng {0}/{1}', s.step + 1, s.steps) : s.phase === 'guess' && s.turn ? tr('Lượt {0}/{1}', s.turn.no, s.turn.of) : s.phase === 'spy' && s.spy ? tr('Ván {0}/{1}', s.spy.round, s.spy.rounds) : s.phase === 'show' && s.show ? tr('Cuốn {0}/{1}', s.show.a + 1, s.show.n) : s.phase === 'turns' ? tr('Nét {0}/{1}', s.step + 1, s.steps) : ''
    const timed = s.phase === 'work' || s.phase === 'vote' || s.phase === 'turns' || (s.phase === 'guess' && s.turn?.phase !== 'reveal') || (s.phase === 'spy' && s.spy?.phase !== 'reveal') || s.phase === 'intro'
    const sec = timed ? Math.max(0, Math.ceil(s.left)) : -1
    const k = [getLang(), sub, sec].join()
    if (k === headKey) return
    headKey = k
    const clock = sec >= 0 && h('div.dt-clock' + (sec <= 10 && s.phase !== 'intro' ? '.low' : ''), String(sec))
    if (clock) clock.style.setProperty('--p', String(Math.max(0, s.left / (s.total || 1))))
    head.replaceChildren(h('div.dt-name', h('b', tr('Vẽ Bậy Đoán Bừa')), h('span', tr(m.name))), h('div.dt-sub', sub), clock || h('div.dt-noclock'))
    if (sec > 0 && sec <= 5 && s.phase !== 'intro') sfx('tick', 0.6)
  }
  function roster(s: DrawState) {
    const busy = s.phase === 'work' || s.phase === 'vote' || (s.phase === 'spy' && s.spy?.phase === 'vote')
    const k = [s.phase, ...s.seats.map((p) => `${p.name}${+p.ready}${+p.online}${p.score}`), s.actor].join()
    if (k === footKey) return
    footKey = k
    foot.replaceChildren(...s.seats.map((p, i) => tint(h('div.dt-seat' + (busy && p.ready ? '.ready' : '') + (p.online ? '' : '.off') + (i === s.actor && (s.phase === 'turns' || s.phase === 'guess' || s.phase === 'spy') ? '.act' : ''),
      h('i', busy ? (p.ready ? '✓' : '✎') : ''), h('b', p.name), (s.phase === 'guess' || s.phase === 'spy') && h('em', String(p.score))), p.color)))
  }

  /* ---------- Các màn ---------- */
  function intro(s: DrawState) {
    const m = modeOf(s.mode)
    main.replaceChildren(h('div.dt-intro', h('h1', tr(m.name)), h('p', tr(m.desc)),
      h('div.dt-rules', ...m.rules.map((r, i) => h('div.dt-note.n' + i, h('b', String(i + 1)), h('span', tr(r))))),
      h('small', tr('Trưởng phòng bấm Vào việc trên điện thoại, hoặc đợi hết giờ'))))
  }
  function working(s: DrawState) {
    const kind = s.kind, m = modeOf(s.mode)
    const what = kind === 'write' ? tr('Cả nhà đang viết…') : kind === 'describe' ? tr('Đang đoán xem tranh vẽ gì…') : kind === 'title' ? tr('Đang đặt tên cho tác phẩm…') : kind === 'frame' ? tr('Đang vẽ khung hình kế tiếp…') : kind === 'panel' ? tr('Đang viết tiếp câu chuyện…') : kind === 'patch' ? tr('Đang vá tranh…') : kind === 'add' ? tr('Đang dặm thêm…') : tr('Cả nhà đang vẽ…')
    const wall = m.group === 'shared' && livePaper()
    main.replaceChildren(h('div.dt-work' + (wall ? '.wall' : ''), h('h2', what), s.theme && h('div.dt-note.big', h('small', tr('Đề bài')), h('span', say(s.theme))), wall ? wall.box : h('div.dt-pencil', h('i'), h('s')), h('p', tr('Đừng ngó điện thoại người bên cạnh'))))
    tick = wall ? (v, dt) => wall.set(pics.live ?? [], [], dt) : null
  }

  function record(s: DrawState) {
    const sh = s.show!
    if (sh.s < 0) return
    const id = `${s.mode}-${ctx.players.length}-${bookStamp}-${sh.a}`
    books.set(id, { id, at: bookStamp, title: tr('Cuốn của {0}', who(s, sh.owner)), film: s.mode === 'phim', pages: sh.items.map((it) => ({ by: who(s, it.by), ...(it.text !== undefined && { text: say(it.text) }), ...(it.pic && pics[it.pic] && { ops: pics[it.pic] }) })) })
  }
  const bookStamp = Date.now()

  function show(s: DrawState) {
    const sh = s.show!
    if (sh.s < 0) {
      main.replaceChildren(h('div.dt-cover', tint(h('div.dt-book', h('small', tr('Cuốn sổ của')), h('b', who(s, sh.owner)), h('span', tr('Mở ra xem nó méo tới đâu nào…'))), seat(s, sh.owner)?.color ?? '#c2532f')))
      tick = null
      return
    }
    const it: Item = sh.items[sh.s], before = sh.items.slice(0, sh.s)
    const film = s.mode === 'phim' && sh.s > 0 && sh.s >= s.steps - 1
    const prevText = [...before].reverse().find((x) => x.text !== undefined)
    const caption = it.pic && it.text === undefined ? prevText : undefined
    const rail = h('div.dt-rail', ...before.slice(-5).map((x) => h('div.dt-mini', x.pic && pics[x.pic] ? still(pics[x.pic], x.pic) : h('p', say(x.text)), tag(s, x.by))))
    let card: HTMLElement, run: ((dt: number) => void) | null = null
    if (it.pic) {
      const [c, g] = makeCanvas(), ops = pics[it.pic] ?? [], from = it.from ?? 0
      const rp = new Replay(g, ops.slice(from), ops.slice(0, from)), dur = Math.max(0.8, sh.dur - 1.2 - (it.text !== undefined ? 1.8 : 0))
      const hearts = h('div.dt-hearts'), line = it.text !== undefined && h('div.dt-note.line', say(it.text))
      card = h('div.dt-polaroid', h('div.dt-paper', c), hearts, h('div.dt-by', tag(s, it.by), h('span', say(it.text !== undefined ? '' : tr('vẽ')))), line || false)
      let over = false, last = -1
      run = () => {
        const t = latest.t
        if (!over) over = rp.to((rp.total * Math.min(1, t / dur)) + 0.01)
        if (!over && (scratch -= 1) <= 0) { sfx('pencil', 0.35); scratch = 34 }
        if (line) line.classList.toggle('in', t > dur)
        const n = latest.show!.hearts
        if (n !== last) { last = n; hearts.textContent = n ? '♥'.repeat(Math.min(n, 8)) : '' }
      }
    } else {
      const text = h('p'), full = say(it.text), letters = [...full]
      card = tint(h('div.dt-sticky' + (full.length > 46 ? '.long' : ''), h('div.dt-by', tag(s, it.by), h('span', sh.s === 0 ? tr('mở đầu bằng câu') : it.auto ? tr('bí quá, máy viết hộ') : tr('thấy vậy bèn viết'))), text), seat(s, it.by)?.color ?? '#9aa0ab')
      let n = -1
      run = () => { const k = Math.min(letters.length, Math.floor(latest.t * 32)); if (k !== n) { n = k; text.textContent = letters.slice(0, k).join(''); if (k % 4 === 1) sfx('tick', 0.25) } }
    }
    let movie: HTMLElement | false = false
    if (film) {
      const frames = sh.items.filter((x) => x.pic && pics[x.pic]).map((x) => still(pics[x.pic!], x.pic!))
      const [c, g] = makeCanvas()
      movie = h('div.dt-polaroid.film', h('div.dt-paper', c), h('div.dt-by', h('b', tr('Chiếu phim!'))))
      let k = -1
      const base = run
      run = (dt) => { base?.(dt); const i = Math.floor(time * 3.2) % (frames.length || 1); if (i !== k && frames[i]) { k = i; g.drawImage(frames[i], 0, 0) } }
    }
    main.replaceChildren(h('div.dt-show' + (movie ? '.two' : ''), rail, h('div.dt-stage', caption && h('div.dt-ask', h('small', tr('Đề')), h('span', say(caption.text))), h('div.dt-cards', card, movie)), h('div.dt-meter', h('i'), h('span', '😂'))))
    record(s)
    const bar = main.querySelector<HTMLElement>('.dt-meter i')!
    tick = (_, dt) => { run?.(dt); bar.style.height = Math.min(100, meter * 9) + '%' }
  }

  function vote(s: DrawState) {
    const shared = modeOf(s.mode).group === 'shared'
    if (shared) {
      main.replaceChildren(h('div.dt-vote.titles', h('div.dt-paper', still(pics.live ?? [], 'live')), h('div.dt-list', h('h2', s.named ? tr('Tác giả lộ diện') : tr('Cái tên nào hay nhất?')), ...s.entries.map((e) => h('div.dt-title', h('b', String(e.id + 1)), h('span', say(e.text)), s.named && tag(s, e.by), s.named && h('em', '♥ ' + e.votes))))))
      return
    }
    const cols = Math.max(2, Math.min(s.entries.length, Math.ceil(Math.sqrt(s.entries.length * roomy()))))
    const grid = h('div.dt-grid', ...s.entries.map((e) => h('figure', h('div.dt-paper', still(pics[e.pic!] ?? [], e.pic!)), h('figcaption', h('b', String(e.id + 1)), s.named && tag(s, e.by), s.named && h('em', '♥ ' + e.votes)))))
    grid.style.setProperty('--n', String(cols))
    grid.style.setProperty('--r', String(Math.ceil(s.entries.length / cols)))
    main.replaceChildren(h('div.dt-gallery', h('h2', tr('Phòng tranh: bầu bức ưng nhất trên điện thoại')), s.theme && h('p', say(s.theme)), grid))
  }

  function turns(s: DrawState) {
    const paper = livePaper(), next = h('p.dt-next')
    main.replaceChildren(h('div.dt-board', paper.box, h('div.dt-side', h('div.dt-note.big', h('small', tr('Đề bài')), h('span', say(s.theme))), h('h2', tr('Tới lượt')), tag(s, s.actor, '.huge'), next)))
    tick = (v, dt) => paper.set(pics.live ?? [], v.strokes, dt)
  }

  function guess(s: DrawState) {
    const t = s.turn!, paper = livePaper(), mask = h('div.dt-mask'), chat = h('div.dt-chat')
    const names = t.drawers.map((i) => who(s, i)).join(' + ')
    const title = t.phase === 'pick' ? tr('{0} đang chọn từ…', names) : t.phase === 'reveal' ? tr('Đáp án') : tr('{0} đang vẽ', names)
    main.replaceChildren(h('div.dt-board', paper.box, h('div.dt-side', h('h2', title), t.team >= 0 && h('p.dt-team', tr('Đội {0} đoán', t.team ? 'B' : 'A')), t.phase === 'draw' && h('small', tr('Chủ đề: {0}', tr(t.cat))), mask, chat)))
    if (t.phase === 'reveal') mask.replaceChildren(h('div.dt-word', say(t.word)), h('p', t.hits.length ? tr('{0} người đoán trúng', t.hits.length) : tr('Không ai đoán ra')))
    let mk = '', ck = ''
    tick = (v, dt) => {
      paper.set(pics.live ?? [], v.strokes, dt)
      const tt = v.turn!
      if (tt.phase === 'draw' && tt.mask) {
        const m = tt.mask[getLang() === 'en' ? 1 : 0]
        if (m !== mk) { mk = m; mask.replaceChildren(...m.split(' ').map((w) => h('span', ...[...w].map((c) => h('i' + (c === '_' ? '' : '.on'), c === '_' ? '' : c))))) }
      }
      const c = tt.chat.map((x) => x.i).join()
      if (c !== ck) { ck = c; chat.replaceChildren(...tt.chat.slice(-7).map((x) => tint(h('div.' + x.kind, h('b', who(v, x.by)), h('span', x.kind === 'hit' ? tr('đoán trúng!') : x.kind === 'near' ? tr('gần trúng rồi…') : x.text ?? '')), seat(v, x.by).color))) }
    }
  }

  function spy(s: DrawState) {
    const sp = s.spy!, paper = livePaper(), side = h('div.dt-side')
    side.append(h('small', tr('Chủ đề: {0}', tr(sp.cat))))
    const order = () => h('div.dt-legend', ...s.seats.map((p, i) => tint(h('span' + (i === sp.turn ? '.on' : ''), p.name), p.color === '#f4f0e6' ? '#8a5a32' : p.color)))
    if (sp.phase === 'look') side.append(h('h2', tr('Xem điện thoại, giữ kín vai của mình')), h('p', tr('Có đúng một hoạ sĩ giả đang ngồi đây')), order())
    else if (sp.phase === 'turns') side.append(h('h2', tr('Vòng {0}: một nét thôi', sp.lap)), tag(s, sp.turn, '.huge'), order())
    else if (sp.phase === 'vote') side.append(h('h2', tr('Ai là hoạ sĩ giả?')), h('p', tr('Bầu trên điện thoại')), order())
    else {
      side.append(h('div.dt-votes', ...s.seats.map((p, i) => tint(h('div' + (i === sp.fake ? '.fake' : ''), h('b', p.name), h('i', '●'.repeat(sp.votes?.[i] ?? 0))), p.color))))
      side.append(h('h2', tr('Hoạ sĩ giả là {0}!', who(s, sp.fake))))
      if (sp.phase === 'reveal' && sp.votes && sp.fake >= 0 && !(sp.votes[sp.fake] === Math.max(...sp.votes) && sp.votes.filter((v) => v === sp.votes![sp.fake]).length === 1 && sp.votes[sp.fake] > 0)) side.append(h('div.dt-word', say(sp.word)), h('p', tr('Kẻ giả thoát êm!')))
      else if (sp.phase === 'reveal') side.append(h('div.dt-word', say(sp.word)), h('p', sp.guess ? tr('Kẻ giả đoán: {0}', say(sp.guess)) : tr('Kẻ giả không đoán được gì')))
      if (sp.phase === 'last') side.append(h('p', tr('Bị tóm rồi, còn một cơ hội đoán từ')))
    }
    main.replaceChildren(h('div.dt-board', paper.box, side))
    tick = (v, dt) => paper.set(pics.live ?? [], v.strokes, dt)
  }

  function awards(s: DrawState) {
    const cards = s.awards.map((a, i) => tint(h('div.dt-award.n' + (i % 3), h('h3', tr(a.title as string | { m: string; a: [] })), a.pic && pics[a.pic] ? h('div.dt-paper', still(pics[a.pic], a.pic)) : h('div.dt-medal', '★'), a.text !== undefined && h('p', say(a.text)), tag(s, a.seat, '.huge')), seat(s, a.seat)?.color ?? '#c2532f'))
    // Gom sổ để lưu: cuốn đã mở, hoặc tranh trong phòng tranh và trên tường
    for (const e of s.entries) if (e.pic && pics[e.pic]) books.set('e' + bookStamp + e.id, { id: 'e' + bookStamp + e.id, at: bookStamp, title: say(s.theme), pages: [{ by: who(s, e.by), ops: pics[e.pic] }] })
    if (modeOf(s.mode).group === 'shared' && pics.live?.length) books.set('w' + bookStamp, { id: 'w' + bookStamp, at: bookStamp, title: say(s.theme), pages: [{ by: tr('Cả nhà'), ops: pics.live }] })
    const mine = [...books.values()]
    if (tv) mine.forEach(keepBook)
    // Không ai thả tim thì treo tranh của ván cho màn bảng vàng đỡ trống
    const wall = cards.length ? [] : mine.filter((b) => b.id.includes(String(bookStamp))).flatMap((b) => b.pages.filter((p) => p.ops?.length)).slice(0, 6).map((p, i) => h('div.dt-award.n' + (i % 3), h('div.dt-paper', still(p.ops!, 'wall' + bookStamp + i)), h('p', p.by)))
    const tools = h('div.dt-tools')
    const shelf = (list: Book[], label: string) => tools.replaceChildren(h('b', label), ...list.slice(0, 12).map((b) => button(b.title || tr('Tranh'), () => saveBook(b))), button(tr('Kho tranh cũ'), () => shelf(loadBooks(), tr('Kho tranh: bấm để tải ảnh'))))
    if (tv) shelf(mine, tr('Lưu ảnh'))
    main.replaceChildren(h('div.dt-awards', h('h1', tr('Bảng vàng')), h('div.dt-cards', ...cards, ...wall), !cards.length && h('p', tr('Hôm nay không ai chịu thả tim, buồn ghê')), tools))
  }

  let latest!: DrawState
  return {
    render(s, dt) {
      latest = s
      time += dt
      meter = Math.max(0, meter - dt * (0.6 + meter * 0.12))
      Object.assign(pics, s.pics)
      evs.read(s.ev, (e) => {
        if (e.k === 'sfx') sfx(e.a)
        else if (e.k === 'rx') {
          const f = tint(h('div.dt-fly', h('span', EMOJI[e.a]), h('b', who(s, e.b))), s.seats[e.b]?.color ?? '#fff')
          f.style.left = 8 + ((e.i * 37) % 84) + '%'
          air.append(f)
          while (air.childElementCount > 24) air.firstChild!.remove()
          setTimeout(() => f.remove(), 2600)
          meter += e.a === 0 || e.a === 5 ? 2 : 0.6
          sfx(e.a === 3 ? 'clap' : e.a === 1 ? 'ooh' : 'item', 0.35)
          if (meter > 8 && e.a === 0) sfx('crowd', 0.5)
        }
      })
      const want = s.phase === 'show' ? 'lounge' : s.phase === 'spy' ? 'court' : s.phase === 'guess' ? 'happy' : s.phase === 'awards' ? 'lobby' : 'funk'
      if (want !== song) playMusic((song = want))
      header(s)
      roster(s)
      const sh = s.show, t = s.turn, sp = s.spy
      // Máy xem phụ chờ đủ tranh của màn này rồi mới dựng
      const need = sh?.items.filter((x) => x.pic && !pics[x.pic]).length || s.entries.filter((e) => e.pic && !pics[e.pic]).length || 0
      const k = [getLang(), s.phase, s.kind, s.step, sh && `${sh.a}.${sh.s}.${sh.rep}`, t && `${t.phase}.${t.no}`, sp && `${sp.phase}.${sp.turn}.${sp.round}`, s.actor, s.named, need].join()
      if (k !== key) {
        key = k; tick = null
        if (s.phase === 'intro') intro(s)
        else if (s.phase === 'work') working(s)
        else if (s.phase === 'show') show(s)
        else if (s.phase === 'vote') vote(s)
        else if (s.phase === 'turns') turns(s)
        else if (s.phase === 'guess') guess(s)
        else if (s.phase === 'spy') spy(s)
        else if (s.phase === 'awards') awards(s)
      }
      ;(tick as ((s: DrawState, dt: number) => void) | null)?.(s, dt)
    },
    resize: fit,
    dispose() { root.remove(); playMusic(null) },
  }
}
