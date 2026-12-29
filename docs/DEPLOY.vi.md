# Triển khai lên internet

[English](DEPLOY.md)

Bình thường máy chủ chạy trong mạng ở nhà. Chế độ internet đưa nó lên máy chủ công khai, phía sau một mật khẩu dùng chung. Ai chưa có mật khẩu thì chỉ thấy trang hỏi mật khẩu: không thấy phòng, không tải được game, không mở được kết nối nào.

## Cần có

- Máy chủ chạy được Docker, hoặc [Coolify](https://coolify.io).
- Tên miền có HTTPS. Điện thoại cần HTTPS để lái bằng cách nghiêng máy, và mật khẩu không được gửi đi khi chưa mã hoá.
- Reverse proxy hỗ trợ WebSocket. Proxy có sẵn của Coolify dùng được.

Nên chọn máy chủ gần người chơi. Mỗi lần bấm nút phải đi tới máy chủ rồi quay về, nên càng xa càng trễ. Game nhanh như đối kháng, bắn súng và nhịp điệu bị ảnh hưởng trước.

## Cài đặt

| Biến | Giá trị |
|---|---|
| `ALLOW_INTERNET` | `1` để bật chế độ internet. Dockerfile đã đặt sẵn. |
| `PASSWORD` | Bắt buộc, ít nhất 8 ký tự. Thiếu thì máy chủ không chạy. Nên dùng mật khẩu dài, không trùng với nơi khác. |
| `PORT` | Cổng HTTP, mặc định `8080`. |
| `DISCORD_WEBHOOK_URL`, `DONATE_URL` | Không bắt buộc, giống khi chạy ở nhà. |

Chỉ đặt `PASSWORD` trong biến môi trường của máy chủ. Đừng ghi vào Dockerfile hay đưa lên Git.

Thư mục `/data` giữ khoá ký vé của người đã nhập mật khẩu. Gắn nó thành volume, nếu không mỗi lần triển khai lại mọi người phải nhập lại mật khẩu.

## Coolify

1. Tạo resource mới từ repo Git này, chọn kiểu build **Dockerfile**.
2. Đặt cổng mở ra là `8080`.
3. Ở phần biến môi trường, thêm `PASSWORD` và đánh dấu là bí mật. Biến này chỉ cần lúc chạy, không cần lúc build.
4. Thêm persistent volume gắn vào `/data`.
5. Đặt đường dẫn kiểm tra sức khoẻ là `/healthz`.
6. Nhập tên miền có `https://` rồi triển khai.

Chỉ chạy một bản. Phòng chơi nằm trong bộ nhớ, nên hai bản chung một tên miền sẽ tách người chơi ra, và triển khai lại sẽ ngắt ván đang chơi.

## Docker

```sh
docker build -t arcade .
docker run -d --name arcade --restart unless-stopped -p 127.0.0.1:8080:8080 -e PASSWORD -v arcade-data:/data arcade
```

`-e PASSWORD` không kèm giá trị sẽ lấy từ shell của bạn, nên mật khẩu không nằm trong lịch sử lệnh. Đặt một proxy có HTTPS ở phía trước. Với Caddy chỉ cần:

```
play.example.com {
    reverse_proxy 127.0.0.1:8080
}
```

## Không dùng Docker

Bản Linux hoặc Windows thường cũng chạy được. Đặt các biến trên rồi mở chương trình với `--data` trỏ tới thư mục giữ lâu dài. Chế độ internet không tự mở trình duyệt và không tự tạo chứng chỉ.

## Vào chơi

1. Trên TV hoặc laptop, mở tên miền, nhập mật khẩu, chọn **Màn hình** rồi mở phòng.
2. Mã QR dùng tên miền của bạn nên điện thoại ở mạng nào cũng vào được. Mỗi điện thoại nhập mật khẩu một lần, nhớ trong 30 ngày.
3. Một phòng có tối đa 20 màn hình cùng xem.

Màn hình mở phòng mới là máy chạy game, không phải máy chủ. Giữ tab đó mở và đang hiện.

## Mật khẩu

- Sai 8 lần thì địa chỉ đó phải đợi 10 phút.
- Muốn đổi mật khẩu thì sửa `PASSWORD` rồi khởi động lại. Vé cũ hết hiệu lực ngay.
- Ai có mật khẩu đều mở phòng và vào phòng được. Chỉ đưa cho người bạn muốn chơi cùng.
