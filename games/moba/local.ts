import { useSyncExternalStore } from 'react'
/** Chỗ tay cầm và hình 3D trên cùng một điện thoại nói chuyện với nhau: ngắm chiêu phải hiện ngay, không đợi mạng. */
export const local = { /** Chiêu đang kéo ngắm; x, y dài 0..1. */ aim: null as { i: number; x: number; y: number } | null, /** Cần di chuyển, để tướng của mình chạy ngay. */ mx: 0, my: 0, f: false, pick: -1, pics: [] as string[] }
const subs = new Set<() => void>(); let n = 0
export const setPics = (l: string[]) => { local.pics = l; n++; subs.forEach((f) => f()) }
export const usePics = () => { useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => n); return local.pics }
