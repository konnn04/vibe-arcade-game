export interface Snap { tm: number; s: any }

/**
 * Hàng đợi hình của máy xem. Wi-Fi giao gói lúc nhanh lúc chậm, nên vẽ trễ hơn máy chính một quãng vừa đủ
 * để luôn có sẵn hai gói mà nội suy. Mạng êm thì quãng này ngắn, mạng chập chờn thì tự dài ra.
 */
export class Playout {
  delay = 55
  buf: Snap[] = []
  private offset = Infinity
  /** Gói hay tới trễ thêm bao nhiêu so với lúc mạng nhanh nhất. */
  private late = 0
  private gap = 33
  private last = 0
  private t = -Infinity

  push(tm: number, s: any, now: number) {
    const o = now - tm, top = this.buf[this.buf.length - 1]
    // Lệch hẳn đồng hồ: máy chính vừa đổi hoặc tải lại
    if (Math.abs(o - this.offset) > 1500) { this.buf = []; this.offset = o; this.late = 0; this.t = -Infinity } else if (top && tm <= top.tm) return
    else if (top) this.gap += (Math.min(tm - top.tm, 120) - this.gap) * 0.1
    this.offset = o < this.offset ? o : this.offset + (o - this.offset) * 0.004
    const l = Math.min(o - this.offset, 260)
    this.late += (l - this.late) * (l > this.late ? 0.6 : 0.012)
    this.buf.push({ tm, s })
    if (this.buf.length > 40) this.buf.shift()
  }
  /** Hai gói cần nội suy và tỉ lệ; k hơn 1 là đoán tiếp một chút trong lúc đợi gói sau. */
  at(now: number): { a: Snap; b: Snap; k: number } | null {
    if (!this.buf.length) return null
    const dt = this.last ? Math.min(now - this.last, 100) : 0, want = Math.min(260, Math.max(45, this.late + this.gap + 8))
    this.last = now
    // Giãn nhanh, co chậm, để nhịp hình không giật
    this.delay += Math.max(-0.03 * dt, Math.min(0.2 * dt, want - this.delay))
    const t = (this.t = Math.max(this.t, now - this.offset - this.delay)), q = this.buf
    while (q.length > 2 && q[1].tm <= t) q.shift()
    const a = q[0], b = q[1] ?? a, d = b.tm - a.tm
    return { a, b, k: d > 0 ? Math.max(0, Math.min((t - a.tm) / d, 1 + 50 / Math.max(d, 33))) : 1 }
  }
}
