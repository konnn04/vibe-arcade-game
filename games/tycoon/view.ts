import type { GameView, ViewCtx } from '@arcade/sdk'
import { playMusic } from '@arcade/sdk/audio'
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { closeStudio } from './character/studio'
import { MAPS } from './core/content'
import type { GameState } from './core/types'
import { setColors } from './play/colors'
import { PLACES, type PlaceId } from './play/places'
import { GameSession } from './play/session'
import { settings, type Speed } from './play/settings'
import type { TyState } from './sim'
import { BoardScene } from './three/BoardScene'
import { css } from './ui/css'
import { labelsFor, translator } from './ui/shared'
import { Screen, tileIndex } from './ui/Screen'

export function createView(el: HTMLElement, ctx: ViewCtx): GameView<TyState> {
  const o = ctx.options, location = MAPS[o.map] ?? MAPS['32'], demo = !!el.closest('.demo')
  setColors(ctx.players.map((p) => p.color)); settings.set({ speed: (o.speed as Speed) || 'normal' })
  const canvas = document.createElement('canvas'); canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .4s;touch-action:none'
  const host = document.createElement('div'); host.className = 'g-hud'; host.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;isolation:isolate'
  el.append(canvas, host)
  const shadow = host.attachShadow({ mode: 'open' }), style = document.createElement('style'), box = document.createElement('div'); style.textContent = css; shadow.append(style, box); box.className = 'root'
  const root = createRoot(box)
  let board: BoardScene | null = null, session: GameSession | null = null, seen = 0, dead = false, still = 0, look: string | null = null, offLang = () => {}
  const lang = () => labelsFor(translator(settings.get().language))
  const size = () => {
    const W = el.clientWidth || 1, H = el.clientHeight || 1, z = Math.max(0.3, Math.min(H / 700, W / 1130)); box.style.zoom = String(z); box.style.width = `${W / z}px`; box.style.height = `${H / z}px`
    board?.resize(); board?.setInsets(demo ? { top: 10, right: 10, bottom: 10, left: 10 } : { top: 88 * z, right: 208 * z, bottom: 30 * z, left: 208 * z })
  }
  const begin = async (s: GameState) => {
    session = new GameSession({ mode: 'online', selfId: '', location, state: s, quick: demo }); seen = s.stateVersion
    const b = await BoardScene.create(canvas, location, s, lang()); if (dead) return b.dispose()
    board = b; const place = o.place as PlaceId; b.setLabels(lang()); offLang = settings.subscribe(() => b.setLabels(lang()))
    b.setOptions({ follow: true, low: false, calm: settings.get().reduceMotion }); b.setPlace(PLACES.includes(place) ? place : PLACES[(ctx.players[0]?.name.length ?? 0 + location.tiles.length) % PLACES.length]); b.setWeather(true); b.sync(s); size(); b.start(); canvas.style.opacity = '1'
    session.attachBoard(b)
    if (!demo) root.render(createElement(Screen, { session, sideOf: (i: number) => (b.screenOf(i).x > innerWidth / 2 ? 'right' : 'left') }))
    void session.start()
  }
  playMusic('garden')
  return {
    render(s, dt) {
      if (!session) { if (s.base) void begin(s.q[0] && s.q[0].v === s.v ? s.q[0].s : s.base); return }
      for (const q of s.q) if (q.v > seen) { session.push(q.s, q.v === seen + 1 ? q.e : []); seen = q.v }
      if (s.base && s.base.stateVersion > seen) { session.push(s.base, []); seen = s.base.stateVersion }
      // Trang gọi vẽ với dt = 0 khi đang tạm dừng.
      still = dt ? 0 : still + 1; session.setPaused(still > 3)
      if (!board || (still > 3 && still % 20)) return
      if (look !== s.look) { look = s.look; const d = session.view.get().state.pendingDecision, ids = d?.type === 'AIRPORT_DESTINATION' ? d.destinationTileIds : d?.type === 'FESTIVAL_SELECT_CITY' ? d.eligibleTileIds : null; board.setChoices(look && ids ? location.tiles.filter((t) => ids.includes(t.id)).map((t) => t.index) : null, tileIndex(session, look)) }
      board.frame(performance.now())
    },
    resize: size,
    dispose() { dead = true; offLang(); session?.dispose(); setTimeout(() => { root.unmount(); closeStudio() }); board?.dispose(); canvas.remove(); host.remove() },
  }
}
