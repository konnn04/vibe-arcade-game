import { loadParts } from '@arcade/kit3d'
import arms from '../fps/assets/models.glb?url'
import things from '../hide/assets/models.glb?url'
/** Mẫu Blender dùng chung với Đấu Trường Sơn Màu và Đồ Vật Trốn Tìm. */
export const [gear, stuff] = await Promise.all([loadParts(arms), loadParts(things)])
