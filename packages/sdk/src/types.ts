import type { ComponentType } from 'react'
import type { Text } from './i18n'

export interface Caps {
  touch: boolean
  gyro: boolean
  vibrate: boolean
  audio: boolean
}

export interface GamePlayer {
  id: string
  slot: number
  name: string
  color: string
  bot: boolean
  online: boolean
  /** Đội đã xếp ở phòng chờ, chỉ có khi game khai teams. */
  team?: number
  /** Kiểu điều khiển riêng đã chốt khi bắt đầu ván. */
  control?: string
}

export type Options = Record<string, string>
/** Tiến trình lưu trên máy đang làm màn hình chính, riêng từng game. */
export type Save = Record<string, number>
export interface OptionChoice { value: string; label: string; /** Lời giải thích; thường viết ở help.ts, chỉ ghi ở đây khi lấy từ dữ liệu có sẵn. */ desc?: string; locked?(s: Save): boolean; /** Kỷ lục hiện cạnh tên, ví dụ số sao. */ mark?(s: Save): string }
export interface GameOption {
  id: string
  label: string
  desc?: string
  /** Giá trị cho phép mỗi tay cầm tự chọn một trong các kiểu còn lại. */
  individual?: string
  choices: OptionChoice[]
  default: string
  /** Chỉ hiện khi hợp với các lựa chọn khác. */
  when?(o: Options): boolean
  /** Đổi mục này thì cảnh nền của menu phải dựng lại. */
  scene?: boolean
  /** Nhiều mục cùng nhóm (như bật tắt từng vai) gom vào một ô, bấm mới mở ra. */
  group?: string
  /** Hình của mục bật tắt, chuỗi SVG. */
  art?: string
  /** Nút thêm lựa chọn của riêng mình, ví dụ nạp một bài nhạc. Trả về giá trị vừa thêm. */
  add?: { label: string; accept: string; note: string; remove?(id: string): Promise<void>; run(f: File, say: (t: Text) => void): Promise<string> }
}

/** Kết quả xem thử một bộ thiết lập trước khi chơi. lean: -1 nghiêng hẳn về left, 1 nghiêng hẳn về right. */
export interface SetCheck { tone: 'ok' | 'warn' | 'bad'; title: Text; verdict: string; lean: number; left: string; right: string; cards: { name: string; n: number; hue: string }[]; notes: Text[] }
/** n đội, mỗi đội tối đa size người thật. even: chia đều. both: đội nào cũng phải có người (hoặc máy của phòng) mới bắt đầu. */
export interface TeamPlan { n: number; size: number; even?: boolean; both?: boolean }
export type Kind = 'action' | 'race' | 'party' | 'team' | 'board' | 'card'
/** Phần nhẹ, luôn được nạp để vẽ sảnh. Không import three hay code game ở đây. */
export interface GameManifest {
  /** GitHub usernames, or ai:<name> for an AI assistant. */
  contributors: string[]
  id: string
  title: string
  tagline: string
  accent: string
  howto: string[]
  orientation: 'landscape' | 'portrait'
  /** Chiều cầm máy đổi theo tuỳ chọn thì khai thêm hàm này. */
  way?(o: Options, me?: GamePlayer): 'landscape' | 'portrait'
  usesTilt: boolean
  /** Tay cầm có nút dời chỗ được (dùng PadArea). */
  pad?: boolean
  /** Nhóm để lọc ở sảnh. */
  kind: Kind
  /** Từ khoá tìm thêm, ví dụ tên quen gọi. */
  tags?: string
  minPlayers: number
  /** Số người thật tối đa với bộ tuỳ chọn đang chọn. */
  maxPlayers(o: Options): number
  /** Tổng số chỗ gồm cả máy. */
  maxSeats(o: Options): number
  options: GameOption[]
  /** Chế độ này cho người chơi tự xếp đội trước trận. */
  teams?(o: Options): TeamPlan | null
  /** Có thì máy chơi cùng đúng là những nhân vật này, bỏ qua số máy đã chọn. */
  cast?(o: Options): string[] | null
  /** Lựa chọn khi mở lại game, ví dụ tới màn chưa chơi. */
  resume?(s: Save): Options
  /** true: hình 3D hiện trên điện thoại từng người. */
  /** Xem thử thiết lập có hợp lý không. players gồm cả máy. tone bad thì phải bấm Bắt đầu hai lần. */
  check?(o: Options, players: number): SetCheck | null
  /** Điện thoại có nút ném gạch, tặng hoa. View phải có seatAt. */
  toss?: boolean
  phoneView(o: Options): boolean
  /** Ván này điều khiển bằng cam điện thoại: điện thoại được nhắc vào bằng https từ trước. */
  cam?(o: Options): boolean
  /** Nạp thêm lựa chọn lưu trên máy chủ, gọi mỗi khi mở game hoặc gặp lựa chọn lạ. */
  boot?(): Promise<void>
}

export interface ResultRow { id: string; name: string; color: string; rank: number; detail: Text }
export interface GameResult { title: Text; rows: ResultRow[]; /** Có thì hiện nút chơi tiếp với lựa chọn này. */ next?: Options; /** Chữ trên nút chơi tiếp. */ nextText?: Text; /** Dữ liệu đưa sang trận kế của giải, trả lại ở HostCtx.carry. Bỏ khi về menu. */ carry?: string }

export interface HostCtx {
  players: GamePlayer[]
  options: Options
  seed: number
  carry?: string
  /** best: chỉ ghi khi lớn hơn ('max') hoặc nhỏ hơn ('min') kỷ lục cũ. */
  setSave(k: string, v: number, best?: 'max' | 'min'): void
  vibrate(id: string, pattern: number | number[]): void
  /** Phát tiếng ở loa điện thoại của người chơi. */
  sound(id: string, name: string): void
  end(r: GameResult): void
}

/** Luật chơi, chạy trên màn hình chính. Không đụng DOM hay three để test được bằng Node. */
export interface GameHost<S = any> {
  state: S
  step(dt: number): void
  /** Máy khựng thì chạy bù tối đa bấy nhiêu giây, mặc định 0,1. Game theo nhạc cần nhiều hơn để không lệch bài. */
  catchUp?: number
  input(id: string, data: any): void
  /** Dữ liệu riêng cho tay cầm của một người. Chỉ được gửi khi thay đổi. */
  hud(id: string): unknown
  snapshot(): S
  setOnline(id: string, online: boolean): void
}

export interface ViewCtx {
  players: GamePlayer[]
  options: Options
  /** tv: màn hình chung; phone: hình riêng trên điện thoại; spectate: TV xem khi hình nằm ở điện thoại. */
  mode: 'tv' | 'phone' | 'spectate'
  focus?: string
}
export interface GameView<S = any> {
  render(state: S, dt: number): void
  /** Đầu của người ngồi ghế i nằm đâu trên cảnh (px). Có thì được ném gạch, tặng hoa cho nhau. */
  seatAt?(i: number): [number, number] | null
  /** Người ở ghế i vừa bị chọc (good: false) hoặc được tặng. */
  react?(i: number, good: boolean): void
  resize(): void
  dispose(): void
}

export interface ScreenModule<S = any> {
  createHost(ctx: HostCtx): GameHost<S>
  createView(el: HTMLElement, ctx: ViewCtx): GameView<S>
  interpolate(a: S, b: S, t: number): S
}

export interface ControllerProps<H = any> {
  paused?: boolean
  send(data: unknown): void
  hud: H | null
  me: GamePlayer
  players: GamePlayer[]
  options: Options
  caps: Caps
  /** Đường vào lại đúng chỗ này bằng https, khi đang ở http. */
  secure?: string
}
export interface ControllerModule { default: ComponentType<ControllerProps> }
