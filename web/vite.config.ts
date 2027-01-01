import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))
const version = process.env.APP_VERSION ?? readFileSync(root + 'VERSION', 'utf8').trim()

/** CSS dự phòng cho trình duyệt TV đời cũ: translate, scale, rotate đứng riêng cần Chrome 104, color-mix cần Chrome 111. */
const oldCss = {
  postcssPlugin: 'old-tv',
  Rule(r: any, { AtRule, Rule, Declaration }: any) {
    if (r.old || (r.parent?.type === 'atrule' && /keyframes|supports/.test(r.parent.name + (r.parent.params ?? '')))) return
    r.old = true
    const t: Record<string, string> = {}, mix: any[] = []
    r.each((d: any) => {
      if (d.type !== 'decl') return
      if (['translate', 'rotate', 'scale', 'transform'].includes(d.prop)) t[d.prop] = d.value
      if (/color-mix\(/.test(d.value)) mix.push(d.clone({ value: d.value.replace(/color-mix\(in \w+,\s*((?:var\([^()]*(?:\([^()]*\))?[^()]*\)|#\w+|\w+))[^,]*,[^()]*(?:\([^()]*\))?[^()]*\)/g, '$1') }))
    })
    const args = (v: string) => v.trim().replace(/\s+(?![^(]*\))/g, ', '), out = (cond: string, l: any[]) => { const q = new Rule({ selector: r.selector }); q.old = true; q.append(l); const a = new AtRule({ name: 'supports', params: cond }); a.append(q); r.after(a) }
    if (t.translate || t.rotate || t.scale) out('not (translate: 1px)', [new Declaration({ prop: 'transform', value: [t.translate && t.translate !== 'none' && `translate(${args(t.translate)})`, t.rotate && t.rotate !== 'none' && `rotate(${t.rotate})`, t.scale && t.scale !== 'none' && `scale(${args(t.scale)})`, t.transform && t.transform !== 'none' && t.transform].filter(Boolean).join(' ') || 'none' })])
    if (mix.length) out('not (color: color-mix(in srgb, red, red))', mix)
  },
}

export default defineConfig({
  css: { postcss: { plugins: [oldCss as any] } },
  plugins: [react()],
  define: { __VERSION__: JSON.stringify(version) },
  resolve: { dedupe: ['react', 'react-dom', 'three'] },
  build: { outDir: root + 'host/webdist', emptyOutDir: true, chunkSizeWarningLimit: 900, target: ['chrome85', 'safari15', 'firefox100'] },
  // Khi dev: chạy server Go ở cổng 8080 rồi mở cổng 5173.
  server: { host: true, proxy: { '/api': 'http://localhost:8080', '/ws': { target: 'ws://localhost:8080', ws: true, changeOrigin: true, rewriteWsOrigin: true } } },
})
