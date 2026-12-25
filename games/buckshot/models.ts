import { loadParts } from '@arcade/kit3d'
import url from './assets/shotgun.glb?url'
export const parts = await loadParts(url)
