import { tr } from '@arcade/sdk'
import type { Hud } from './controller'

export function DanceStatus({ h, tip }: { h: Hud | null; tip: string }) {
  return <>
      <div className="da-top"><b>{h ? h.sc : 0}</b><span>{h ? (h.combo > 4 ? tr('chuỗi {0}', h.combo) : tr('chuẩn {0}%', h.acc)) : ''}</span></div>
      <div className={`da-m ${h?.f ? 'f' : ''}`}><span>{h?.f ? tr('Cao hứng! x2') : h && h.e >= 0 ? tr('Năng lượng {0}', h.e) : tr('Cao hứng')}</span><i><s style={{ width: `${h?.m ?? 0}%` }} /></i></div>
      {h && h.t < 0 && <p className="da-tip">{tip}</p>}
      {h && (h.out > 0 || h.phase !== 'play') && <div className="da-out"><b>{h.phase !== 'play' ? (h.pass < 0 ? tr('Chưa đạt!') : tr('Hết bài!')) : tr('Bạn rời sàn rồi')}</b><span>{h.phase !== 'play' ? tr('chuẩn {0}%', h.acc) : tr('Cổ vũ bạn bè nhé')}</span></div>}
  </>
}
