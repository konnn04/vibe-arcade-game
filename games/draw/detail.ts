import { useSyncExternalStore } from 'react'
import { getGfx, onGfx } from '@arcade/sdk'

export const usePaperDetail = () => useSyncExternalStore(onGfx, () => getGfx().detail)
