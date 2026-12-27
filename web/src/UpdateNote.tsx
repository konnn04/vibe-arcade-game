import { useEffect, useState } from 'react'
import { tr } from '@arcade/sdk'
import { getInfo, type Info } from './net'

/** Nhắc có bản mới. Chỉ hiện trên chính máy chủ, vì chỉ máy đó cần cập nhật. */
export function UpdateNote() {
  const [u, setU] = useState<Info['update']>(null)
  useEffect(() => {
    if (!['localhost', '127.0.0.1'].includes(location.hostname)) return
    const f = () => void getInfo().then((i) => setU(i.update)).catch(() => {})
    f()
    const t = setInterval(f, 10_000) // server vừa mở thì chưa kịp hỏi xong
    return () => clearInterval(t)
  }, [])
  return u ? <a className="update" href={u.url} target="_blank" rel="noreferrer">{tr('Có bản mới {0}, bấm để tải', u.version)}</a> : null
}
