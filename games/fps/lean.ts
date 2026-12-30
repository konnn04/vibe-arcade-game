import { useRef, useState } from 'react'
import { buzz } from '@arcade/sdk/controls'

/**
 * Nút Ngắm kiêm nghiêng đầu: giữ rồi kéo ngang là nghiêng về phía đó, buông ra vẫn nghiêng.
 * Kéo ngược lại để đứng thẳng, kéo thêm nữa thì nghiêng sang bên kia. Chạm không kéo vẫn là bật tắt ngắm.
 */
export function useLean(aiming: () => boolean, aim: (on: boolean) => void, set: (ln: number) => void) {
  const [ln, show] = useState(0), q = useRef({ ln: 0, x: 0, fresh: false, moved: false }), STEP = 24
  const go = (v: number) => { if (v === q.current.ln) return; q.current.ln = v; show(v); set(v) }
  return {
    ln,
    down(d: boolean) {
      const o = q.current
      if (d) { o.x = 0; o.moved = false; o.fresh = !aiming(); if (o.fresh) aim(true) } else if (!o.fresh && !o.moved) { aim(false); go(0) }
    },
    drag(dx: number) {
      const o = q.current; if (Math.abs(dx - o.x) < STEP) return
      const s = Math.sign(dx - o.x); o.x = dx; o.moved = true
      if (!aiming()) aim(true)
      if (o.ln !== s) { go(o.ln + s); buzz(8) }
    },
    reset() { go(0) },
  }
}
