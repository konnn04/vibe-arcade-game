import { loadParts } from '@arcade/kit3d'
import arms from '../fps/assets/models.glb?url'
import own from './assets/models.glb?url'
import wood from './assets/trees.glb?url'
import things from '../hide/assets/models.glb?url'
/** Mẫu Blender dùng chung với Đấu Trường Sơn Màu và Đồ Vật Trốn Tìm. */
export const [gear, stuff, kit, green] = await Promise.all([loadParts(arms), loadParts(things), loadParts(own), loadParts(wood)])
