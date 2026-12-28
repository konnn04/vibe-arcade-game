import type { Notice } from '@arcade/sdk/notice'
import type { Goal } from './guide'
/** Tay cầm và hình trên cùng điện thoại dùng chung: cần đẩy tới đâu con của mình chạy ngay tới đó, việc đang dò tới đâu thì vẽ đường tới đó. */
export const pad = { hud: null as any, mx: 0, my: 0, x: 0, y: 0, a: 0, goal: null as Goal | null, path: [] as [number, number][], dist: -1, notice: null as Notice | null }
