# Phát hành

Nhánh `dev` để làm việc, `main` để phát hành.

1. Trên `dev`: sửa `VERSION` và thêm mục mới ở đầu `CHANGELOG.md`.
2. Gộp `dev` vào `main`. CI chạy test, đóng gói và tạo Release `v<VERSION>` kèm file Windows, Linux, Android.

Đẩy lên `main` mà không đổi `VERSION` thì ra bản phụ `v<VERSION>-build.<số>`. Đẩy lên `dev` chỉ chạy kiểm tra, không đóng gói; cần file thử thì vào Actions → build → Run workflow, chọn nhánh `dev`, rồi lấy ở mục Artifacts.

## Tác giả và link ủng hộ

Sửa `host/about.json`. Để `donate` trống thì app và cửa sổ lệnh ẩn phần ủng hộ; điền địa chỉ `https://…` thì cả hai cùng hiện.

## Khoá ký APK

Không có khoá thì CI ký bằng khoá debug mới mỗi lần, và muốn cập nhật phải gỡ bản cũ. Tạo khoá một lần:

```
keytool -genkeypair -keystore arcade.jks -alias arcade -keyalg RSA -keysize 3072 -validity 10000
```

Rồi thêm vào Settings → Secrets → Actions: `ANDROID_KEYSTORE_BASE64` (nội dung file ở dạng base64), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Giữ file `.jks` ở nơi an toàn, đừng commit.
