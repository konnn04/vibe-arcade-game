// Dựng lại mọi .glb bằng Blender chạy ngầm: BLENDER=<đường dẫn blender> node tools/blender/build.mjs [kart duo raid ...]
import { execFile } from 'node:child_process'
import { join } from 'node:path'
const root = join(import.meta.dirname, '../..').replaceAll('\\', '/')
const files = { cards: 'packages/cards/assets/build.py', mascot: 'packages/kit3d/assets/build.py', arms: 'packages/kit3d/assets/arms.py', kart: 'games/kart/assets/build.py', tank: 'games/tank/assets/build.py', raid: 'games/raid/assets/build.py', dash: 'games/dash/assets/build.py', snake: 'games/snake/assets/build.py', ludo: 'games/ludo/assets/build.py', tycoon: 'games/tycoon/assets/build.py', dance: 'games/dance/assets/build.py', duo: 'games/duo/assets/build.py', zombie: 'games/zombie/assets/build_models.py' }
const pick = process.argv.slice(2)
await Promise.all(Object.entries(files).filter(([k]) => !pick.length || pick.includes(k)).map(([k, f]) => new Promise((done) => {
  const code = `ROOT=${JSON.stringify(root)}; exec(open(ROOT + "/${f}", encoding="utf8").read(), {"ROOT": ROOT})`
  execFile(process.env.BLENDER ?? 'blender', ['--background', '--factory-startup', '--python-exit-code', '1', '--python-expr', code], { maxBuffer: 1e8 }, (e, out, err) => {
    if (e) { console.error(k, (out + err).slice(-1500) || e.message); process.exitCode = 1 } else console.log(k + '\n' + out.split('\n').filter((l) => l.includes(' tris ')).join('\n'))
    done()
  })
})))
