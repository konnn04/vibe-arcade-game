# Player experience

[Tiếng Việt](UX.vi.md)

People play together in the same room. Let them answer three questions without first reading the rules.

1. **What is happening?** Show the phase, time left and most recent action.
2. **What should I do and why?** Put a short instruction on the phone. Name the result on the button, such as “Inspect Tèo”.
3. **Did it work?** Show progress, a count or a confirmation.

## During play

- Announce knockdowns, eliminations, heavy hits, turn changes, wins, losses and bosses with visible and audible cues. Use `Notice` from `@arcade/sdk/notice`. Use `goal()` for a persistent objective, `big()` for an announcement and `toast()` for a short update. Add sound and vibration for affected players.
- When players approach an object, show its name, effect, action and price.
- Give each selectable person or item an image, name, colour and status. Highlight the selection, name it on the confirmation button and explain disabled choices.
- Large maps need a minimap and a direction indicator for the next objective.
- Show an image next to each weapon, hero and map.
- Keep controls in consistent positions. Phone text must be at least 13 px and buttons at least 44 px.
- Use the same terms and colours on phones and the TV.

## Game menu

Export `help({ opts, guide })` from `games/<id>/help.ts`. Each entry uses `['Vietnamese', 'English']`. The Vietnamese string remains the translation key. Describe each choice under `opts[option][value]` and the entire setting under `opts[option]._`. Cover winning, objectives, controls and tips in `guide`.

The mode option, or first option when there is no mode, appears as large tiles. Explain every choice. See `web/src/help.test.ts`. Give related toggles the same `group`.

Capture option pictures with `scripts/pics.mjs` and name them `pics/<option>-<value>.webp`. Record seven seconds of bot play with `node scripts/clips.mjs <game>`. Save the result as `clip.mp4` in the game folder. The cover appears when there is no clip.
