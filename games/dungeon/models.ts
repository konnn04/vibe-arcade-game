import { loadParts } from '@arcade/kit3d'
import type * as THREE from 'three'
import url from './assets/dungeon.glb?url'
/** Mẫu dựng bằng assets/build.py. f_ quái, b_ trùm, g_ vũ khí, p_ đồ trong phòng, j_ vật bay, a_ bạn đồng hành. */
export const parts: Record<string, THREE.BufferGeometry> = await loadParts(url)
