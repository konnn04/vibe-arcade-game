import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { getLang, tr, type ControllerProps } from '@arcade/sdk'
import { buzz } from '@arcade/sdk/controls'
import './controller.css'
import { chordName, INST, LET, MODES, NOTE, PROG, SONGS, SPEC, STYLES, type Chord, type Inst, type Mode } from './music'
import { Icon } from './icons'
import { PLACES, shift, type OutTo, type Place } from './sim'
import { engine } from './synth'
import { Link, noteName, Surface, type Cfg } from './touch'
interface Hud { t: number; me: number; lead: boolean; i: Inst; out: OutTo; tone: number; auto: number; loops: { i: Inst; mute: boolean; n: number }[]; rec: number; place: Place; key: number; mode: Mode; bpm: number; sig: 3 | 4; style: string; click: boolean; prog: string; song: string; guide: boolean; b0: number; sb: number; vol: number; tape: string; tl: number; phase: string; use: Inst[] }
const PLACE: Record<Place, string> = { dinh: 'Sân đình', cafe: 'Quán cà phê', lights: 'Sân khấu lớn', river: 'Bờ sông', studio: 'Phòng thu' }, OCT: Record<string, [number, number]> = { keys: [-2, 2], wind: [-1, 1], guitar: [0, 1] }
const chordAt = (h: Hud, b: number): Chord | null => { const q = SONGS.find((x) => x.id === h.song); if (q) return b < h.sb ? null : q.c[Math.floor(((b - h.sb) % (Math.ceil(q.len / q.sig) * q.sig)) / q.cb) % q.c.length]; const c = PROG[h.prog]?.c; return c ? c[Math.floor(Math.max(0, b) / h.sig) % c.length] : null }
const Pick = ({ on, go, children, cls = '' }: { on?: boolean; go: () => void; children: ReactNode; cls?: string }) => <button className={`bk ${on ? 'on' : ''} ${cls}`} aria-pressed={on} onClick={() => { buzz(8); go() }}>{children}</button>

export default function BandPad({ send, hud: h, me }: ControllerProps<Hud>) {
  const cv = useRef<HTMLCanvasElement>(null), raw = useRef(send); raw.current = send
  const [want, setWant] = useState<{ i: Inst; at: number } | null>(null), [open, setOpen] = useState(''), [tab, setTab] = useState('song'), [oct, setOct] = useState(0), [two, setTwo] = useState(false), [solo, setSolo] = useState(false), [ped, setPed] = useState(false), [lock, setLock] = useState(true), [first, setFirst] = useState(true)
  const inst = want && (h?.i !== want.i && performance.now() - want.at < 1500) ? want.i : h?.i ?? 'piano', kind = SPEC[inst].kind, cur = useRef(h); cur.current = h
  const link = useMemo(() => new Link((d) => raw.current(d)), []), sf = useMemo(() => new Surface({ inst: 'piano', key: 0, mode: 'major', lock: true, oct: 0, two: false, solo: false, chord: null, color: me.color, name: () => '', t: tr }, link), [link])
  const cfg = useRef<Cfg>(sf.c); cfg.current = { inst, key: h?.key ?? 0, mode: h?.mode ?? 'major', lock, oct, two, solo, chord: null, color: me.color, name: (m) => noteName(m, getLang() === 'vi'), t: tr }; link.inst = inst
  const off = useRef(NaN); useEffect(() => { if (!h) return; const o = h.t - performance.now() / 1000, s = off.current; if (Number.isNaN(s) || Math.abs(o - s) > 0.4 || o > s) off.current = o; else off.current += (o - s) * 0.08 }, [h?.t])
  // Tiếng ra điện thoại: bộ máy riêng, chỉ nạp nhạc cụ đang cầm
  const out = h?.out ?? 'tv', tone = h?.tone ?? 0, toneR = useRef(tone); toneR.current = tone
  useEffect(() => {
    if (out === 'tv') { link.local = null; return } engine.start(false, 1.1)
    const p = (x: object) => { engine.wake(); engine.play({ i: link.inst, p: 0, t: 0, tone: toneR.current, ...x } as any) }
    link.local = { on: (id, m, v, x, leg) => p({ k: 'on', id, m, v, x, leg }), hit: (m, v) => p({ k: 'on', id: 0, m, v }), mod: (id, x, v) => engine.play({ k: 'mod', id, x, v }), off: (id) => engine.play({ k: 'off', id, t: 0 }) }
    return () => { link.local = null; engine.stop() }
  }, [out, link])
  useEffect(() => { if (out !== 'tv') { const s = engine.syn; if (s) void import('./synth').then((q) => s.load(q.bankOf(inst, tone))) } }, [out, inst, tone])
  useEffect(() => { link.clear(); sf.clear(); setOct(0); setSolo(false); setPed(false); link.pedal = false }, [inst, link, sf])
  useEffect(() => {
    const drop = () => { sf.clear(); link.clear() }, vis = () => document.hidden && drop(); addEventListener('blur', drop); document.addEventListener('visibilitychange', vis); addEventListener('pagehide', drop)
    return () => { removeEventListener('blur', drop); document.removeEventListener('visibilitychange', vis); removeEventListener('pagehide', drop); link.stop() }
  }, [link, sf])
  const ribbon = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const c = cv.current; if (!c) return; let id = 0; const draw = () => {
      id = requestAnimationFrame(draw); const g = c.getContext('2d')!, W = c.clientWidth, H = c.clientHeight, D = Math.min(2, devicePixelRatio || 1); if (!W || !H) return; if (c.width !== Math.round(W * D) || c.height !== Math.round(H * D)) { c.width = Math.round(W * D); c.height = Math.round(H * D) } g.setTransform(D, 0, 0, D, 0, 0)
      const h = cur.current, b = h && !Number.isNaN(off.current) ? ((performance.now() / 1000 + off.current - h.b0) * h.bpm) / 60 : 0, ch = h ? chordAt(h, b) : null, cues: { m: number; d: number }[] = []; sf.set({ ...cfg.current, chord: ch }, W, H); link.group(() => sf.tick())
      const q = h && h.guide ? SONGS.find((x) => x.id === h.song) : null
      if (q && h && sf.kind !== 'kit' && !(sf.kind === 'guitar' && !cfg.current.solo) && h.phase === 'play') { const L = Math.ceil(q.len / q.sig) * q.sig, dy = shift(h.key, q.key), p = b - h.sb, k0 = Math.max(0, Math.floor((p - 1) / L)); for (let k = k0; k <= k0 + 1; k++) for (const n of q.mel) { const d = n[0] + k * L - p; if (d > -Math.min(0.5, n[1]) && d < 2) cues.push({ m: n[2] + dy, d }) } cues.sort((a, z) => z.d - a.d) }
      sf.draw(g, cues)
      const R = ribbon.current; if (R && h) { const st = h.song ? q?.cb ?? SONGS.find((x) => x.id === h.song)?.cb ?? h.sig : h.sig, nx = chordAt(h, Math.max(h.song ? h.sb : 0, (Math.floor(Math.max(0, b) / st) + 1) * st + 0.01)), T = (e: Element, t: string) => { if (e.textContent !== t) e.textContent = t }; T(R.children[0], ch ? chordName(ch, h.key) : b < h.sb && h.song ? String(Math.max(1, Math.ceil(h.sb - b))) : LET[h.key]); T(R.children[1], nx ? chordName(nx, h.key) : ''); const bi = ((Math.floor(b) % h.sig) + h.sig) % h.sig, D = R.children[2]; for (let i = 0; i < 4; i++) { const e = D.children[i] as HTMLElement; e.className = i >= h.sig ? 'x' : i === bi ? 'on' : '' } }
    }
    draw(); return () => cancelAnimationFrame(id)
  }, [sf, link, !h])
  const xy = (e: { clientX: number; clientY: number }, r: DOMRect): [number, number] => [e.clientX - r.left, e.clientY - r.top], end = (e: React.PointerEvent) => link.group(() => sf.up(e.pointerId))
  const go = (k: string, v: any = 0) => link.cmd(k, v), pick = (i: Inst) => { setWant({ i, at: performance.now() }); go('inst', i); setOpen(''); setFirst(false) }
  if (!h) return <div className="pad bd" />
  const O = OCT[kind], side: ReactNode[] = []
  if (O && (kind !== 'guitar' || solo)) side.push(<button key="u" disabled={oct >= O[1]} aria-label={tr('Lên quãng tám')} onClick={() => setOct(oct + 1)}>{tr('Cao')} ▲</button>, <button key="d" disabled={oct <= O[0]} aria-label={tr('Xuống quãng tám')} onClick={() => setOct(oct - 1)}>{tr('Trầm')} ▼</button>)
  if (inst === 'piano') side.push(<button key="p" className={ped ? 'on' : ''} aria-pressed={ped} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setPed(true); link.setPedal(true) }} onPointerUp={() => { setPed(false); link.setPedal(false) }} onPointerCancel={() => { setPed(false); link.setPedal(false) }}>{tr('Đạp ngân')}</button>)
  if (inst === 'organ') side.push(<button key="t" onClick={() => go('tone', (h.tone + 1) % 3)}>{tr(['Ống êm', 'Ống lớn', 'Phục hưng'][h.tone] ?? 'Ống êm')}</button>)
  if (kind === 'keys') side.push(<button key="2" className={two ? 'on' : ''} aria-pressed={two} onClick={() => setTwo(!two)}>{tr('Hai tầng')}</button>)
  if (inst === 'violin') side.push(<button key="z" className={h.tone === 1 ? 'on' : ''} aria-pressed={h.tone === 1} onClick={() => go('tone', h.tone === 1 ? 0 : 1)}>{tr('Búng dây')}</button>)
  if (kind === 'guitar') side.push(<button key="s" className={solo ? 'on' : ''} aria-pressed={solo} onClick={() => setSolo(!solo)}>{solo ? tr('Từng nốt') : tr('Quạt dây')}</button>)
  const tabs: [string, string][] = [['song', 'Bài'], ['key', 'Giọng'], ['beat', 'Nhịp'], ['stage', 'Sân khấu']]
  return (
    <div className="pad bd" style={{ ['--c' as any]: me.color }}>
      <div className="bd-top">
        <button className="bd-i" aria-label={tr('Đổi nhạc cụ')} onClick={() => setOpen(open === 'inst' ? '' : 'inst')}><Icon i={inst} /><b>{tr(SPEC[inst].name)}</b></button>
        <div className="bd-rb" ref={ribbon}><b /><span /><i><s /><s /><s /><s /></i></div><div className="bd-gap" />
        <button className={h.rec ? 'rec' : ''} onClick={() => setOpen(open === 'loop' ? '' : 'loop')}>{h.rec === 2 ? tr('Đang thu') : h.rec === 1 ? tr('Sắp thu') : h.loops.length ? tr('Lặp {0}', h.loops.length) : tr('Lặp')}</button>
        <button onClick={() => setOpen(open === 'me' ? '' : 'me')}>{tr('Diễn')}</button><button className={h.lead ? 'hot' : ''} onClick={() => setOpen(open === 'band' ? '' : 'band')}>{tr('Ban nhạc')}</button>
      </div>
      <div className="bd-play">{side.length > 0 && <div className="bd-side">{side}</div>}
        <canvas ref={cv} role="application" aria-label={tr('Mặt nhạc cụ')} onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => { e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* con trỏ đã mất */ } const p = xy(e, e.currentTarget.getBoundingClientRect()); link.group(() => sf.down(e.pointerId, p[0], p[1])); if (out !== 'tv') engine.wake() }}
          onPointerMove={(e) => { if (!sf.f.has(e.pointerId)) return; const r = e.currentTarget.getBoundingClientRect(), n = e.nativeEvent, l = n.getCoalescedEvents?.() ?? []; const pts = (l.length ? l : [n]).map((q) => [...xy(q, r), q.timeStamp] as [number, number, number]); link.group(() => sf.move(e.pointerId, pts)) }}
          onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} /></div>
      {h.tape === 'play' && !open && <div className="bd-note"><b>{tr('Đang nghe lại trên TV')}</b>{h.lead && <button onClick={() => go('tape', 'stop')}>{tr('Dừng')}</button>}</div>}
      {h.phase !== 'play' && <div className="bd-note"><b>{tr('Cúi chào khán giả nào!')}</b></div>}
      {(open || first) && h.phase === 'play' && <div className="bd-sheet" onPointerDown={(e) => { if (e.target === e.currentTarget) { setOpen(''); setFirst(false) } }}><div className={`bd-box s-${open || 'inst'}`}>
        {(open === 'inst' || (!open && first)) && <div className="bd-g inst">{INST.map((i) => <button key={i} className={`bk ${i === inst ? 'on' : ''}`} onClick={() => { buzz(12); pick(i) }}><Icon i={i} /><b>{tr(SPEC[i].name)}</b>{h.use.some((u, k) => u === i && k !== h.me) && <em aria-label={tr('có người chơi')} />}</button>)}</div>}
        {open === 'loop' && <><h3>{tr('Thu một đoạn rồi cho lặp lại')}</h3><div className="bd-g four">{[1, 2, 4, 8].map((n) => <Pick key={n} go={() => { go('loop', n); setOpen('') }} cls={h.loops.length > 3 || h.rec ? 'dis' : 'red'}>{tr('Thu {0} ô', n)}</Pick>)}</div>
          {h.rec > 0 && <Pick go={() => go('lstop')}>{tr('Bỏ đoạn đang thu')}</Pick>}{h.loops.length === 0 && !h.rec && <p>{tr('Máy đếm vào một ô, rồi bạn chơi. Đủ số ô thì đoạn đó tự lặp lại, đổi nhạc cụ khác chơi chồng lên cũng được.')}</p>}
          {h.loops.map((l, k) => <div className="bd-l" key={k}><Icon i={l.i} /><b>{tr(SPEC[l.i].name)}</b><span>{tr('{0} ô', l.n)}</span><Pick on={!l.mute} go={() => go('lmute', k)}>{l.mute ? tr('Đang tắt') : tr('Đang bật')}</Pick><Pick go={() => go('ldel', k)}>{tr('Xoá')}</Pick></div>)}</>}
        {open === 'me' && <><div className="bd-g three"><Pick cls="red" go={() => { go('solo'); setOpen('') }}>{tr('Tôi solo!')}</Pick><Pick go={() => { go('paper'); setOpen('') }}>{tr('Pháo giấy')}</Pick><Pick go={() => { go('bow'); setOpen('') }}>{tr('Cúi chào')}</Pick></div>
          <div className="bd-r"><b>{tr('Tiếng ra')}</b>{([['tv', 'TV'], ['phone', 'Máy này'], ['both', 'Cả hai']] as const).map(([k, n]) => <Pick key={k} on={h.out === k} go={() => { go('out', k); if (k !== 'tv') engine.wake() }}>{tr(n)}</Pick>)}</div>
          <div className="bd-r"><b>{tr('Tự động đệm')}</b>{['Tắt', 'Nhẹ', 'Vừa', 'Sôi'].map((n, k) => <Pick key={n} on={h.auto === k} go={() => go('auto', k)}>{tr(n)}</Pick>)}</div>
          <div className="bd-r"><b>{tr('Khoá giọng')}</b><Pick on={lock} go={() => setLock(true)}>{tr('Bấm đâu cũng hợp')}</Pick><Pick on={!lock} go={() => setLock(false)}>{tr('Tự do')}</Pick></div></>}
        {open === 'band' && (!h.lead ? <p>{tr('Trưởng ban đang giữ phần này. Giọng: {0} {1}, {2} BPM.', LET[h.key], tr(MODES[h.mode]), h.bpm)}</p> : <><div className="bd-tabs">{tabs.map(([k, n]) => <Pick key={k} on={tab === k} go={() => setTab(k)}>{tr(n)}</Pick>)}</div>
          {tab === 'song' && <><div className="bd-g song"><Pick on={!h.song} go={() => go('song', '')}>{tr('Chơi tự do')}</Pick>{SONGS.map((s) => <Pick key={s.id} on={h.song === s.id} go={() => { go('song', s.id); setOpen('') }}>{tr(s.name)}</Pick>)}</div><div className="bd-r"><b>{tr('Gợi ý nốt')}</b><Pick on={h.guide} go={() => go('guide', 1)}>{tr('Bật')}</Pick><Pick on={!h.guide} go={() => go('guide', 0)}>{tr('Tắt')}</Pick></div></>}
          {tab === 'key' && <><div className="bd-g key">{NOTE.map((n, k) => <Pick key={n} on={h.key === k} go={() => go('key', k)}>{getLang() === 'vi' ? n : LET[k]}</Pick>)}</div><div className="bd-g five">{(Object.keys(MODES) as Mode[]).map((m) => <Pick key={m} on={h.mode === m} go={() => go('mode', m)}>{tr(MODES[m])}</Pick>)}</div><div className="bd-g prog"><Pick on={h.prog === 'none' && !h.song} go={() => go('prog', 'none')}>{tr('Không hợp âm')}</Pick>{Object.entries(PROG).map(([k, p]) => <Pick key={k} on={h.prog === k && !h.song} go={() => go('prog', k)}>{tr(p.name)}</Pick>)}</div></>}
          {tab === 'beat' && <><div className="bd-r bpm"><Pick go={() => go('bpm', h.bpm - 4)}>−</Pick><b>{h.bpm} BPM</b><Pick go={() => go('bpm', h.bpm + 4)}>+</Pick><Pick on={h.click} go={() => go('click', h.click ? 0 : 1)}>{tr('Máy đếm nhịp')}</Pick></div><h3>{tr('Trống nền')}</h3><div className="bd-g three">{Object.entries(STYLES).map(([k, n]) => <Pick key={k} on={h.style === k} go={() => go('style', k)}>{tr(n)}</Pick>)}</div></>}
          {tab === 'stage' && <><div className="bd-g five">{PLACES.map((p) => <Pick key={p} on={h.place === p} go={() => go('place', p)}>{tr(PLACE[p])}</Pick>)}</div><div className="bd-r"><b>{tr('Âm lượng')}</b>{[0.4, 0.7, 1].map((v, k) => <Pick key={v} on={Math.abs(h.vol - v) < 0.1} go={() => go('vol', v)}>{tr(['Nhỏ', 'Vừa', 'To'][k])}</Pick>)}</div>
            <div className="bd-r"><b>{tr('Băng thu')}</b>{h.tape === 'off' ? <><Pick cls="red" go={() => { go('tape', 'rec'); setOpen('') }}>{tr('Thu cả ban')}</Pick><Pick cls={h.tl ? '' : 'dis'} go={() => { go('tape', 'play'); setOpen('') }}>{tr('Nghe lại')}</Pick></> : <Pick go={() => go('tape', 'stop')}>{h.tape === 'rec' ? tr('Dừng thu') : tr('Dừng nghe')}</Pick>}</div><Pick cls="end" go={() => { go('end'); setOpen('') }}>{tr('Kết thúc buổi diễn')}</Pick></>}</>)}
      </div></div>}
    </div>
  )
}
