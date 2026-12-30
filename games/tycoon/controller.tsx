import { useState } from 'react'
import { createPortal } from 'react-dom'
import type { ControllerProps } from '@arcade/sdk'
import { css } from './ui/css'
import { Pad } from './ui/Pad'
/** Giao diện nằm trong vùng riêng để kiểu chữ, nút của ván cờ không lẫn với phần còn lại. */
export default function Controller(p: ControllerProps) {
  const [root, setRoot] = useState<ShadowRoot | null>(null)
  return <div className="ty" style={{ position: 'absolute', inset: 0 }} ref={(e) => { if (e) setRoot(e.shadowRoot ?? e.attachShadow({ mode: 'open' })) }}>{root && createPortal(<><style>{css}</style><Pad {...p} /></>, root as unknown as Element)}</div>
}
