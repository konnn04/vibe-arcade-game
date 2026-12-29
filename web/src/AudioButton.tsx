import { useRef, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { tr } from '@arcade/sdk'
import { getMuted, setMuted, subscribeAudio, unlockAudio } from '@arcade/sdk/audio'
import { IconButton } from '@arcade/sdk/controls'

export function AudioButton() {
  const panel = useRef<HTMLDialogElement>(null)
  const muted = useSyncExternalStore(subscribeAudio, getMuted)
  const label = tr('Âm thanh')
  return <>
    <IconButton icon={muted.music && muted.effects ? 'mute' : 'sound'} label={label}
      onClick={() => { unlockAudio(); panel.current?.showModal() }} />
    {createPortal(
      <dialog className="audio-panel" ref={panel} aria-label={label}
        onKeyDown={(e) => e.stopPropagation()}
        onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close() }}>
        <div>
          <header><h2>{label}</h2><button aria-label={tr('Đóng')} onClick={() => panel.current?.close()}>×</button></header>
          {(['music', 'effects'] as const).map((channel) => {
            const name = channel === 'music' ? tr('Nhạc nền') : tr('Hiệu ứng âm thanh')
            return <button key={channel} role="switch" aria-label={name} aria-checked={!muted[channel]}
              onClick={() => setMuted(channel, !muted[channel])}>
              {name}<span>{muted[channel] ? tr('Tắt') : tr('Bật')}</span>
            </button>
          })}
        </div>
      </dialog>, document.body)}
  </>
}
