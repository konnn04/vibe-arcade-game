import { useEffect } from 'react'

/** Mỗi phòng chỉ giữ một khoá khi tab đang hiển thị, kể cả sau khi trở lại từ nền. */
export function keepScreenOn() {
  if (!navigator.wakeLock) return
  let lock: WakeLockSentinel | undefined
  let active = true, pending = false, retry = 0, delay = 1500
  const release = () => {
    clearTimeout(retry)
    const old = lock
    lock = undefined
    if (old) void old.release().catch(() => {})
  }
  const later = () => {
    if (!active || document.hidden) return
    clearTimeout(retry)
    retry = window.setTimeout(acquire, delay)
    delay = Math.min(30000, delay * 2)
  }
  async function acquire() {
    if (!active || document.hidden || pending || lock) return
    clearTimeout(retry)
    pending = true
    try {
      const next = await navigator.wakeLock.request('screen')
      lock = next
      if (!active || document.hidden) return release()
      const lost = () => {
        if (lock !== next) return
        lock = undefined
        later()
      }
      if (next.released) return lost()
      next.addEventListener('release', lost, { once: true })
      delay = 1500
    } catch { later() } finally { pending = false }
  }
  const hide = () => { active = false; release() }
  const show = () => { active = true; void acquire() }
  const visible = () => document.hidden ? release() : void acquire()
  const triggers = ['focus', 'pointerdown', 'keydown']
  for (const event of triggers) window.addEventListener(event, acquire)
  document.addEventListener('visibilitychange', visible)
  window.addEventListener('pagehide', hide)
  window.addEventListener('pageshow', show)
  void acquire()
  return () => {
    hide()
    for (const event of triggers) window.removeEventListener(event, acquire)
    document.removeEventListener('visibilitychange', visible)
    window.removeEventListener('pagehide', hide)
    window.removeEventListener('pageshow', show)
  }
}

export function useScreenWakeLock() {
  useEffect(keepScreenOn, [])
}
