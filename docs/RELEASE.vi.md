# Phát hành

[English](RELEASE.md)

Nhánh `dev` để làm việc, `main` để phát hành.

1. Trên `dev`: sửa `VERSION` và cập nhật `CHANGELOG.md` bằng tiếng Anh và `CHANGELOG.vi.md` bằng tiếng Việt.
2. Gộp `dev` vào `main`. CI chạy test, đóng gói và tạo Release `v<VERSION>` kèm file Windows, Linux, Android.

Đẩy lên `main` mà không đổi `VERSION` thì ra bản phụ `v<VERSION>-build.<số>`. Đẩy lên `dev` chỉ chạy kiểm tra, không đóng gói; cần file thử thì vào Actions → build → Run workflow, chọn nhánh `dev`, rồi lấy ở mục Artifacts.

Xem [cách triển khai trang giới thiệu](SITE.vi.md).

## Tên ứng dụng và intro

Sửa `host/about.json` để đặt mặc định khi dựng bản mới. Trường `name` dùng cho web, cửa sổ máy chủ và tên ứng dụng Android. Để đổi tên trên web và cửa sổ máy chủ sau khi dựng, sao chép [tệp mẫu](intro.example.json) thành `config.json`, lưu dưới dạng UTF-8 rồi mở máy chủ với tùy chọn `--config config.json`. Trên Windows có thể chạy từ thư mục chứa hai tệp.

```powershell
.\arcade-lan.exe --config .\config.json
```

Thay `arcade-lan.exe` bằng tên tệp vừa tải. Khởi động lại máy chủ sau khi sửa cấu hình. Chỉ cần khai báo các giá trị muốn thay đổi.

- `name` là tên hiển thị trên tab, intro và trang chọn thiết bị.
- `introMs` là thời gian intro tính bằng mili giây, mặc định 4000. Đặt 0 để tắt. Quét mã phòng, vào thẳng tay cầm hoặc mở lại vai trò đã chọn sẽ bỏ qua intro.
- `mascot` nhận một trong các tên Mèo, Gấu trúc, Cáo, Thỏ, Cún, Trâu, Voi, Cọp. Mặc định dùng Mèo.
- `introText` thay câu hướng dẫn bằng lời giới thiệu riêng, hiển thị nguyên văn ở mọi ngôn ngữ. Để trống để dùng hướng dẫn tiếng Việt hoặc tiếng Anh theo thiết bị.
- Bật `showAuthor` để hiện tên `author` trên intro. Các giá trị hiển thị được gửi tới trình duyệt trong mạng LAN.

## Đánh giá và ủng hộ

Bản phát hành từ CI: đặt secret `DISCORD_WEBHOOK_URL` trong Settings → Secrets → Actions. Lúc đóng gói, link được gắn vào tệp host nên người tải về không phải cấu hình. Tệp phát hành là công khai, ai rành cũng lấy được link này. Hãy dùng webhook riêng cho một kênh chỉ nhận đánh giá. Nếu bị spam thì xoá webhook, tạo cái mới, đổi secret rồi phát hành lại.

Muốn dùng webhook khác hoặc tự dựng: tạo tệp `arcade.json` đặt cạnh tệp host rồi mở lại host. Cửa sổ đen của host sẽ ghi "Đánh giá sao: gửi về Discord".

```json
{ "discordWebhookUrl": "https://discord.com/api/webhooks/..." }
```

Nếu không, máy chủ đọc hai biến môi trường khi khởi động. Biến môi trường được ưu tiên hơn tệp `--config`. Giá trị rỗng sẽ tắt tính năng tương ứng.

- `DISCORD_WEBHOOK_URL` hoặc `discordWebhookUrl` trong JSON nhận URL webhook HTTPS đầy đủ từ Discord. Không đưa vào kho mã hay tệp chia sẻ. Đặt rỗng để tắt cả link gắn sẵn.
- `DONATE_URL` hoặc `donateUrl` trong JSON nhận liên kết HTTPS công khai. Mặc định lấy từ `donate` trong `host/about.json` nếu chưa đặt.

Sau 5 phút chơi, điện thoại hiện nút góp ý. Cuối ván, nếu chưa góp ý hoặc bỏ qua, bảng đánh giá 1–5 sao tự mở. Khi chưa cấu hình Discord, số sao gần nhất của từng game chỉ lưu trên trình duyệt đó. Nếu đã cấu hình, máy chủ gửi số sao, loại góp ý, nội dung, mã game, phiên bản, tên trong game, trình duyệt, loại máy và cỡ màn hình khi người chơi bấm gửi. Cần Internet để gửi hoặc mở liên kết ủng hộ. Chơi trong LAN vẫn hoạt động ngoại tuyến.

## Khoá ký APK

Không có khoá thì CI ký bằng khoá debug mới mỗi lần, và muốn cập nhật phải gỡ bản cũ. Tạo khoá một lần:

```
keytool -genkeypair -keystore arcade.jks -alias arcade -keyalg RSA -keysize 3072 -validity 10000
```

Rồi thêm vào Settings → Secrets → Actions: `ANDROID_KEYSTORE_BASE64` (nội dung file ở dạng base64), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Giữ file `.jks` ở nơi an toàn, đừng commit.
