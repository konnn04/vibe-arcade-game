import { loadParts } from '@arcade/kit3d'
import url from './assets/models.glb?url'
/** Gói game chỉ sẵn sàng khi mẫu 3D đã tải xong, nên màn hình chờ hiện đúng. */
export const parts = await loadParts(url)
