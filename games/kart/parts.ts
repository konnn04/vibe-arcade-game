import { loadParts } from '@arcade/kit3d'
import url from './assets/props.glb?url'
export const parts = await loadParts(url)
