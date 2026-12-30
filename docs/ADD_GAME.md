# Add a game

[Tiếng Việt](ADD_GAME.vi.md)

Create `games/<id>/`. The lobby and the [public catalogue](SITE.md) discover the folder automatically.

| File | Purpose |
|---|---|
| `package.json` | Dependencies specific to this game |
| `manifest.ts` | Name, contributors, player limits, options and phone orientation. Keep this lightweight and avoid importing three.js. |
| `en.ts` | Register translations with `addEnglish({...})`. Import it from the manifest. |
| `help.ts` | Bilingual option descriptions and instructions |
| `cover.webp` | A 640 × 400 cover, shot in the game by `node scripts/covers.mjs <id>` with the camera set in `scripts/covers.json` |
| `sim.ts` | Implement `GameHost` without DOM or three.js dependencies so Node can test the rules. |
| `view.ts` | Render the scene and return a `GameView`. |
| `screen.ts` | Export `createHost`, `createView` and `interpolate`. |
| `controller.tsx` | Default export of the React phone controller |
| `sim.test.ts` | Include at least one match that bots play to completion. |

Set `contributors` to the GitHub usernames of the people who worked on the game. Use the `ai:` prefix for assistants. For example, `contributors: ['Konnn04', 'ai:Claude']`. Check the [UX guide](UX.md) for pictures, clips and control requirements.

## Simulation and languages

The main screen receives button state via `sim.input()`, calls `sim.step()` 60 times per second and draws with `view.render(state)`. Other screens and phones displaying the game interpolate snapshots received 30 times per second.

Vietnamese strings are translation keys. Call `tr('Đợt {0}', n)` in the view or controller. The simulation returns `msg('{0} thắng!', name)` so each device can choose its own language. Run `pnpm test` to check English coverage.

- Send state and use an increasing counter for one-shot actions. See `use` in Kart Race.
- Put events such as shots and explosions in `EventLog`.
- Keep secrets out of `snapshot()`. Return them only through `hud(id)`.
- On `setOnline(id, false)`, let a bot take over until the player returns.

## Menu and progress

The lobby selects a game. Its options appear above a bot demo, so the simulation must work with no human players.

- Use `when(o)` for visibility and `scene: true` to rebuild the demo when an option changes. Use `locked(save)` to gate a choice and `mark(save)` to show stars or records.
- Return fixed opponents from `cast(o)` to hide the bot count.
- Call `ctx.setSave('m3', 1)` to save progress on the main screen. Add `'max'` or `'min'` for records. Select the next stage in `resume(save)`.
- Pass `next: { mission: '4' }` to `ctx.end` for a continue button. Tournament games pass a string such as `packPoints(points)` through `carry` and read it from `ctx.carry` in the next match. Returning to the menu ends the series.
- For ten-table ladders see `games/xidach` and the SDK helpers `LadderTable[]`, `ladderOption`, `ladderCast` and `ladderEnd`.
- For upgrades during a match, send three choices with a sequence number. Reply with `seq:item` to prevent duplicate selections. See Tank Battle and `games/zombie/perks.ts`.

## Models and cards

Use `assets/build.py` and `tools/blender/kit.py` to export GLB models with vertex colours and ambient occlusion. Register the model in `tools/blender/build.mjs` and run `BLENDER=/path/to/blender node tools/blender/build.mjs` with optional model names.

Use `#rrggbb` for fixed colours and `@`, `@d`, `@l` for the player colour and its dark and light variants. Load with `await loadParts(url)`, colour with `tint(parts.name, colour)` and combine geometry with `merge([...])`. Aim for fewer than 1,500 triangles per repeated prop.

For card games, follow `games/uno`. `CardSim` processes commands once and substitutes bots. Keep hidden cards private. `CardTable` animates dealing and flips from per-frame positions. Use `fan(i, ...)` for hands and `from: i` for a card leaving a hand. The phone uses `Hand`, `CardFace` and `useCmd` from `@arcade/cards/hand`.

## Movable controls

Wrap buttons in `<PadArea id="game-id" slots={LAY}>` from `@arcade/sdk/layout`, assign each a slot and set `pad: true` in the manifest. Each `Slot` has a side, horizontal distance from that side, vertical distance from the bottom and diameter. The last three values use percentages of controller height.

Start from `MOVE`, `GUN` or `FACE`. `AimButton` supports taps and drag aiming. `PadButton` accepts an icon. Set `kind` and `tags` for lobby filtering.

Run `node scripts/overflow.mjs <id>` to check controller overflow and `node scripts/e2e.mjs <scenario>` to test with Chrome.
