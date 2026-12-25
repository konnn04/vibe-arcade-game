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
}

export interface OptionChoice { value: string; label: string }
export interface GameOption { id: string; label: string; choices: OptionChoice[]; default: string }
export type Options = Record<string, string>

/** Phần nhẹ, luôn được nạp để vẽ sảnh. Không import three hay code game ở đây. */
export interface GameManifest {
  id: string
  title: string
  tagline: string
  accent: string
  howto: string[]
  orientation: 'landscape' | 'portrait'
  usesTilt: boolean
  minPlayers: number
  /** Số người thật tối đa với bộ tuỳ chọn đang chọn. */
  maxPlayers(o: Options): number
  /** Tổng số chỗ gồm cả máy. */
  maxSeats(o: Options): number
  options: GameOption[]
  /** true: hình 3D hiện trên điện thoại từng người. */
  phoneView(o: Options): boolean
}

export interface ResultRow { id: string; name: string; color: string; rank: number; detail: Text }
export interface GameResult { title: Text; rows: ResultRow[] }

export interface HostCtx {
  players: GamePlayer[]
  options: Options
  seed: number
  vibrate(id: string, pattern: number | number[]): void
  /** Phát tiếng ở loa điện thoại của người chơi. */
  sound(id: string, name: string): void
  end(r: GameResult): void
}

/** Luật chơi, chạy trên màn hình chính. Không đụng DOM hay three để test được bằng Node. */
export interface GameHost<S = any> {
  state: S
  step(dt: number): void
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
  resize(): void
  dispose(): void
}

export interface ScreenModule<S = any> {
  createHost(ctx: HostCtx): GameHost<S>
  createView(el: HTMLElement, ctx: ViewCtx): GameView<S>
  interpolate(a: S, b: S, t: number): S
}

export interface ControllerProps<H = any> {
  send(data: unknown): void
  hud: H | null
  me: GamePlayer
  players: GamePlayer[]
  options: Options
  caps: Caps
}
export interface ControllerModule { default: ComponentType<ControllerProps> }
