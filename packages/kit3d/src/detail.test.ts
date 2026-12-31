import { expect, test } from 'vitest'
import * as T from 'three'
import { getGfx, setGfx } from '@arcade/sdk'
import { Builder } from './build'
import { SceneDetail } from './detail'
import { waterLight } from './nature'

test('bo cạnh giữ kích thước và không thêm tam giác vào chi tiết mỏng', () => {
  const old = getGfx()
  try {
    setGfx({preset:'auto'})
    const box = () => new Builder().box(1,2,3,'#fff',[1,3,5]).build()
    const plain = box()
    expect(waterLight('p','s','0.','0.')).toBe('')
    setGfx({preset:'ultra'})
    const rich = box()
    expect(waterLight('p','s','0.','0.')).toContain('reflect')
    plain.computeBoundingBox()
    rich.computeBoundingBox()
    expect(rich.boundingBox).toEqual(plain.boundingBox)
    expect(rich.attributes.position.count).toBeGreaterThan(plain.attributes.position.count)
    expect(new Builder().box(.03,1,2,'#fff').build().attributes.position.count).toBe(36)
  } finally { setGfx(old) }
})

test('giữ shader riêng, dùng chung vật liệu và dọn bộ nhớ khi rời màn', () => {
  const detail = new SceneDetail()
  const basic = new T.MeshBasicMaterial(), lit = new T.MeshStandardMaterial()
  const authored = new T.MeshLambertMaterial(), clear = new T.MeshPhongMaterial({transparent:true})
  const hook = authored.onBeforeCompile = () => {}
  const normal = T.Material.prototype.onBeforeCompile
  const mesh = new T.Mesh(new T.BoxGeometry(), [lit, authored, basic, clear])
  detail.visit(mesh)
  const patched = lit.onBeforeCompile
  expect(patched).not.toBe(normal)
  expect(basic.onBeforeCompile).toBe(normal)
  expect(clear.onBeforeCompile).toBe(normal)
  expect(authored.onBeforeCompile).toBe(hook)
  detail.visit(mesh)
  expect(lit.onBeforeCompile).toBe(patched)
  lit.dispose()
  expect(lit.onBeforeCompile).toBe(normal)
  detail.visit(mesh)
  detail.dispose()
  expect(lit.onBeforeCompile).toBe(normal)
  expect(authored.onBeforeCompile).toBe(hook)
})
