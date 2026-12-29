import type { Save } from '@arcade/sdk'

// Giữ nguyên khoá cũ để không mất tiến độ khi nâng phiên bản.
const memory = new Map<string, Save>()
function valid(value: unknown): value is Save {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    Object.entries(value).every(([k, v]) => k.length <= 128 && !(k in Object.prototype) && Number.isFinite(v))
}
function parse(raw: string | null) {
  if (raw) try {
    const data = JSON.parse(raw)
    if (valid(data)) return data
  } catch { /* thử bản dự phòng */ }
}

export function readSave(id: string): Save {
  const current = memory.get(id)
  if (current) return current
  try { return parse(localStorage.getItem('save-' + id)) ?? parse(localStorage.getItem('backup-' + id)) ?? {} }
  catch { return {} }
}

export function writeSave(id: string, data: Save) {
  if (!valid(data)) return false
  try {
    const prev = localStorage.getItem('save-' + id)
    if (parse(prev)) {
      try { localStorage.setItem('backup-' + id, prev!) } catch { /* ưu tiên bản mới */ }
    }
    localStorage.setItem('save-' + id, JSON.stringify(data))
    memory.delete(id)
    return true
  } catch {
    memory.set(id, data)
    return false
  }
}

export function exportProgress(ids: string[]) {
  const saves: Record<string, Save> = {}
  for (const id of ids) {
    const data = readSave(id)
    if (Object.keys(data).length) saves[id] = data
  }
  return { format: 'arcade-progress-1', saves }
}

export function parseProgress(raw: string, ids: string[]) {
  const data = JSON.parse(raw)
  if (data?.format !== 'arcade-progress-1' || !data.saves || typeof data.saves !== 'object' || Array.isArray(data.saves)) throw Error()
  const entries: [string, Save][] = []
  for (const [id, save] of Object.entries(data.saves)) {
    if (!ids.includes(id)) continue
    if (!valid(save)) throw Error()
    if (Object.keys(save).length) entries.push([id, save])
  }
  if (!entries.length) throw Error()
  return entries
}
