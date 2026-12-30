const files = import.meta.glob(['../art/**/*.svg', '../art/**/*.webp'], { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const urls: Record<string, string> = Object.fromEntries(Object.entries(files).map(([k, v]) => [k.replace('../art/', '').replace(/\.\w+$/, ''), v]));
/** Ví dụ `tiles/prop_bay`, `cards/bonus`. */
export const imageUrl = (slot: string): string | undefined => urls[slot];

const images = new Map<string, Promise<HTMLImageElement | null>>();
/** Hình lỗi thì trả về null, ván vẫn chạy. */
export function loadImage(url: string | undefined): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  let hit = images.get(url);
  if (!hit) {
    hit = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
    images.set(url, hit);
  }
  return hit;
}
