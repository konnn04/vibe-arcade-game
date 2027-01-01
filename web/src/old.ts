// Trình duyệt trên TV thường cũ vài năm (Samsung 2022 là Chrome 85), thiếu mấy hàm này
const def = (o: any, k: string, f: unknown) => { if (!o[k]) Object.defineProperty(o, k, { value: f, writable: true, configurable: true }) }
function at(this: any, i: number) { i = Math.trunc(i) || 0; return this[i < 0 ? i + this.length : i] }
for (const C of [Array, String, Object.getPrototypeOf(Uint8Array)]) def(C.prototype, 'at', at)
def(Object, 'hasOwn', (o: object, k: PropertyKey) => Object.prototype.hasOwnProperty.call(o, k))
// translate, scale, rotate đặt từ JS: gộp vào transform
if (typeof CSS !== 'undefined' && !CSS.supports('translate', '1px')) {
  const keep = new WeakMap<CSSStyleDeclaration, Record<string, string>>(), comma = (v: string) => v.trim().replace(/\s+(?![^(]*\))/g, ', ')
  for (const k of ['translate', 'rotate', 'scale']) Object.defineProperty(CSSStyleDeclaration.prototype, k, {
    configurable: true,
    get(this: CSSStyleDeclaration) { return keep.get(this)?.[k] ?? '' },
    set(this: CSSStyleDeclaration, v: string) {
      const m = keep.get(this) ?? {}; m[k] = v == null ? '' : String(v); keep.set(this, m)
      this.transform = ['translate', 'rotate', 'scale'].filter((q) => m[q] && m[q] !== 'none').map((q) => `${q}(${comma(m[q])})`).join(' ')
    },
  })
}
export {}
