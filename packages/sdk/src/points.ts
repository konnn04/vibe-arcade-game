/** Điểm mang từ trận này sang trận sau trong một giải: "id=10,id2=8". */
export const packPoints = (m: Map<string, number>) => [...m].map(([k, v]) => `${k}=${v}`).join()
export const readPoints = (s = '') => new Map(s.split(',').filter(Boolean).map((q) => { const i = q.lastIndexOf('='); return [q.slice(0, i), Number(q.slice(i + 1)) || 0] as [string, number] }))
