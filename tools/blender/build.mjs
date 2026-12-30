// Dựng lại mọi .glb bằng Blender chạy ngầm: BLENDER=<đường dẫn blender> node tools/blender/build.mjs [kart duo raid ...]
import { execFile } from 'node:child_process'
import { join } from 'node:path'
const root = join(import.meta.dirname, '../..').replaceAll('\\', '/')
const files = { tower: 'games/tower/assets/build.py', golf: 'games/golf/assets/build.py', moba: 'games/moba/assets/build.py', fps: 'games/fps/assets/build.py', survival: 'games/survival/assets/build.py', trees: 'games/survival/assets/trees.py', buckshot: 'games/buckshot/assets/build.py', bluff: 'games/bluff/assets/build.py', poker: 'games/poker/assets/build.py', hide: 'games/hide/assets/build.py', dungeon: 'games/dungeon/assets/build.py', net: 'games/net/assets/build.py', band: 'games/band/assets/build.py', temple: 'games/duo/assets/temple.py', cards: 'packages/cards/assets/build.py', arms: 'packages/kit3d/assets/arms.py', kart: 'games/kart/assets/build.py', tank: 'games/tank/assets/build.py', raid: 'games/raid/assets/build.py', dash: 'games/dash/assets/build.py', snake: 'games/snake/assets/build.py', ludo: 'games/ludo/assets/build.py', tycoon: 'games/tycoon/assets/build.py', dance: 'games/dance/assets/build.py', duo: 'games/duo/assets/build.py', cook: 'games/cook/assets/build.py', zombie: 'games/zombie/assets/build_models.py', party: 'games/party/assets/build.py', choang: 'games/party/assets/choang.py' }
for (let i = 0; i < 12; i++) files['pet' + i] = 'packages/kit3d/assets/pets.py'
const pick = process.argv.slice(2), list = Object.entries(files).filter(([k]) => !pick.length || pick.includes(k) || (pick.includes('pets') && /^pet\d+/.test(k)))
const one = ([k, f]) => new Promise((done) => {
  const code = `ROOT=${JSON.stringify(root)}; exec(open(ROOT + "/${f}", encoding="utf8").read(), {"ROOT": ROOT})`
  execFile(process.env.BLENDER ?? 'blender', ['--background', '--factory-startup', '--python-exit-code', '1', '--python-expr', code], { maxBuffer: 1e8, env: { ...process.env, PET: k.slice(3) } }, (e, out, err) => {
    if (e) { console.error(k, (out + err).slice(-1500) || e.message); process.exitCode = 1 } else console.log(k + '\n' + out.split('\n').filter((l) => l.includes(' tris ')).join('\n'))
    done()
  })
})
// Bốn việc một lúc cho khỏi ngốn hết máy
await Promise.all([0, 1, 2, 3].map(async () => { while (list.length) await one(list.shift()) }))
