# Deploy to the internet

[Tiếng Việt](DEPLOY.vi.md)

The host normally runs on your home network. Internet mode puts it on a public server behind one shared password. Anyone without the password sees only the password page: no rooms, no game files, no connections.

## What you need

- A server that can run a Docker container, or [Coolify](https://coolify.io).
- A domain with HTTPS. Phones need HTTPS for tilt steering, and the password must not travel unencrypted.
- A reverse proxy that supports WebSocket. Coolify's built-in proxy does.

Pick a server close to the players. Every button press travels to the server and back, so distance adds delay. Fast games such as fighting, shooting and rhythm games feel it first.

## Settings

| Variable | Value |
|---|---|
| `ALLOW_INTERNET` | `1` turns internet mode on. The Dockerfile already sets it. |
| `PASSWORD` | Required, at least 8 characters. The host refuses to start without it. Use a long one that you use nowhere else. |
| `PORT` | HTTP port, `8080` by default. |
| `DISCORD_WEBHOOK_URL`, `DONATE_URL` | Optional, same as on a home network. |

Set `PASSWORD` in the server's environment only. Never write it in the Dockerfile or commit it to Git.

The `/data` folder keeps the key that signs visitor tickets. Mount it as a volume, or everyone has to enter the password again after each deploy.

## Coolify

1. Create a new resource from this Git repository and choose the **Dockerfile** build pack.
2. Set the exposed port to `8080`.
3. Under environment variables, add `PASSWORD` and mark it as a secret. It is only needed at runtime, not while building.
4. Add a persistent volume mounted at `/data`.
5. Set the health check path to `/healthz`.
6. Enter your domain with `https://` and deploy.

Run a single instance. Rooms live in memory, so two copies behind one domain would split the players, and a redeploy ends any running game.

## Docker

```sh
docker build -t arcade .
docker run -d --name arcade --restart unless-stopped -p 127.0.0.1:8080:8080 -e PASSWORD -v arcade-data:/data arcade
```

`-e PASSWORD` without a value copies it from your shell, so it stays out of the command history. Put a proxy with HTTPS in front. With Caddy, this is the whole configuration:

```
play.example.com {
    reverse_proxy 127.0.0.1:8080
}
```

## Without Docker

The regular Linux or Windows build also works. Set the variables, then start it with `--data` pointing to a folder that you keep. Internet mode doesn't open a browser or create its own certificate.

## Playing

1. Open your domain on the TV or laptop, enter the password, choose **Screen** and open a room.
2. The QR code uses your domain, so phones can join from any network. Each phone enters the password once and is remembered for 30 days.
3. Up to 20 screens can watch one room.

The screen that opened the room runs the game, not the server. Keep that tab open and visible.

## Password

- After 8 wrong tries, an address waits 10 minutes.
- To change the password, update `PASSWORD` and restart. Old tickets stop working at once.
- Everyone with the password can open and join rooms. Share it only with people you want to play with.
