// Đóng gói: node scripts/build.mjs [lab] [windows] [linux] [android]   (mặc định: windows linux android)
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const rel = join(root, 'release')
// Webhook nhận đánh giá sao, lấy từ secret lúc CI đóng gói. Không in ra, sai dạng thì bỏ qua chứ không làm hỏng bản phát hành
const hook = (process.env.DISCORD_WEBHOOK_URL ?? '').trim().replace(/^["']+|["']+$/g, ''), hookOk = /^https:\/\/((ptb|canary)\.)?discord(app)?\.com\/api(\/v\d+)?\/webhooks\/\d+\/[\w-]+$/.test(hook)
console.log(hookOk ? 'Đánh giá sao: gắn sẵn webhook vào host' : hook ? '::warning::DISCORD_WEBHOOK_URL sai dạng, bản này không gửi đánh giá về Discord' : 'Đánh giá sao: không có webhook gắn sẵn')
const version = process.env.APP_VERSION ?? readFileSync(join(root, 'VERSION'), 'utf8').trim()
const want = process.argv.slice(2)
const on = (t) => (want.length ? want.includes(t) : t !== 'lab')
mkdirSync(rel, { recursive: true })
const sh = (cmd, args, o = {}) => execFileSync(cmd, args, { stdio: 'inherit', ...o, env: { ...process.env, APP_VERSION: version, ...o.env } })

if (!process.env.SKIP_WEB) sh('pnpm', ['--filter', '@arcade/web', 'build'], { cwd: root, shell: process.platform === 'win32' })
const go = (out, env) => {
  sh('go', ['build', '-trimpath', '-ldflags', `-s -w -X main.version=${version}${hookOk ? ' -X main.builtHook=' + hook : ''}`, '-o', out, '.'], { cwd: join(root, 'host'), env: { CGO_ENABLED: '0', ...env } })
  console.log('✓', out.replace(root, '.'), (statSync(out).size / 1e6).toFixed(1) + ' MB')
}
// Mỗi lần dựng thêm khoảng 200 MB cache vì cả trang web nằm trong host. Quá 3 GB thì dọn, lần sau chỉ chậm hơn chút.
const tidy = () => { try { const dir = execFileSync('go', ['env', 'GOCACHE'], { encoding: 'utf8' }).trim(); let n = 0; for (const f of readdirSync(dir, { recursive: true, withFileTypes: true })) if (f.isFile()) n += statSync(join(f.parentPath, f.name)).size; if (n > 3e9) sh('go', ['clean', '-cache']) } catch { /* không dọn được thì thôi */ } }
if (!process.env.CI) tidy()
if (on('lab')) go(join(rel, process.platform === 'win32' ? 'arcade-lab.exe' : 'arcade-lab'), {})
if (on('windows')) go(join(rel, `arcade-lan-${version}-windows-x64.exe`), { GOOS: 'windows', GOARCH: 'amd64' })
if (on('linux')) { go(join(rel, `arcade-lan-${version}-linux-x64`), { GOOS: 'linux', GOARCH: 'amd64' }); go(join(rel, `arcade-lan-${version}-linux-arm64`), { GOOS: 'linux', GOARCH: 'arm64' }) }
if (on('android')) {
  // Android chỉ cho chạy file nằm trong thư mục thư viện gốc, nên server được đặt tên như một .so.
  const lib = (abi) => { const d = join(root, 'android/app/src/main/jniLibs', abi); mkdirSync(d, { recursive: true }); return join(d, 'libarcade.so') }
  go(lib('arm64-v8a'), { GOOS: 'android', GOARCH: 'arm64' })
  const ndk = process.env.ANDROID_NDK_LATEST_HOME ?? process.env.ANDROID_NDK_HOME
  if (ndk && existsSync(ndk)) {
    const pre = join(ndk, 'toolchains/llvm/prebuilt')
    const cc = (t) => join(pre, readdirSync(pre)[0], 'bin', t)
    go(lib('armeabi-v7a'), { GOOS: 'android', GOARCH: 'arm', GOARM: '7', CGO_ENABLED: '1', CC: cc('armv7a-linux-androideabi24-clang') })
    go(lib('x86_64'), { GOOS: 'android', GOARCH: 'amd64', CGO_ENABLED: '1', CC: cc('x86_64-linux-android24-clang') })
  } else console.log('! Không có Android NDK: chỉ dựng bản arm64 (đủ cho hầu hết điện thoại).')
  if (process.env.ANDROID_HOME) {
    sh('gradle', ['-p', join(root, 'android'), '--no-daemon', 'assembleRelease', `-PappVersion=${version}`], { shell: process.platform === 'win32' })
    copyFileSync(join(root, 'android/app/build/outputs/apk/release/app-release.apk'), join(rel, `arcade-lan-${version}-android.apk`))
    console.log('✓ APK')
  } else console.log('! Không có Android SDK: bỏ qua bước đóng gói APK, CI sẽ làm.')
}
