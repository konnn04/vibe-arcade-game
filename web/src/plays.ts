/** Máy này đã chơi game nào mấy lần, lần cuối lúc nào: để sảnh đưa game hay chơi lên đầu. */
type Log = Record<string, { n: number; t: number }>
export interface Plays { recent: string[]; most: string[] }
const KEY = 'plays'
const read = (): Log => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {} } catch { return {} } }
export function shelves(log: Log, known: (id: string) => boolean): Plays {
  const ids = Object.keys(log).filter(known), recent = ids.sort((a, b) => log[b].t - log[a].t).slice(0, 6)
  return { recent, most: [...ids].filter((i) => log[i].n > 1).sort((a, b) => log[b].n - log[a].n || log[b].t - log[a].t).slice(0, 6) }
}
export const plays = (known: (id: string) => boolean) => shelves(read(), known)
export function played(id: string, now = Date.now()) {
  const l = read(); l[id] = { n: (l[id]?.n ?? 0) + 1, t: now }
  try { localStorage.setItem(KEY, JSON.stringify(l)) } catch { /* trình duyệt chặn lưu */ }
}
