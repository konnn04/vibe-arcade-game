import { afterEach, expect, test, vi } from 'vitest'
import { Net } from './net'

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

test('dựng cảnh làm trễ nhịp ping thì đợi phản hồi, đường truyền im hẳn vẫn kết nối lại', () => {
  vi.useFakeTimers()
  let tick!: () => void, now = 0
  const socket = { readyState: 1, send: vi.fn(), close: vi.fn(), onopen() {}, onmessage(_e: { data: string }) {} }
  vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' })
  vi.stubGlobal('WebSocket', class { constructor() { return socket } })
  vi.stubGlobal('performance', { now: () => now })
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }))
  vi.stubGlobal('window', Object.assign(new EventTarget(), { setTimeout, setInterval(f: () => void) { tick = f; return 0 } }))
  const net = new Net({ room: 'ABCD', role: 'player' })
  socket.onopen()
  socket.onmessage({ data: JSON.stringify({ t: 'welcome', id: 'p', room: 'ABCD', slot: 0 }) })
  now = 11500; tick()
  expect(net.snap.status).toBe('online')
  expect(JSON.parse(socket.send.mock.lastCall![0]).t).toBe('ping')
  socket.onmessage({ data: JSON.stringify({ t: 'pong', ts: now }) })
  now += 2000; tick()
  expect(net.snap.status).toBe('online')
  now += 12000; tick()
  expect(net.snap.status).toBe('online')
  now += 2000; tick()
  expect(net.snap.status).toBe('reconnecting')
  net.stop()
})
