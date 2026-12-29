/** Bài nhạc người chơi tự thêm: phân tích ngay trong trình duyệt, cất trên máy chủ để TV và mọi điện thoại cùng dùng. */
import { msg, type OptionChoice, type Text } from '@arcade/sdk'
import { analyze, mono, type Track } from './analyze'
import { recorded, SONGS } from './songs'
interface Own { id: string; name: string; tr: Track; hard: number }
const COL: [string, string][] = [['#ff4fa0', '#3fc8ff'], ['#7be05a', '#ffc12e'], ['#a45ae8', '#ff8a4a'], ['#2fd6c4', '#ff5a8a']]
let list: OptionChoice[] = []
export const bind = (l: OptionChoice[]) => { list = l }
const okTrack = (t: any): t is Track => !!t && t.bpm > 40 && t.bpm < 260 && typeof t.off === 'number' && /^[cAB]{1,120}$/.test(t.form) && [t.lo, t.hi, t.pit].every((s) => typeof s === 'string' && /^\d+$/.test(s) && s.length === t.form.length * 64) && (t.len === undefined || (typeof t.len === 'string' && /^[0-9a-g]+$/.test(t.len) && t.len.length === t.form.length * 64))
function learn(o: Own) {
  if (!okTrack(o?.tr) || !/^u-[a-z0-9]+$/.test(o.id) || SONGS.some((s) => s.id === o.id)) return
  const name = String(o.name).slice(0, 96); SONGS.push(recorded(o.id, name, '', `/api/songs/${o.id}.snd`, o.tr, COL[SONGS.length % 4], o.hard | 0)); list.push({ value: o.id, label: '♪ ' + name })
}
const own = /^u-[a-z0-9]+$/
function forget(id: string) {
  if (!own.test(id)) return
  const a = SONGS.findIndex(s => s.id === id), b = list.findIndex(c => c.value === id)
  if (a >= 0) SONGS.splice(a, 1)
  if (b >= 0) list.splice(b, 1)
}
let revision = 0
export async function boot() {
  const current = ++revision
  const r = await fetch('/api/songs', { signal: AbortSignal.timeout(4000), cache: 'no-store' })
  if (!r.ok) return
  const songs = await r.json() as Own[]
  if (revision !== current || !Array.isArray(songs)) return
  for (const c of [...list]) if (own.test(c.value) && !songs.some(s => s?.id === c.value)) forget(c.value)
  for (const o of songs) learn(o)
}
export async function remove(id: string) {
  if (!own.test(id)) throw Error()
  const r = await fetch(`/api/songs/${id}.json`, { method: 'DELETE' })
  if (!r.ok) throw Error()
  revision++
  forget(id)
}
export async function add(f: File, say: (t: Text) => void) {
  if (f.size > 24e6) throw new Error('Tệp lớn quá, chọn bài dưới 24 MB.')
  say('Đang nghe bài nhạc…'); const raw = await f.arrayBuffer(); let b: AudioBuffer
  try { b = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(raw.slice(0)) } catch { throw new Error('Không đọc được tệp này, thử tệp mp3 khác.') }
  if (b.duration < 30) throw new Error('Bài ngắn quá, cần ít nhất 30 giây.')
  say('Đang tìm nhịp…'); await new Promise((r) => setTimeout(r, 60))
  const n = Math.min(b.length, Math.floor(b.sampleRate * 240)), ch = Array.from({ length: Math.min(2, b.numberOfChannels) }, (_, i) => b.getChannelData(i).subarray(0, n)), tr = analyze(mono(ch, b.sampleRate))
  if (tr.sure < 0.45) throw new Error('Nhịp bài này không đều nên khó nhảy theo, thử bài khác.')
  const id = 'u-' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), o: Own = { id, name: f.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').slice(0, 96), tr, hard: tr.bpm > 140 ? 4 : tr.bpm > 115 ? 2 : 1 }
  say(msg('Nhịp {0}, đang cất bài…', Math.round(tr.bpm))); const put = async (x: string, body: BodyInit) => { const r = await fetch(`/api/songs/${id}.${x}`, { method: 'PUT', body }); if (!r.ok) throw new Error(r.status === 507 ? 'Máy chủ hết chỗ cất nhạc.' : 'Máy chủ không nhận được bài này.') }
  await put('snd', f); await put('json', JSON.stringify(o)); revision++; learn(o); return id
}
