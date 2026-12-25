# Arcade LAN

[English](README.en.md)

Biến một máy trong nhà thành máy chơi game: TV hoặc laptop là màn hình, điện thoại là tay cầm. Không cần internet, không cần cài gì lên điện thoại.

## Chơi

1. Chạy file `arcade-lan` trên một máy (Windows, Linux hoặc Android). Windows hỏi tường lửa thì chọn **Cho phép** ở mạng riêng.
2. Trên TV hoặc laptop, mở địa chỉ hiện trong cửa sổ, chọn **Màn hình**, rồi **Mở phòng mới**.
3. Dùng điện thoại quét QR. Người vào đầu tiên là trưởng phòng, chọn game ngay trên điện thoại. Mỗi game có menu riêng để chỉnh trước khi chơi.

Lái bằng cách nghiêng máy cần HTTPS, vì trình duyệt chỉ mở cảm biến trên kết nối bảo mật. Ở trang nhập tên, mở mục “Tôi muốn lái bằng cách nghiêng máy” và làm theo. Trình duyệt sẽ cảnh báo vì chứng chỉ do chính máy bạn tạo.

| Game | Người | Hình hiện ở |
|---|---|---|
| Đua Kart | 1 đến 4 trên TV, tới 8 trên điện thoại, thêm máy cho đủ 8 | TV chia màn hình, hoặc từng điện thoại |
| Đêm Zombie | 1 đến 8, chiến dịch 12 nhiệm vụ hoặc sinh tồn | TV chung camera, TV chia màn hình (4 người), hoặc từng điện thoại |
| Hai Đứa | đúng 2, phiêu lưu 9 màn | TV, tự chia đôi khi hai người đi xa nhau |
| Bắn Tăng | 1 đến 8, đấu tự do, chia đội hoặc cùng nhau qua 12 màn | TV |
| Bida 3D | 2 đến 8, thiếu thì máy vào thay: 8 bi, 9 bi, phăng, ba băng | TV, ngắm và lấy lực trên điện thoại |
| Vòng Quay Đạn | 2 đến 8, tự do hoặc chia đội | TV, đồ nghề nằm trên điện thoại |
| Bài Uno | 2 đến 8, chồng lá phạt, hô UNO | TV, bài úp trên điện thoại |
| Tiến Lên | 2 đến 4, luật miền Nam | TV, bài úp trên điện thoại |
| Xì Dách | 2 đến 8, thay nhau làm cái, chỉ chơi điểm | TV, bài úp trên điện thoại |

Tham số dòng lệnh: `--port 8080 --https-port 8443 --ip 192.168.1.5 --no-open`.

## Phát triển

Cần Go 1.26, Node 22 trở lên và pnpm.

```
pnpm install
pnpm dev                              # web ở cổng 5173, cần server Go chạy ở 8080
cd host && go run . --no-open         # server
pnpm test && pnpm typecheck           # luật chơi
node scripts/build.mjs lab && pnpm e2e   # chơi thử bằng Chrome thật
node scripts/build.mjs windows linux     # ra file trong release/
```

Trên laptop, thêm `&dev=1` vào địa chỉ tay cầm để thử mà không cần điện thoại.

```
host/            server Go: phòng, chuyển tiếp tin, HTTPS, nhúng sẵn web
web/             sảnh, vòng đời trận đấu, khung tay cầm
packages/sdk     kiểu dữ liệu, điều khiển, âm thanh, nội suy
packages/kit3d   tiện ích three.js dùng chung
packages/cards   bàn, lá bài và khung lượt chơi cho game bài
games/<tên>/     mỗi game một thư mục, có package.json riêng, chỉ tải khi mở
android/         vỏ APK chạy server Go
```

Thêm game mới: [docs/ADD_GAME.md](docs/ADD_GAME.md). Phát hành: [docs/RELEASE.md](docs/RELEASE.md).
