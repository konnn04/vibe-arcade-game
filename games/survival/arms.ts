import * as T from 'three'
import { Builder, furOf } from '@arcade/kit3d'
import { GUNICON, GUNS } from './guns'
import { sfx } from '@arcade/sdk/audio'
import { gunShape, hands, limb, plateShape, TIP } from './craft'
import { MELEE, P_LONG, P_MUTE, P_SIGHT, PAN, SIGHT } from './items'

/** Bóng nghiêng của tay không, chảo, gậy, ống tuýp rồi ống ngắm, băng dài, giảm thanh, khung 24×18 như súng. */
export const HANDICON = [
  'M5 8a2 2 0 0 1 3-1.700V4.500a2 2 0 0 1 3.500-1.300 2 2 0 0 1 3.500.6 2 2 0 0 1 3.500 1.500V11c0 3.500-2.500 6-6 6h-2C7.500 17 5 14.500 5 11z',
  'M8 1a7.500 7.500 0 1 1 0 15A7.500 7.500 0 0 1 8 1zm0 2.500a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM15.500 7H24v3h-8.500z',
  'M1 14.500L20 2l2.500 2.500L3 17z',
  'M1 7.500h15.500V6H19V2h4v14h-4v-4h-2.500v-1.500H1z',
  'M2 5h3V3.500h14V5h3v8h-3v1.500H5V13H2zm7 1.500v5h6v-5zM10 15h4v2h-4z',
  'M8 1h8l1 11-3.500 5H7L9 11zm1.500 2.500V5H15V3.500zm0 3V8h5.700V6.500z',
  'M1 7h5V5h17v8H6v-2H1zm8 0v4h2V7zm4 0v4h2V7zm4 0v4h2V7z',
]
/** Hình của thứ vừa hạ người: súng theo số, đồ đánh gần là -5 trở xuống. */
export const weaponIcon = (w: number): string | undefined => w >= 0 ? GUNICON[w] : w <= -5 ? HANDICON[-5 - w] : undefined
export const weaponName = (w: number) => w >= 0 ? GUNS[w].name : MELEE[-5 - w].name

const pi = Math.PI, steel = '#8f9aa8', dark = '#2a2e38'
function blade(b: Builder, k: number) {
  if (k === 1) { b.cyl(.017, .02, .27, '#6d4127', [0, 0, .06], [pi / 2, 0, 0]).cyl(.012, .012, .1, steel, [0, 0, .23], [pi / 2, 0, 0]).cyl(.165, .135, .035, '#33363f', [0, 0, .42], [0, 0, pi / 2], 22).cyl(.142, .142, .004, '#4d525e', [.019, 0, .42], [0, 0, pi / 2], 22).torus(.162, .008, '#5c626f', [.017, 0, .42], [0, pi / 2, 0]) }
  else if (k === 2) { b.cyl(.024, .017, .82, '#c79a5a', [0, 0, .3], [pi / 2, 0, 0], 9); for (const z of [.02, .25, .47, .66]) b.torus(.021 + z * .004, .005, '#8e6430', [0, 0, z]); b.cyl(.021, .02, .15, '#8a3a2c', [0, 0, -.02], [pi / 2, 0, 0], 9) }
  else { b.cyl(.02, .02, .6, steel, [0, 0, .24], [pi / 2, 0, 0]).cyl(.027, .027, .05, '#6b7482', [0, 0, .5], [pi / 2, 0, 0]).cyl(.029, .029, .17, '#7d8794', [0, 0, .56], undefined).cyl(.033, .033, .03, '#5f6875', [0, .08, .56]).cyl(.033, .033, .03, '#5f6875', [0, -.08, .56]).cyl(.023, .023, .16, dark, [0, 0, 0], [pi / 2, 0, 0]) }
  return b
}
const made = new Map<string, T.BufferGeometry>(), keep = (k: string, f: () => T.BufferGeometry) => { let g = made.get(k); if (!g) made.set(k, g = f()); return g }
/** Chảo 1, gậy 2, ống tuýp 3: tay cầm ở gốc, đầu hướng +z. */
export const bladeShape = (k: number) => keep('b' + k, () => blade(new Builder(), k).build())
const part = (b: Builder, k: number, y: number, z: number, s = 1) => {
  if (k === 0) { for (const d of [-.05, .05]) b.torus(.03 * s, .0055 * s, dark, [0, y, z + d * s]); for (let i = 0; i < 4; i++) { const a = i * pi / 2 + pi / 4; b.box(.009 * s, .009 * s, .1 * s, '#3b404c', [Math.cos(a) * .031 * s, y + Math.sin(a) * .031 * s, z]) } b.box(.026 * s, .014 * s, .1 * s, dark, [0, y - .037 * s, z]).box(.006 * s, .006 * s, .006 * s, '#ff3b2e', [0, y + .031 * s, z - .06 * s]) }
  else if (k === 1) b.box(.032 * s, .15 * s, .055 * s, '#3a3f4b', [0, y, z], [.18, 0, 0]).box(.036 * s, .02 * s, .06 * s, '#ffc344', [0, y - .05 * s, z - .01 * s], [.18, 0, 0])
  else { b.cyl(.023 * s, .023 * s, .19 * s, '#23262f', [0, y, z], [pi / 2, 0, 0], 12); for (const d of [-.07, 0, .07]) b.torus(.0235 * s, .003 * s, '#4c5260', [0, y, z + d * s]) }
}
const tops = new Map<number, number>()
/** Mép trên của khẩu súng, và tầm mắt khi nhìn qua ống ngắm gắn thêm. */
export const topOf = (g: number) => { let h = tops.get(g); if (h === undefined) { const q = gunShape(g); q.computeBoundingBox(); tops.set(g, h = q.boundingBox!.max.y) } return h }
/** Mọi phụ kiện trên một khẩu, gộp một hình. */
export const kitShape = (g: number, at: number) => keep('k' + g + '/' + at, () => {
  const b = new Builder()
  if (at & P_SIGHT) part(b, 0, topOf(g) + .038, .05)
  if (at & P_LONG) part(b, 1, -.13, g === 5 || g === 10 ? -.02 : .13)
  if (at & P_MUTE) part(b, 2, .03, TIP[g] + .06)
  return b.build()
})
/** Món nằm dưới đất. */
export const lootShape = (type: number) => type < SIGHT ? bladeShape(type - PAN + 1) : keep('l' + type, () => { const b = new Builder(); part(b, type - SIGHT, 0, 0, 1.5); return b.build() })

const sleeve = new T.MeshLambertMaterial({ vertexColors: true })
/** Hai nắm tay giơ trước mặt; tay phải nắm món đánh gần nếu có. */
export function fists(k: number, color: string) {
  if (k) { const [r, l] = hands(5, color); l.position.set(.2, -.05, .02); return [r, l] as const }
  const { fur, cloth } = furOf(color)
  return [-1, 1].map((s) => { const b = new Builder().ball(.062, '#2b2f3a', [s * .15, 0, .1], [.95, 1, 1.1]); for (const d of [-.034, -.011, .012, .034]) b.ball(.018, '#3d4350', [s * .15 + d, .016, .16]); limb(b, [s * .15, -.02, .07], [s * .22, -.15, -.16], .046, .058, fur); limb(b, [s * .215, -.14, -.13], [s * .34, -.32, -.5], .068, .092, cloth); return new T.Mesh(b.build(), sleeve) }) as unknown as readonly [T.Mesh, T.Mesh]
}
/** Đường vung: lùi lấy đà rồi quất tới, trả về -0,35 tới 1. */
export const arc = (u: number) => u < 0 || u >= 1 ? 0 : u < .22 ? -.35 * Math.sin(u / .22 * pi / 2) : u < .42 ? -.35 + 1.35 * Math.sin((u - .22) / .2 * pi / 2) : .5 + .5 * Math.cos((u - .42) / .58 * pi)

/** Uống nước và băng tay nhìn từ mắt mình. */
export function aid(color: string, can: T.BufferGeometry, box: T.BufferGeometry, hand: T.Mesh) {
  const { fur, cloth } = furOf(color), mat = new T.MeshLambertMaterial({ vertexColors: true }), root = new T.Group(), sip = new T.Group(), wrap = new T.Group()
  const tin = new T.Mesh(can, mat); tin.scale.setScalar(.42); tin.position.y = -.1; sip.add(tin, hand)
  // Cẳng tay trái chìa ngang, tay phải quấn băng quanh
  const arm = new Builder().ball(.056, fur, [.17, .02, 0], [1.25, .9, .85]); for (const d of [-.03, -.008, .015, .036]) arm.ball(.018, fur, [.225, .02, d], [1.5, .9, .9]); limb(arm, [.14, .015, 0], [-.12, -.03, .02], .044, .056, fur); limb(arm, [-.1, -.03, .02], [-.42, -.13, .1], .072, .1, cloth)
  const left = new T.Mesh(arm.build(), mat), turns = Array.from({ length: 6 }, (_, i) => { const m = new T.Mesh(new Builder().cyl(.056 + (i % 2) * .003, .057, .034, i % 2 ? '#fffaf0' : '#efe6d4', undefined, [0, 0, pi / 2], 16).build(), mat); m.position.set(.1 - i * .031, .008 - i * .005, .003 * i); return m })
  const roll = new T.Group(); roll.add(new T.Mesh(new Builder().cyl(.034, .034, .05, '#fffaf0', undefined, [0, 0, pi / 2], 16).cyl(.012, .012, .054, '#d8cbb2', undefined, [0, 0, pi / 2], 10).build(), mat))
  const grab = new Builder().ball(.05, fur, [.035, -.035, .03], [1, 1.1, 1]); for (const d of [-.02, 0, .02]) grab.ball(.016, fur, [d, .012, .036]); limb(grab, [.05, -.06, .05], [.16, -.24, .2], .042, .056, fur); limb(grab, [.15, -.22, .18], [.27, -.42, .36], .068, .095, cloth); roll.add(new T.Mesh(grab.build(), mat))
  const kit = new T.Mesh(box, mat); kit.scale.setScalar(.42); kit.position.set(-.02, -.27, -.12); kit.rotation.set(.35, .3, 0)
  wrap.add(left, roll, kit, ...turns)
  // Thay giáp: áo giáp ở mép dưới khung, tay trái kéo cổ áo, tay phải nhét mảnh giáp xuống
  const tuck = new T.Group(), chest = new Builder().cyl(.3, .34, .34, '#39414f', [0, -.17, .1], undefined, 20).box(.46, .3, .07, '#4d586a', [0, -.17, -.2]).box(.4, .035, .09, '#222833', [0, -.01, -.19]).box(.13, .05, .03, color, [.12, -.1, -.245]); for (const x of [-.13, .13]) chest.box(.09, .06, .3, '#2b313c', [x, .02, -.05])
  const vest = new T.Mesh(chest.build(), mat), tile = new T.Mesh(plateShape(), mat), hold = new T.Group(), pull = new T.Mesh((() => { const b = new Builder().ball(.055, '#2b2f3a', [0, 0, 0], [1.2, .85, 1]); for (const d of [-.035, -.012, .012, .035]) b.ball(.018, '#3d4350', [d, -.02, .045], [1, 1.5, 1]); limb(b, [-.02, -.01, -.02], [-.2, -.16, .12], .044, .058, fur); limb(b, [-.18, -.145, .1], [-.42, -.36, .3], .07, .1, cloth); return b.build() })(), mat)
  const grip = new Builder().ball(.055, '#2b2f3a', [.1, .02, .03], [.8, 1.1, 1.1]); for (const d of [-.036, -.012, .012, .036]) grip.ball(.017, '#3d4350', [.075, .02 + d, -.03], [1.5, .9, .9]); limb(grip, [.11, 0, .05], [.24, -.16, .22], .044, .058, fur); limb(grip, [.225, -.14, .2], [.42, -.36, .44], .07, .1, cloth)
  tile.scale.setScalar(.95); hold.add(tile, new T.Mesh(grip.build(), mat)); tuck.add(vest, hold, pull); root.add(sip, wrap, tuck)
  let beat = -1
  return {
    root,
    /** u: đã dùng bao nhiêu phần; q: mức hiện lên. Trả về độ ngửa đầu. */
    show(u: number, q: number, kind: number, t: number, loud: boolean) {
      const drink = kind === 1
      root.visible = q > .04; if (!root.visible) { beat = -1; return 0 }
      sip.visible = drink; wrap.visible = !kind; tuck.visible = kind === 2
      const ease = (a: number, b: number) => { const k = Math.min(1, Math.max(0, (u - a) / (b - a))); return k * k * (3 - 2 * k) }
      if (kind === 2) {
        // Rút mảnh giáp lên, đưa qua miệng áo, ấn xuống rồi vỗ một cái
        const n = u < .06 ? 0 : u < .5 ? 1 : u < .8 ? 2 : 3; if (n < beat) beat = -1; if (loud && n > beat) { beat = n; if (n === 1) sfx('cuff', .45); if (n === 2) sfx('insert', .8); if (n === 3) sfx('lock', .8) }
        const up = ease(.04, .34), over = ease(.3, .5), down = ease(.52, .74), pat = Math.sin(Math.min(1, Math.max(0, (u - .78) / .16)) * pi), out = ease(.92, 1)
        tuck.position.set(0, -.62 + q * .22 - pat * .012, -.52); tuck.rotation.x = .34
        hold.position.set(.34 - up * .16 - over * .18, -.42 + up * .5 + over * .06 - down * .34 + pat * .05 - out * .3, .06 - over * .24 - pat * .05); hold.rotation.set(-.2 + over * .2, 0, -.7 + up * .5 + over * .2); tile.visible = u < .76
        pull.position.set(-.13, .04 - (1 - up) * .3 - out * .3, -.2 - over * .05 * (1 - down)); pull.rotation.z = .1; return -.16 * q * (1 - out)
      }
      const step = Math.floor(u * (drink ? 5 : 6)); if (loud && step > beat && u < .97) { beat = step; if (drink) { if (!step) sfx('can', .8); else sfx('gulp', .75) } else sfx(step ? 'wrap' : 'tape', .7) }
      if (drink) {
        const up = ease(.1, .26) * (1 - ease(.86, .98)), gulp = Math.sin(u * 5 * pi * 2) * .012 * up
        sip.position.set(.1 - up * .085, -.5 + q * .24 + up * .13 + gulp, -.46 + up * .1); sip.rotation.set(up * (1.05 + u * .35), -up * .2, -.12 * (1 - up)); return up * (.16 + u * .1)
      }
      const a = u * 6 * pi * 2, x = .1 - Math.min(5, u * 6) * .031
      wrap.position.set(.02, -.52 + q * .4 + Math.sin(a) * .004, -.5); wrap.rotation.set(.5, .12, .06 + Math.sin(t * 2) * .01)
      roll.position.set(x, .01 + Math.cos(a) * .085, Math.sin(a) * .085); roll.rotation.x = Math.sin(a) * .35
      turns.forEach((m, i) => { m.visible = u * 6 > i + .55 }); return -.06 * q
    },
  }
}
