/** Máy chơi. Chỉ nhận đúng những gì một người ngồi ghế đó thấy được: bài của mình, bài chung, chip và hành động. */
import { pick, type Rng } from '@arcade/sdk'
import { suitOf } from '@arcade/cards'
import { deckFor, handScore, holeCount, valueOf, type Style, type Variant } from './rules'

export interface Look {
  variant: Variant; hole: number[]; board: number[]; /** Số đối thủ còn bài. */ foes: number; /** Trong đó số người đã chủ động tố ở ván này. */ raisers: number
  toCall: number; pot: number; stack: number; bet: number; bb: number; minTo: number; maxTo: number; canRaise: boolean
  /** 0 ngồi sớm, 1 ngồi cuối. */ pos: number; /** Số lần đã tố ở vòng này. */ raises: number
}
export interface Move { a: 'fold' | 'check' | 'call' | 'raise'; to?: number }
interface Persona { /** Ngưỡng vào bài, cao là chặt. */ entry: number; /** Ham tố. */ aggro: number; bluff: number; /** Ham theo. */ sticky: number }
export const PERSONA: Record<Style, Persona> = {
  tight: { entry: 0.62, aggro: 0.5, bluff: 0.04, sticky: -0.06 },
  loose: { entry: 0.36, aggro: 0.3, bluff: 0.08, sticky: 0.1 },
  aggro: { entry: 0.46, aggro: 0.8, bluff: 0.16, sticky: 0.02 },
  bluff: { entry: 0.44, aggro: 0.6, bluff: 0.34, sticky: 0 },
  calm: { entry: 0.52, aggro: 0.45, bluff: 0.1, sticky: 0 },
}

/** Sức hai (hay bốn) lá tẩy trước flop, 0..1. */
export function preflop(hole: number[], v: Variant): number {
  if (v === 'omaha') {
    let sum = 0, top = 0
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 4; j++) { const p = pair(hole[i], hole[j], v); sum += p; if (p > top) top = p }
    const suited = new Set(hole.map(suitOf)).size
    return Math.min(1, top * 0.55 + (sum / 6) * 0.65 + (suited === 2 ? 0.08 : suited === 3 ? 0.03 : 0))
  }
  return pair(hole[0], hole[1], v)
}
/** Công thức Chen rút gọn. */
function pair(a: number, b: number, v: Variant) {
  const x = Math.max(valueOf(a), valueOf(b)), y = Math.min(valueOf(a), valueOf(b))
  let p = x === 14 ? 10 : x === 13 ? 8 : x === 12 ? 7 : x === 11 ? 6 : x / 2
  if (x === y) p = Math.max(5, p * 2) + (v === 'short' ? 1 : 0)
  else {
    if (suitOf(a) === suitOf(b)) p += v === 'short' ? 2.5 : 2
    const gap = x - y - 1
    p -= [0, 1, 2, 4, 5][Math.min(4, gap)]
    if (gap <= 1 && x < 12) p += 1
  }
  return Math.max(0, Math.min(1, (p + 1) / 17))
}

/** Phần thắng ước lượng bằng cách chia thử ngẫu nhiên. Đối thủ đã tố thì ít khi cầm bài rác. */
export function equity(r: Rng, hole: number[], board: number[], foes: number, v: Variant, iters: number, raisers = 0, ms = 12): number {
  const dead = new Set([...hole, ...board]), deck = deckFor(v).filter((c) => !dead.has(c)), k = holeCount(v), t0 = performance.now()
  const n = Math.min(foes, Math.floor((deck.length - (5 - board.length)) / k))
  let win = 0, done = 0
  for (; done < iters; done++) {
    if (done % 16 === 15 && performance.now() - t0 > ms) break
    let top = deck.length
    const draw = () => { const j = Math.floor(r() * top), c = deck[j]; deck[j] = deck[--top]; deck[top] = c; return c }
    const hands: number[][] = []
    for (let f = 0; f < n; f++) {
      let h: number[] = []
      for (let tries = 0; tries < 3; tries++) {
        const mark = top
        h = Array.from({ length: k }, draw)
        if (f >= raisers || tries === 2 || preflop(h, v) > 0.38) break
        top = mark
      }
      hands.push(h)
    }
    const b = [...board]
    while (b.length < 5) b.push(draw())
    const mine = handScore(hole, b, v)
    let best = 0, ties = 0
    for (const h of hands) { const s = handScore(h, b, v); if (s > best) { best = s; ties = 1 } else if (s === best) ties++ }
    if (mine > best) win++
    else if (mine === best) win += 1 / (ties + 1)
  }
  return done ? win / done : 0.5
}

/** skill: 0 dễ (hay theo, ít tính), 1 vừa, 2 khó (tính kỹ, đọc vị trí và tỉ lệ pot). folds: tỉ lệ đối thủ hay bỏ, chỉ dựa trên hành động đã thấy. */
export function decide(x: Look, style: Style, skill: number, r: Rng, folds = 0.4): Move {
  const p = PERSONA[style], { toCall, pot, bb } = x, pre = !x.board.length
  const iters = [60, 160, 320][skill] / (x.variant === 'omaha' ? 2.5 : 1)
  const eq = equity(r, x.hole, x.board, x.foes, x.variant, iters, skill ? x.raisers : 0)
  // Sức bài so với số đối thủ: 1 là gấp đôi phần chia đều
  const strong = eq * (x.foes + 1) / 2
  const passive: Move = toCall ? { a: 'fold' } : { a: 'check' }
  const call: Move = toCall ? { a: 'call' } : { a: 'check' }
  const raise = (frac: number): Move => {
    if (!x.canRaise) return call
    const cur = x.bet + toCall
    let to = cur + Math.round(((pot + toCall) * frac) / (bb / 2)) * (bb / 2)
    // Mở bài trước flop theo bội số mù cho giống người thật
    if (pre && x.raises === 0) to = cur + Math.round(bb * (1.5 + frac * 1.6))
    to = Math.max(x.minTo, Math.min(x.maxTo, Math.round(to)))
    if (to > x.maxTo * 0.7) to = x.maxTo
    return { a: 'raise', to }
  }
  const odds = toCall ? toCall / (pot + toCall) : 0
  const noise = (r() - 0.5) * [0.22, 0.1, 0.05][skill]
  const late = skill ? (x.pos - 0.5) * 0.12 : 0

  if (pre) {
    const s = preflop(x.hole, x.variant) + late + noise, need = p.entry + Math.min(0.22, x.raises * 0.09)
    // Chồng ngắn: tất tay hoặc bỏ
    if (skill && x.stack <= bb * 9 && x.canRaise) {
      if (s > p.entry - 0.04 + x.foes * 0.012 || (x.pos > 0.8 && s > 0.36 && !x.raises)) return { a: 'raise', to: x.maxTo }
      return passive
    }
    if (s > need + 0.2 && x.canRaise && r() < 0.45 + p.aggro * 0.5) return raise(x.raises ? 1 : 0.7)
    if (s > need) {
      if (x.canRaise && x.raises === 0 && r() < 0.2 + p.aggro * 0.7) return raise(0.7)
      // Bị tố quá to mà bài không đủ dày thì thôi
      if (toCall > x.stack * 0.3 && s < need + 0.22 && !(skill === 0 && r() < 0.3)) return passive
      return call
    }
    if (!toCall) return x.canRaise && x.pos > 0.6 && r() < p.bluff * 0.6 ? raise(0.7) : call
    if (toCall <= bb && (s > need - 0.14 || r() < p.sticky + (skill === 0 ? 0.35 : 0.05))) return call
    if (x.canRaise && x.raises === 1 && x.pos > 0.7 && r() < p.bluff * 0.18) return raise(1)
    return passive
  }

  if (!toCall) {
    if (x.canRaise && strong + noise > 1.05 && r() < 0.45 + p.aggro * 0.55) return raise(strong > 1.6 ? 0.9 : 0.55)
    if (x.canRaise && strong + noise > 0.82 && r() < p.aggro * 0.6) return raise(0.4)
    // Bịp: hay hơn khi ít người, ngồi cuối và đối thủ hay bỏ
    if (x.canRaise && x.foes <= 2 && r() < p.bluff * (0.4 + x.pos * 0.6) * (skill === 2 ? 0.4 + folds * 1.5 : 1)) return raise(pick(r, [0.5, 0.66, 1]))
    return { a: 'check' }
  }
  const margin = eq + noise + p.sticky + (skill === 0 ? 0.1 : 0) - odds
  const big = toCall > Math.max(pot * 0.6, x.stack * 0.35)
  if (x.canRaise && strong + noise > 1.45 && r() < 0.25 + p.aggro * 0.6) return raise(strong > 1.8 ? 1 : 0.7)
  if (x.canRaise && x.foes === 1 && !big && r() < p.bluff * (skill === 2 ? folds * 0.5 : 0.15)) return raise(0.9)
  if (margin > (big ? 0.08 + (p.sticky < 0 ? 0.06 : 0) : 0)) return call
  // Gọi nhẹ tay: đôi khi theo cho rẻ
  if (toCall <= bb && r() < 0.4) return call
  return passive
}
