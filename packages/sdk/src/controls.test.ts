import { expect, test } from 'vitest'
import { rollFrom } from './controls'

test('lái nghiêng: hạ cạnh phải của hình xuống là rẽ phải, ở mọi chiều cầm', () => {
  // Cầm dọc: gamma dương là cạnh phải hạ xuống
  expect(rollFrom(60, 30, 0)).toBeGreaterThan(0.3)
  expect(rollFrom(60, -30, 0)).toBeLessThan(-0.3)
  // Nằm ngang, đầu máy bên trái: cạnh phải là đáy máy, beta dương nâng đầu máy lên
  expect(rollFrom(30, -80, 90)).toBeGreaterThan(0.3)
  expect(rollFrom(-30, -80, 90)).toBeLessThan(-0.3)
  // Nằm ngang, đầu máy bên phải: ngược lại
  expect(rollFrom(-30, 80, 270)).toBeGreaterThan(0.3)
  // Cầm thẳng thì đi thẳng
  expect(Math.abs(rollFrom(0, -80, 90))).toBeLessThan(0.01)
})
