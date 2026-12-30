# Releases and host settings

[Tiếng Việt](RELEASE.vi.md) · [Website deployment](SITE.md)

## Publish an app release

1. Work on `dev`. Update `VERSION`, put English notes at the top of `CHANGELOG.md` and update `CHANGELOG.vi.md`.
2. Push to `dev`. Wait for the app and website checks to pass.
3. Push that same commit to `main`. GitHub Actions runs the checks again, packages Windows, Linux and Android, and creates the release with checksums. The website publishes in a separate workflow.

The release tag is `v<VERSION>`. If it already exists, the workflow creates a prerelease with a `-build.<run number>` suffix. For a test package, run **build** manually on `dev` and download its artifacts.

## App name and intro

The web app, host console and Android app use the defaults in `host/about.json`. To override the web and console settings after a build, copy [intro.example.json](intro.example.json) to `config.local.json`, save as UTF-8 and restart the host. In PowerShell, substitute the downloaded filename in this command.

```powershell
.\arcade-lan.exe --config .\config.local.json
```

Only include the fields you want to override. Display settings are public to browsers on the network.

| Field | Effect |
|---|---|
| `name` | Browser tab, intro and device selection |
| `introMs` | Intro duration in milliseconds, default 4000. Use 0 to skip it. QR links, direct controller links and returning devices bypass the intro. |
| `mascot` | One of Mèo, Gấu trúc, Cáo, Thỏ, Cún, Trâu, Voi or Cọp. Defaults to Mèo. |
| `introText` | Custom text shown verbatim in both languages. Leave empty for localized instructions. |
| `showAuthor` | Show the name in `author` during the intro. |

## Ratings and donations

CI releases: set the `DISCORD_WEBHOOK_URL` secret in Settings → Secrets → Actions. The link is built into the host file, so downloads need no setup. Release files are public and the link can be extracted from them, so use a separate webhook for a ratings-only channel. If it gets spammed, delete the webhook, create a new one, update the secret and release again.

For a different webhook or your own build: create `arcade.json` next to the host file and restart it. The host window then prints "Ratings: sent to Discord".

```json
{ "discordWebhookUrl": "https://discord.com/api/webhooks/..." }
```

The host also reads environment variables at startup. An environment value overrides the private JSON setting. An empty value disables that feature.

| Environment | Private JSON | Purpose |
|---|---|---|
| `DISCORD_WEBHOOK_URL` | `discordWebhookUrl` | Full HTTPS Discord webhook URL. Never put it in source control, the static site or a shared config. Set it empty to turn off the built-in link too. |
| `DONATE_URL` | `donateUrl` | Public HTTPS donation URL. The default comes from `donate` in `host/about.json`. The public site uses this committed default. |

A feedback button appears after five minutes of play. At the end of the match the phone opens the 1–5 star form unless the player already responded or dismissed it. Without a webhook, only the latest rating for each game is stored in that browser. When a player chooses to submit to Discord, the host sends the rating, category, comment, game ID, version, in-game name, browser, device type and screen size. The form says so. Feedback submission and donation links need internet. Gameplay works offline.

## Android signing

Without a signing key, CI uses a new debug key each time. Users may need to uninstall before updating. Create a persistent key once.

```sh
keytool -genkeypair -keystore arcade.jks -alias arcade -keyalg RSA -keysize 3072 -validity 10000
```

In Settings → Secrets → Actions, set `ANDROID_KEYSTORE_BASE64` to the base64-encoded keystore and configure `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`. Keep the keystore and passwords outside the repository.
