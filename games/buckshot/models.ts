import { loadParts } from '@arcade/kit3d'
import url from './assets/kit.glb?url'
export const parts = await loadParts(url)
