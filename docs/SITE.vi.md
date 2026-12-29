# Trang giới thiệu game

[English](SITE.md) · [Trang web](https://konnn04.is-a.dev/vibe-arcade-game/) · [Danh mục JSON](https://konnn04.is-a.dev/vibe-arcade-game/games.json)

Trang tĩnh nằm trong `site/`, dùng HTML, CSS và JavaScript. Trình duyệt tải `games.json` bằng `fetch` ngay trên trang, không cần máy chủ Go.

## Chạy thử

Cài Node.js 24, pnpm và Chrome hoặc Chromium. Nếu trình duyệt nằm ở nơi khác, đặt biến `CHROME` trỏ tới tệp chạy.

```sh
pnpm install --frozen-lockfile
node scripts/site.mjs
node scripts/site-test.mjs
pnpm exec vite preview --outDir _site
```

Mở địa chỉ HTTP do Vite in ra. Dựng lại khi sửa trang hoặc game. Nếu triển khai ở nơi khác, đặt `SITE_URL` thành URL công khai gồm cả đường dẫn dự án để cập nhật thẻ chia sẻ và sơ đồ trang.

## Dữ liệu và người đóng góp

Script dùng Vite đọc cùng danh sách với sảnh game, gồm phiên bản, liên kết ủng hộ công khai, thông tin game, ảnh bìa, clip, ảnh tùy chọn và hướng dẫn hai ngôn ngữ. Đường dẫn ảnh và clip tính từ tệp JSON. `minPlayers` tính cả máy, `defaultPlayers` là số điện thoại tối đa khi dùng thiết lập mặc định, `maxPlayers` xét thêm các lựa chọn khác.

Ghi tên đăng nhập GitHub trong `contributors` của từng manifest. Thêm tiền tố `ai:` cho trợ lý. Mỗi lần dựng chỉ tra cứu một lần cho mỗi người. Khi API lỗi, trang dùng liên kết và ảnh theo tên đăng nhập. Trợ lý có biểu tượng riêng. Game chạy trong LAN chỉ hiện tên.

Mỗi game có trang `games/<id>/`, mô tả, URL chuẩn, dữ liệu có cấu trúc và ảnh chia sẻ 1200 × 630 riêng. Script còn tạo `sitemap.xml`, `robots.txt` và ảnh cho trang chính.

## Triển khai

Trong Settings → Pages → Source, chọn **GitHub Actions**. Workflow Website kiểm tra pull request, `dev` và `main`. Chỉ `main` xuất bản. CI đưa tệp đã dựng lên nhánh riêng `gh-page` và triển khai cùng gói đó lên GitHub Pages. Sửa mã nguồn trên `dev` để CI cập nhật nhánh này.
