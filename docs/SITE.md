# Public game catalogue

[Tiếng Việt](SITE.vi.md) · [Website](https://konnn04.is-a.dev/vibe-arcade-game/) · [JSON feed](https://konnn04.is-a.dev/vibe-arcade-game/games.json)

The static site lives in `site/`. It uses plain HTML, CSS and JavaScript. It fetches `games.json` from the same directory and never needs a running game server.

## Preview locally

Install Node.js 24, pnpm and Chrome or Chromium. If the browser is outside a standard location, set `CHROME` to its executable path.

```sh
pnpm install --frozen-lockfile
node scripts/site.mjs
node scripts/site-test.mjs
pnpm exec vite preview --outDir _site
```

Open the HTTP address printed by Vite. Rebuild after changing a manifest, asset or page. The generated directory is disposable. Set `SITE_URL` before building for another public location. Include the project path so canonical URLs, link previews and the sitemap point to the correct site.

## Data and credits

The generator loads the real lobby registry through Vite. It reads the version, public donation URL, game manifests, covers, clips, option images and bilingual instructions. Asset URLs in JSON are relative to the feed. `minPlayers` includes bots. `defaultPlayers` is the phone limit with the default settings. `maxPlayers` also considers alternate modes and display choices.

Every manifest declares `contributors`. Use GitHub usernames and prefix assistants with `ai:`. The generator looks up each GitHub user once per build. If the API is unavailable, it links to the username and GitHub avatar endpoint. AI entries have a local symbol and no profile link. The offline game displays names without contacting GitHub.

Each game gets a static page at `games/<id>/` with its own description, canonical URL, structured data and 1200 × 630 preview. The home page has a separate preview. The build also generates `sitemap.xml` and `robots.txt`.

## Deployment

Set Settings → Pages → Source to **GitHub Actions**. The Website workflow builds and checks pull requests and pushes to `dev` and `main`. Only `main` publishes. It commits the generated site to the separate `gh-page` branch and deploys the same artifact to GitHub Pages. The branch contains public files only. Edit the sources on `dev` and let the workflow update the generated branch.
