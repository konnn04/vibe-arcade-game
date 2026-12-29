import { useRef, useState } from 'react'
import { tr } from '@arcade/sdk'
import { games } from './registry'
import { exportProgress, parseProgress, writeSave } from './progress'

export function Progress() {
  const input = useRef<HTMLInputElement>(null)
  const [status, setStatus] = useState('')
  const ids = games.map(g => g.id)
  const download = () => {
    const data = exportProgress(ids)
    if (!Object.keys(data.saves).length) return setStatus(tr('Chưa có tiến độ để lưu.'))
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
    link.download = 'arcade-' + new Date().toISOString().slice(0, 10) + '.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10000)
    setStatus('')
  }
  const restore = async (file: File) => {
    try {
      if (file.size > 2_000_000) throw Error()
      const entries = parseProgress(await file.text(), ids)
      if (!confirm(tr('Thay tiến độ của {0} game bằng dữ liệu trong tệp?', entries.length))) return
      const saved = entries.filter(([id, data]) => writeSave(id, data)).length
      setStatus(saved === entries.length ? tr('Đã khôi phục {0} game.', saved) : tr('Bộ nhớ đầy hoặc bị chặn. Một số game chỉ lưu tạm.'))
    } catch { setStatus(tr('Không tìm thấy tiến độ hợp lệ trong tệp.')) }
  }
  return <details className="progress-files">
    <summary>{tr('Tiến độ trên máy này')}</summary>
    <button className="quiet" onClick={download}>{tr('Xuất tệp')}</button>
    <button className="quiet" onClick={() => input.current?.click()}>{tr('Nhập tệp')}</button>
    <input ref={input} hidden type="file" accept=".json" onChange={e => {
      const file = e.target.files?.[0]
      if (file) void restore(file)
      e.target.value = ''
    }} />
    {status && <p role="status">{status}</p>}
  </details>
}
