import { expect, test } from 'vitest'
import { gfxBuild, getGfx, mixGfx, Pace, PRESETS, setGfx } from './gfx'

test('cài đặt đồ hoạ: mức có sẵn, chỉnh tay và giá trị lạ', () => {
  const a = getGfx(), cine = mixGfx({ ...a, meter: true }, { preset: 'cine' })
  expect(cine).toMatchObject({ ...PRESETS.cine, preset: 'cine', meter: true })
  expect(mixGfx(cine, { grain: 0 }).preset).toBe('own'); expect(mixGfx(cine, { fps: 30 }).preset).toBe('cine')
  expect(mixGfx(a, { scale: 99, aa: '<b>', preset: undefined })).toEqual(a); expect(mixGfx(a, { preset: 'toString' })).toBe(a); expect(mixGfx(a, 'x')).toBe(a)
})
test('chặn khung hình: đúng số lần vẽ và không mất thời gian', () => {
  for (const [hz, cap, want] of [[60, 30, 30], [60, 60, 60], [144, 60, 60], [120, 0, 120]]) {
    setGfx({ fps: cap }); const p = new Pace(); let n = 0, sum = 0
    for (let i = 0; i < hz * 4; i++) { const d = p.go((i * 1000) / hz, 1 / hz); if (d >= 0) { n++; sum += d } }
    expect(Math.abs(n / 4 - want)).toBeLessThan(want * 0.12); expect(sum).toBeGreaterThan(3.9)
  }
  setGfx({ fps: 0 })
})

test('mặc định trung bình, chi tiết cảnh chỉ tự bật ở siêu cao và đổi được độc lập', () => {
  const normal = getGfx()
  expect(normal).toMatchObject({ preset: 'auto', detail: false, scale: 1, adapt: true })
  for (const [key, preset] of Object.entries(PRESETS)) expect(preset.detail).toBe(key === 'ultra')
  const cinema = mixGfx(normal, { preset: 'cine' })
  const ultra = mixGfx(cinema, { preset: 'ultra' })
  expect(gfxBuild(cinema)).not.toBe(gfxBuild(ultra))
  const own = mixGfx(ultra, { detail: false })
  expect(own).toEqual({ ...ultra, detail: false, preset: 'own' })
  expect(gfxBuild(own)).not.toBe(gfxBuild(ultra))
  expect(mixGfx(own, { detail: 'yes' })).toEqual(own)
  expect(mixGfx(ultra, { preset: 'auto' })).toEqual(normal)
})
