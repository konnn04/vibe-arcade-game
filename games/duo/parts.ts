import { loadParts } from '@arcade/kit3d'
import url from './assets/props.glb?url'
import temple from './assets/temple.glb?url'
export const parts = { ...(await loadParts(url)), ...(await loadParts(temple)) }
