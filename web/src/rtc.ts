/**
 * Đường thẳng giữa màn hình chính và từng máy xem, chỉ chở hình (gói trạng thái).
 * Không vòng qua máy chủ, và mất một gói thì bỏ luôn chứ không bắt các gói sau đợi gửi lại.
 * Không nối được thì mọi thứ vẫn đi đường WebSocket như cũ.
 */
export const canRtc = () => typeof RTCPeerConnection === 'function' && !new URLSearchParams(location.search).has('nortc')
/** Trình duyệt giấu IP nội bộ sau tên .local, nhiều Wi-Fi không tra được; máy chủ biết IP thật nên thay vào. */
export const realIp = (sdp: string, ip?: string) => (ip ? sdp.replace(/[\w-]+\.local/g, ip) : sdp)

async function gathered(pc: RTCPeerConnection) {
  if (pc.iceGatheringState !== 'complete') await new Promise<void>((r) => { const t = setTimeout(r, 1200); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r() } }) })
  return pc.localDescription!.sdp
}

/** Phía máy xem: chủ động gọi, giữ nhịp, đứt thì gọi lại vài lần. */
export class Viewer {
  private pc: RTCPeerConnection | null = null
  private dc: RTCDataChannel | null = null
  private rx = -1e9
  private born = 0
  private tries = 0
  private timer: number
  constructor(private signal: (sdp: string) => void, private onData: (d: any) => void) {
    this.timer = window.setInterval(this.beat, 300)
    void this.call()
  }
  private call = async () => {
    this.drop()
    this.tries++
    this.born = performance.now()
    try {
      const pc = (this.pc = new RTCPeerConnection()), dc = (this.dc = pc.createDataChannel('s', { ordered: false, maxRetransmits: 0 }))
      dc.onmessage = (e) => { this.rx = performance.now(); this.tries = 0; if (e.data !== '1') this.onData(JSON.parse(e.data)) }
      await pc.setLocalDescription(await pc.createOffer())
      const sdp = await gathered(pc)
      if (pc === this.pc) this.signal(sdp)
    } catch { /* trình duyệt chặn: ở lại đường cũ */ }
  }
  async answer(sdp: string, ip?: string) { try { await this.pc?.setRemoteDescription({ type: 'answer', sdp: realIp(sdp, ip) }) } catch { /* trả lời của cuộc gọi cũ */ } }
  /** '2' là đang nghe được máy chính; '1' là chưa, máy chính sẽ gửi hình qua đường cũ. */
  private beat = () => {
    const now = performance.now(), hear = now - this.rx < 1000
    if (this.dc?.readyState === 'open') try { this.dc.send(hear ? '2' : '1') } catch { /* vừa đóng */ }
    if (!hear && now - this.born > 5000 && this.tries < 4) void this.call()
  }
  get live() { return performance.now() - this.rx < 1000 }
  private drop() { this.dc = null; this.pc?.close(); this.pc = null }
  stop() { clearInterval(this.timer); this.drop() }
}

/** Phía màn hình chính. */
export class Caster {
  private peers = new Map<string, { pc: RTCPeerConnection; dc: RTCDataChannel | null; ok: number }>()
  constructor(private signal: (to: string, sdp: string) => void) {}
  async offer(id: string, sdp: string, ip?: string) {
    this.drop(id)
    try {
      const pc = new RTCPeerConnection(), p = { pc, dc: null as RTCDataChannel | null, ok: -1e9 }
      this.peers.set(id, p)
      pc.ondatachannel = ({ channel }) => { p.dc = channel; channel.onmessage = (e) => { if (e.data === '2') p.ok = performance.now(); try { channel.send('1') } catch { /* vừa đóng */ } } }
      await pc.setRemoteDescription({ type: 'offer', sdp: realIp(sdp, ip) })
      await pc.setLocalDescription(await pc.createAnswer())
      const out = await gathered(pc)
      if (this.peers.get(id) === p) this.signal(id, out)
    } catch { this.drop(id) }
  }
  /** true nếu máy đó đang nhận qua đường thẳng. Nghẽn thì bỏ gói này, gói sau mới hơn. */
  send(id: string, json: string) {
    const p = this.peers.get(id)
    if (p?.dc?.readyState !== 'open' || performance.now() - p.ok > 1000) return false
    try { if (p.dc.bufferedAmount < 40_000) p.dc.send(json); return true } catch { return false }
  }
  keep(ids: Set<string>) { for (const id of this.peers.keys()) if (!ids.has(id)) this.drop(id) }
  private drop(id: string) { this.peers.get(id)?.pc.close(); this.peers.delete(id) }
  stop() { this.keep(new Set()) }
}
