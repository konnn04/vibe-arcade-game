import { afterEach, expect, test, vi } from 'vitest'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.resetModules()
})

test('tắt riêng từng kênh, giữ nguyên khi tải lại hoặc tạm dừng', async () => {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: store.get.bind(store), setItem: store.set.bind(store) })
  const first = await import('./audio')
  first.setMuted('music', true)
  vi.resetModules()
  const audio = await import('./audio')
  expect(audio.getMuted()).toEqual({ music: true, effects: false })

  // Theo đường nối từ từng nguồn âm qua gain riêng của nó tới kênh chung.
  class Node {
    output?: Node
    gain = { value: 1, setTargetAtTime(v: number) { this.value = v } }
    playbackRate = { value: 1 }
    connect(to: Node) { return this.output = to }
    start() { sources.push(this) }
  }
  const sources: Node[] = []
  const buffer = { duration: 30, sampleRate: 100, getChannelData: () => new Float32Array(100) }
  vi.stubGlobal('window', { AudioContext: class {
    currentTime = 1
    state = 'running'
    destination = new Node()
    createDynamicsCompressor = () => new Node()
    createGain = () => new Node()
    createBufferSource = () => new Node()
    createBuffer = () => buffer
    decodeAudioData = async () => buffer
  } })
  vi.stubGlobal('fetch', async () => ({ arrayBuffer: async () => new ArrayBuffer(0) }))
  vi.useFakeTimers()
  audio.unlockAudio()
  audio.playMusic('lobby')
  const tape = new audio.Tape('song')
  tape.at(0, true)
  await vi.advanceTimersByTimeAsync(0)
  tape.at(0, true)
  audio.sfx('click')
  expect(sources).toHaveLength(3)
  const levels = () => sources.map((s) => s.output?.output?.gain.value)
  expect(levels()).toEqual([0, 0, 1])
  audio.setMuted('effects', true)
  audio.duckMusic(true)
  audio.setSfx(false)
  audio.duckMusic(false)
  audio.setSfx(true)
  expect(levels()).toEqual([0, 0, 0])
  audio.setMuted('music', false)
  expect(levels()).toEqual([1, 1, 0])
  audio.setMuted('effects', false)
  expect(levels()).toEqual([1, 1, 1])
})

test('vẫn chỉnh được âm thanh khi trình duyệt chặn lưu cài đặt', async () => {
  const blocked = () => { throw new Error('blocked') }
  vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })
  const audio = await import('./audio')
  const listener = vi.fn()
  const unsubscribe = audio.subscribeAudio(listener)
  audio.setMuted('effects', true)
  expect(audio.getMuted()).toEqual({ music: false, effects: true })
  unsubscribe()
  audio.setMuted('music', true)
  expect(listener).toHaveBeenCalledTimes(1)
})
