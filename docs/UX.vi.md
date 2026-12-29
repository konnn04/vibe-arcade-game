# Chuẩn trải nghiệm

[English](UX.md)

Người chơi ngồi chung phòng, ít ai đọc luật trước. Mọi game phải tự trả lời được ba câu ở bất kỳ lúc nào:

1. **Đang có chuyện gì?** Pha nào, còn bao lâu, ai vừa làm gì.
2. **Tôi phải làm gì, để làm gì?** Một câu mệnh lệnh ngay trên điện thoại, nút ghi rõ kết quả ("Soi Tèo", không ghi "Xong" hay "Cách 1").
3. **Việc tôi làm đi tới đâu rồi?** Thanh tiến độ, số đếm, dấu đã nhận.

Bắt buộc:

- **Chuyện lớn phải thấy và nghe được**: gục, bị loại, trúng đòn nặng, tới lượt, thắng thua, trùm xuất hiện. Dùng `Notice` (`@arcade/sdk/notice`): `goal()` cho mục tiêu luôn hiện, `big()` cho băng lớn, `toast()` cho tin nhỏ, kèm `sfx` và rung cho người liên quan.
- **Vật trong thế giới phải tự giới thiệu**: lại gần thì hiện tên, tác dụng, nút bấm và giá.
- **Chọn người, chọn đồ**: thẻ có hình, tên, màu, trạng thái. Chọn xong thẻ đổi rõ rệt, nút xác nhận nhắc lại lựa chọn. Không chọn được thì ghi vì sao.
- **Bản đồ lớn** phải có bản đồ nhỏ và mũi tên chỉ tới việc cần làm.
- **Chọn súng, tướng, bản đồ**: có hình cạnh chữ.
- Nút cùng loại nằm cùng chỗ suốt trận. Chữ trên điện thoại tối thiểu 13px, nút tối thiểu 44px.
- TV và điện thoại dùng cùng tên gọi, cùng màu cho một thứ.

Menu:

- `games/<id>/help.ts` xuất `help({ opts, guide })` (`@arcade/sdk`), câu nào cũng ghi hai thứ tiếng `['Việt', 'English']`. `opts[mục][giá trị]` giải thích từng lựa chọn, `opts[mục]._` giải thích cả mục. `guide` là phần **Cách chơi**: vài mục ngắn (cách thắng, việc cần làm, điều khiển, mẹo).
- Mục `mode` (hoặc mục đầu tiên) hiện thành thẻ lớn, lựa chọn nào cũng phải có lời giải thích; `web/src/help.test.ts` kiểm việc này.
- Nhiều công tắc cùng loại thì đặt cùng `group` để gom vào một ô.
- Ảnh lựa chọn: `pics/<mục>-<giá trị>.webp`, chụp bằng `scripts/pics.mjs`.
- Clip giới thiệu: `clip.mp4` trong thư mục game, 7 giây, quay bằng `node scripts/clips.mjs <game>` khi máy tự chơi. Thiếu clip thì hiện ảnh bìa.
