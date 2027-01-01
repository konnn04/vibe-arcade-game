/** Chơi bằng cam: giữ màn chờ cho tới khi ai cũng bật cam xong, hoặc hết giờ. */
export class CamWait {
  private who = new Set<string>(); private left = 60
  constructor(on: boolean, players: { id: string; bot: boolean; online: boolean }[]) { if (on) for (const p of players) if (!p.bot && p.online) this.who.add(p.id) }
  /** Tay cầm gửi w: 1 khi đang chuẩn bị, 0 khi đã sẵn sàng. */
  note(id: string, d: any) { if (d?.w === 0) this.who.delete(id) }
  drop(id: string) { this.who.delete(id) }
  /** Còn mấy người chưa xong. */
  step(dt: number) { if (this.who.size && (this.left -= dt) <= 0) this.who.clear(); return this.who.size }
}
