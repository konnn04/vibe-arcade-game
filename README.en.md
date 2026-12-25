# Arcade LAN

[Tiếng Việt](README.md)

Turn one device at home into a game console: a TV or laptop is the screen, phones are the controllers. No internet, nothing to install on the phones.

## Play

1. Run `arcade-lan` on one device (Windows, Linux or Android). If the Windows firewall asks, choose **Allow** on private networks.
2. On the TV or laptop, open the address shown in the window, choose **Screen**, then **Open a new room**.
3. Scan the QR code with your phones. The first player in is the room leader and picks games on their phone. Each game has its own setup menu.

Steering by tilting needs HTTPS, because browsers only expose motion sensors on secure connections. On the name page, open “I want to steer by tilting” and follow the steps. The browser shows a warning because your own host created the certificate.

The interface is in Vietnamese and English. Each device follows its own language and has a switch button.

| Game | Players | Picture on |
|---|---|---|
| Kart Race | 1 to 4 on the TV, up to 8 on phones, bots fill up to 8 | TV split screen, or each phone |
| Zombie Night | 1 to 8, a 12-mission campaign or survival | Shared TV camera, TV split screen (4 players), or each phone |
| Two of Us | exactly 2, a 9-level adventure | TV, splits when the two walk apart |
| Tank Battle | 1 to 8, free for all, teams or 12 co-op stages | TV |
| 3D Billiards | 2 to 8 with bots filling in: 8-ball, 9-ball, carom, three-cushion | TV, aim and power on the phone |
| Shell Roulette | 2 to 8, free for all or teams | TV, items stay on the phones |
| Uno | 2 to 8, stacked penalties, shout on your last card | TV, hidden cards on the phones |
| Tien Len | 2 to 4, Southern Vietnamese rules | TV, hidden cards on the phones |
| Xi Dach | 2 to 8, Vietnamese blackjack with a rotating dealer, points only | TV, hidden cards on the phones |

Flags: `--port 8080 --https-port 8443 --ip 192.168.1.5 --no-open`.

Developer docs are in Vietnamese: [README.md](README.md), [docs/ADD_GAME.md](docs/ADD_GAME.md), [docs/RELEASE.md](docs/RELEASE.md).
