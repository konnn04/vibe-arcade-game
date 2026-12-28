import { pick, type Rng } from '@arcade/sdk'
import { isWolf, ROLES, type Role, type Say } from './rules'

/**
 * Đầu óc của máy. Chỉ nhận được những gì một người chơi thật biết: lời khai, lá phiếu, người chết (và vai nếu làng cho lật),
 * cộng với phần riêng của chính nó (vai mình, bầy sói, quẻ đã gieo, người yêu). Không bao giờ đọc vai của người khác.
 */
export interface Claim { i: number; d: number; by: number; k: Say; t?: number; r?: Role }
/** Một lá phiếu công khai: kind nom là đề cử, judge là treo (to = người bị xử, yes) hay tha. */
export interface Ballot { d: number; by: number; kind: 'nom' | 'judge'; to: number; yes?: boolean }
export interface Know {
  me: number; role: Role; day: number; alive: boolean[]
  claims: Claim[]; ballots: Ballot[]
  /** Người đã chết: vai nếu được lật, night là chết trong đêm. */
  dead: { i: number; night: boolean; role: Role | null }[]
  mates: number[]; seen: Map<number, boolean>; lover: number
  noise: number[]; r: Rng
}
export interface Line { k: Say; t?: number; r?: Role }

const alive = (k: Know) => k.alive.flatMap((a, i) => (a && i !== k.me ? [i] : []))
const best = <T>(list: T[], f: (x: T) => number) => { let out: T | undefined, top = -1e9; for (const x of list) { const v = f(x); if (v > top) { top = v; out = x } } return out }

/** Ai đang đáng ngờ, tính lại từ đầu mỗi lần. priv=false là nhìn như người ngoài (sói dùng để biết mình bị nghi tới đâu). */
export function suspicion(k: Know, priv = true): number[] {
  const n = k.alive.length, sus = k.noise.map((x) => x * 0.8), known = new Map(k.dead.filter((d) => d.role).map((d) => [d.i, d.role!]))
  const seers = new Set(k.claims.filter((c) => c.k === 'soi' || c.k === 'sach' || (c.k === 'role' && c.r === 'tientri')).map((c) => c.by))
  const cred = new Map<number, number>()
  for (const s of seers) {
    let c = seers.size > 1 ? 0.55 : 1
    if (known.has(s) && known.get(s) !== 'tientri') c = 0
    if (k.dead.some((d) => d.i === s && d.night)) c = 1.4
    for (const q of k.claims) if (q.by === s && q.t !== undefined && known.has(q.t) && ((q.k === 'soi' && !isWolf(known.get(q.t)!)) || (q.k === 'sach' && isWolf(known.get(q.t)!)))) { c = 0; sus[s] += 2.5 }
    if (priv && s !== k.me) {
      if (k.role === 'tientri') { c = 0; sus[s] += 5 }
      for (const q of k.claims) if (q.by === s && q.k === 'soi' && (q.t === k.me ? !isWolf(k.role) : q.t === k.lover)) { c = 0; sus[s] += 5 }
    }
    cred.set(s, c)
  }
  // Hai người cùng nhận một vai chỉ có một
  for (const r of ['tientri', 'phuthuy', 'baove', 'lytruong', 'thosan'] as Role[]) {
    const who = new Set(k.claims.filter((c) => c.k === 'role' && c.r === r).map((c) => c.by))
    if (who.size > 1) for (const w of who) sus[w] += 1.2
    if (priv && k.role === r) for (const w of who) if (w !== k.me) sus[w] += 4
  }
  const said = new Set<string>()
  for (const c of k.claims) {
    const key = c.by + c.k + c.t; if (said.has(key)) continue; said.add(key)
    const w = Math.max(0, 1 - Math.max(0, sus[c.by]) / 5)
    if (c.t === undefined) continue
    if (c.k === 'soi') { sus[c.t] += 3.6 * (cred.get(c.by) ?? 0) }
    else if (c.k === 'sach') sus[c.t] -= 2.6 * (cred.get(c.by) ?? 0)
    else if (c.k === 'nghi' || c.k === 'xao') sus[c.t] += 0.45 * w
    else if (c.k === 'tin' || c.k === 'gac' || c.k === 'cuu') sus[c.t] -= 0.35 * w
  }
  // Soi lại lá phiếu khi đã biết người chết là ai
  for (const d of k.dead) {
    const wolf = d.role ? isWolf(d.role) : null
    for (const b of k.ballots) {
      if (b.to !== d.i) continue
      const hit = b.kind === 'nom' || b.yes
      if (wolf === true) sus[b.by] += hit ? -0.4 : 0.6
      else if (wolf === false) { if (hit && !d.night) sus[b.by] += 0.2 }
      // Không lật vai: người chết đêm chắc không phải sói
      if (wolf === null && d.night && hit) sus[b.by] += 0.3
    }
    for (const c of k.claims) if (c.by === d.i && c.t !== undefined && (c.k === 'nghi' || c.k === 'soi') && d.night) sus[c.t] += 0.6
  }
  if (priv) {
    for (const [i, w] of k.seen) sus[i] += w ? 12 : -12
    if (k.lover >= 0) sus[k.lover] -= 20
    if (!isWolf(k.role)) sus[k.me] = -20
  }
  for (let i = 0; i < n; i++) if (!Number.isFinite(sus[i])) sus[i] = 0
  return sus
}

/** Chọn người để đề cử; -1 là bỏ qua. */
export function nominate(k: Know): number {
  const list = alive(k), r = k.r
  if (!list.length) return -1
  if (isWolf(k.role) || k.role === 'caotinh') {
    const pub = suspicion(k, false), others = list.filter((i) => !k.mates.includes(i) && i !== k.lover)
    const mate = k.mates.find((i) => k.alive[i] && pub[i] > 4)
    if (mate !== undefined && r() < 0.3) return mate
    return best(others, (i) => pub[i] + r() * 1.2) ?? -1
  }
  if (k.role === 'khung' && r() < 0.6) return pick(r, list)
  const sus = suspicion(k), top = best(list.filter((i) => i !== k.lover), (i) => sus[i] + r() * 0.6)
  if (top === undefined) return -1
  return sus[top] < 0.55 && k.day <= 1 && r() < 0.6 ? -1 : top
}

/** true: treo. */
export function judge(k: Know, acc: number): boolean {
  const r = k.r
  if (acc === k.lover) return false
  if (isWolf(k.role) || k.role === 'caotinh') { if (k.mates.includes(acc)) return suspicion(k, false)[acc] > 6 && r() < 0.35; return r() < 0.85 }
  if (k.role === 'khung') return r() < 0.7
  if (k.role === 'satnhan') return r() < 0.75
  return suspicion(k)[acc] + (r() - 0.5) * 1.6 > 0.7
}

/** Những câu máy muốn nói trong buổi bàn cãi hôm nay. accused: đang bị đưa ra xử. */
export function speak(k: Know, told: Set<number>, claimed: Role | null, accused = false): Line[] {
  const r = k.r, list = alive(k), out: Line[] = []
  if (!list.length) return out
  const wolf = isWolf(k.role) || k.role === 'caotinh', sus = suspicion(k, !wolf), pub = suspicion(k, false)
  const others = list.filter((i) => !k.mates.includes(i) && i !== k.lover)
  const heat = k.claims.filter((c) => c.d === k.day && c.t === k.me && (c.k === 'nghi' || c.k === 'soi' || c.k === 'xao')).length
  const hot = accused || heat > 0 || pub[k.me] > 3
  if (k.role === 'tientri') {
    const fresh = [...k.seen].filter(([i]) => !told.has(i)), found = fresh.some(([i, w]) => w && k.alive[i])
    if ((found && r() < 0.9) || (hot && fresh.length) || (k.day >= 3 && r() < 0.5) || claimed === 'tientri') {
      if (claimed !== 'tientri') out.push({ k: 'role', r: 'tientri' })
      for (const [i, w] of fresh.sort((a, b) => Number(b[1]) - Number(a[1]))) { out.push({ k: w ? 'soi' : 'sach', t: i }); told.add(i) }
      return out
    }
  } else if (wolf || k.role === 'khung') {
    // Sói (và Thằng Khùng) thỉnh thoảng giả Thầy Bói, nhất là khi bị dí
    const rival = k.claims.find((c) => c.k === 'role' && c.r === 'tientri' && c.by !== k.me && !k.mates.includes(c.by))
    const taken = k.claims.some((c) => c.k === 'role' && c.r === 'tientri' && k.mates.includes(c.by))
    const bluff = claimed === 'tientri' || (!taken && k.day >= 2 && r() < (hot ? 0.6 : rival ? 0.5 : 0.1))
    if (bluff && others.length) {
      const t = rival && !told.has(rival.by) && k.alive[rival.by] ? rival.by : pick(r, others.filter((i) => !told.has(i)).length ? others.filter((i) => !told.has(i)) : others)
      told.add(t)
      if (claimed !== 'tientri') out.push({ k: 'role', r: 'tientri' })
      out.push({ k: (rival && t === rival.by) || r() < 0.55 ? 'soi' : 'sach', t })
      return out
    }
  } else if ((k.role === 'phuthuy' || k.role === 'baove') && hot && claimed !== k.role && r() < 0.6) out.push({ k: 'role', r: k.role })
  if (hot && r() < 0.75) out.push(accused && k.role !== 'dan' && !wolf && ROLES[k.role].camp === 'lang' && claimed !== k.role && r() < 0.5 ? { k: 'role', r: k.role } : { k: r() < 0.6 ? 'dan' : 'tha' })
  if (accused) { const foe = k.claims.filter((c) => c.d === k.day && c.t === k.me).at(-1); if (foe && r() < 0.6) out.push({ k: 'xao', t: foe.by }); return out }
  const top = best(wolf ? others : list, (i) => sus[i] + r() * 1.4)
  if (top !== undefined && r() < 0.65) out.push({ k: heat && r() < 0.3 ? 'xao' : 'nghi', t: top })
  if (r() < 0.22) { const low = best(list, (i) => -sus[i] + r() * 1.5); if (low !== undefined && low !== top) out.push({ k: 'tin', t: low }) }
  if (k.day <= 2 && r() < 0.1) out.push({ k: r() < 0.5 ? 'khai' : 'cho' })
  return out
}

/** Sói chọn mồi: kẻ xưng phép và người được tin trước. */
export function prey(k: Know): number {
  const pub = suspicion(k, false), r = k.r, list = alive(k).filter((i) => !k.mates.includes(i) && i !== k.lover)
  const rank = (i: number) => (k.claims.some((c) => c.by === i && c.k === 'role' && c.r === 'tientri') ? 5 : k.claims.some((c) => c.by === i && c.k === 'role' && c.r !== 'dan') ? 2.5 : 0) - pub[i] * 0.45 + r() * 3
  return best(list, rank) ?? -1
}
