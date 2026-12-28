"""Vẽ lại chữ Việt hai dấu của Baloo 2: bản gốc để dấu thanh dính vào dấu mũ, nên ề đọc thành ê, ế thành ẽ.
Chạy: pip install fonttools brotli; python tools/font/fix.py   (ghi vào web/src/fonts)"""
import sys, unicodedata
from fontTools.ttLib import TTFont
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen

SRC = 'web/node_modules/@fontsource/baloo-2/files/baloo-2-%s-%d-normal.woff2'
GRAVE, ACUTE, HOOK, TILDE = '\u0300', '\u0301', '\u0309', '\u0303'

def tone_glyph(f, ch):
    for n in ({GRAVE: ['grave', 'gravecomb', 'uni0300'], ACUTE: ['acute', 'acutecomb', 'uni0301'], HOOK: ['uni0309', 'hookabovecomb'], TILDE: ['tilde', 'tildecomb', 'uni0303']})[ch]:
        if n in f.getGlyphSet(): return n
    raise SystemExit('thiếu dấu %r trong font' % ch)

def bounds(gs, n):
    b = BoundsPen(gs); gs[n].draw(b); return b.bounds

def main():
    for w in (600, 700):
        v, l = TTFont(SRC % ('vietnamese', w)), TTFont(SRC % ('latin', w))
        vs, ls, vc, lc = v.getGlyphSet(), l.getGlyphSet(), v.getBestCmap(), l.getBestCmap()
        new, top = {}, 0
        for cp, name in vc.items():
            d = unicodedata.normalize('NFD', chr(cp))
            if len(d) != 3 or d[1] not in '\u0302\u0306' or d[2] not in (GRAVE, ACUTE, HOOK, TILDE): continue
            base, mark, tone = d
            hat = 'circumflex' if mark == '\u0302' else 'breve'
            src, sg = (ls, l) if hat in ls else (vs, v)
            ts, tn = next(r for r in (_try(v, tone), _try(l, tone)) if r)
            pen = TTGlyphPen(None)
            bx = bounds(ls, lc[ord(base)]); ls[lc[ord(base)]].draw(DecomposePen(pen, ls))
            hb, tb = bounds(src, hat), bounds(ts, tn)
            # chữ hoa: dấu mũ nằm cao hơn, nhưng dẹt lại để không vọt khỏi dòng
            up = base.isupper(); sx, sy = (.86, .8) if up else (.9, .86); k = .86 if up else .92
            cx = (bx[0] + bx[2]) / 2 + (0 if base != 'a' else -6)
            side = tone != TILDE and mark == '\u0302'
            hw, hh = (hb[2] - hb[0]) * sx, (hb[3] - hb[1]) * sy
            hy = bx[3] + (34 if up else 40)
            hx = cx - hw / 2 - (44 if side else 0)
            src[hat].draw(TransformPen(DecomposePen(pen, src), (sx, 0, 0, sy, hx - hb[0] * sx, hy - hb[1] * sy)))
            tw, th = (tb[2] - tb[0]) * k, (tb[3] - tb[1]) * k
            if side: tx, ty = hx + hw * .5 + (52 if tone == GRAVE else 60), hy + hh * (.72 if tone != HOOK else .55)
            else: tx, ty = cx - tw / 2, hy + hh + (22 if tone == TILDE else 26) - (hh * .45 if mark == '\u0306' and tone != TILDE else 0)
            ts[tn].draw(TransformPen(DecomposePen(pen, ts), (k, 0, 0, k, tx - tb[0] * k, ty - tb[1] * k)))
            new[name] = pen.glyph(); top = max(top, ty + th)
        gl = v['glyf']
        for n, g in new.items():
            gl[n] = g; g.recalcBounds(gl); v['hmtx'][n] = (v['hmtx'][n][0], g.xMin)
        for r in v['name'].names:
            if r.nameID in (1, 3, 4, 6, 16): r.string = str(r).replace('Baloo 2', 'Baloo Viet').replace('Baloo2', 'BalooViet')
        v.flavor = 'woff2'; v.save('web/src/fonts/baloo-viet-%d.woff2' % w)
        print(w, len(new), 'chữ, cao nhất', round(top), 'hhea', v['hhea'].ascent)

def _try(f, tone):
    try: return (f.getGlyphSet(), tone_glyph(f, tone))
    except SystemExit: return None

class DecomposePen(DecomposingRecordingPen):
    """Vẽ glyph (kể cả glyph ghép) thẳng sang bút khác."""
    def __init__(self, out, gs): super().__init__(gs); self.out = out
    def moveTo(self, p): self.out.moveTo(p)
    def lineTo(self, p): self.out.lineTo(p)
    def qCurveTo(self, *p): self.out.qCurveTo(*p)
    def curveTo(self, *p): self.out.curveTo(*p)
    def closePath(self): self.out.closePath()
    def endPath(self): self.out.endPath()

main()
