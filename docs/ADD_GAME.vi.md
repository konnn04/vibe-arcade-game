# Thêm một game

[English](ADD_GAME.md)

Tạo `games/<id>/`. Không cần đăng ký ở đâu, web tự tìm thư mục.

| File | Việc |
|---|---|
| `package.json` | Thư viện riêng của game. Game khác không bị tải kèm. |
| `manifest.ts` | Tên, người đóng góp, số người, tuỳ chọn, chiều cầm máy. Luôn được nạp, nên không import three ở đây. |
| `en.ts` | Bản tiếng Anh, gọi `addEnglish({...})`. `manifest.ts` import file này. |
| `help.ts` | Lời giải thích từng lựa chọn và phần Cách chơi, viết sẵn hai thứ tiếng. |
| `cover.webp` | Ảnh bìa 640×400, chụp trong game bằng `node scripts/covers.mjs <id>`, góc máy đặt trong `scripts/covers.json`. |
| `sim.ts` | Luật chơi, `implements GameHost`. Không đụng DOM hay three để test bằng Node. |
| `view.ts` | Hình 3D, trả về `GameView`. |
| `screen.ts` | Xuất `createHost`, `createView`, `interpolate`. |
| `controller.tsx` | Tay cầm, export default một component React. |
| `sim.test.ts` | Tối thiểu: toàn máy chơi hết một trận. |

Khai báo `contributors: ['Konnn04', 'ai:Claude']` trong manifest. Dùng tên đăng nhập GitHub thật cho từng người và tiền tố `ai:` cho trợ lý. [Trang giới thiệu](SITE.vi.md) tự lấy thông tin từ đây.

Luồng dữ liệu: điện thoại gửi trạng thái nút → `sim.input()` trên màn hình chính → `sim.step()` 60 lần/giây → `view.render(state)`. Màn hình phụ và điện thoại xem hình nhận `sim.snapshot()` 30 lần/giây rồi nội suy.

Ngôn ngữ: câu tiếng Việt chính là khoá.

- Nơi hiển thị (`view.ts`, `controller.tsx`) gọi `tr('Đợt {0}', n)`.
- `sim.ts` không gọi `tr`, vì mỗi máy có thể dùng ngôn ngữ khác. Trả `msg('{0} thắng!', tên)` để máy nhận tự dịch.
- `pnpm test` báo ngay câu nào thiếu bản tiếng Anh.

Menu và tiến trình:

- Sảnh chỉ chọn game. Mọi tuỳ chọn hiện ở menu của game, phía sau là một trận do máy chơi, nên `sim` phải chạy được khi không có người.
- `options[].when(o)`: ẩn mục không hợp. `scene: true`: đổi mục này thì dựng lại cảnh nền. `choices[].locked(save)`: khoá màn chưa mở.
- `choices[].mark(save)`: chữ nhỏ cạnh lựa chọn, ví dụ số sao hay kỷ lục.
- `cast(o)`: danh sách tên đối thủ cố định cho lựa chọn đó. Menu ẩn mục chọn số máy.
- `ctx.setSave('m3', 1)` lưu tiến trình trên máy làm màn hình, thêm `'max'` hoặc `'min'` để chỉ giữ kỷ lục; `resume(save)` chọn sẵn màn kế tiếp.
- `ctx.end({ ..., next: { mission: '4' } })` hiện nút chơi tiếp với lựa chọn đó.
- Giải nhiều trận: thêm `carry` (chuỗi bất kỳ, thường là `packPoints(điểm)`), trận sau nhận lại ở `ctx.carry`. Về menu thì giải bị bỏ.
- Leo mười bàn: khai báo bảng `LadderTable[]` rồi dùng `ladderOption`, `ladderCast`, `ladderEnd` của `@arcade/sdk`, xem `games/xidach`.
- Chọn nâng cấp giữa màn: `hud` trả ba món mời kèm số lượt `seq`, điện thoại gửi lại `seq:món` để không bị chọn lặp, xem `games/tank` và `games/zombie/perks.ts`.

Trải nghiệm: đọc `docs/UX.vi.md` trước khi làm tay cầm và HUD.

Nên nhớ:

- Gửi trạng thái, không gửi sự kiện. Nút bấm một lần thì dùng bộ đếm tăng dần (xem `use` trong kart).
- Việc chỉ xảy ra một lần (nổ, bắn) đưa vào `EventLog`, để màn hình nào cũng thấy.
- Thông tin bí mật chỉ trả qua `hud(id)`, đừng để trong `snapshot()`.
- `setOnline(id, false)`: để máy chơi thay cho tới khi người đó quay lại.

Mẫu Blender: mỗi game có file dựng `assets/build.py` xuất ra `.glb`, dùng chung bộ công cụ `tools/blender/kit.py`. Màu và bóng khe nằm ở đỉnh nên không cần texture.

- Xuất lại: `BLENDER=<đường dẫn blender> node tools/blender/build.mjs [cards pets kart tank duo zombie]` (không cần mở Blender). Game mới thì thêm một dòng vào `files` trong file đó.
- Màu `"#rrggbb"` là cố định; `"@"`, `"@d"`, `"@l"` là màu người chơi, sẫm và nhạt.
- Trong game: `const parts = await loadParts(url)` rồi `tint(parts.ten, mauNguoiChoi)`; `merge([...])` ghép nhiều phần thành một lần vẽ.
- Vật lặp nhiều (cây, cỏ) nên dưới 1.500 tam giác.

Kiểm tra trước khi xong: `node scripts/overflow.mjs <id>` đo tràn trên tay cầm, `node scripts/e2e.mjs <kịch bản>` chơi bằng Chrome thật.

Game bài: dùng `@arcade/cards`, xem `games/uno` làm mẫu.

- `CardSim`: khung lượt chơi, nhận mỗi lệnh đúng một lần, máy thay người vắng mặt. Bài úp để trong biến `private`, chỉ trả qua `hud(id)`.
- `CardTable` (`@arcade/cards/table`): mỗi khung hình đưa danh sách lá đang nằm ở đâu, bàn tự lo chia, bay, lật. `fan(i, ...)` xoè bài trước ghế; `from: i` là lá rời tay ghế đó.
- `Hand`, `CardFace`, `useCmd` (`@arcade/cards/hand`): tay bài trên điện thoại, dùng chung hàm vẽ với bàn 3D.

## Nút dời được

Đặt nút trong `<PadArea id="ten-game" slots={LAY}>` (`@arcade/sdk/layout`) và cho mỗi nút một `slot`. Người chơi sẽ kéo đổi chỗ, đổi cỡ được. Nhớ ghi `pad: true` trong manifest để hiện nút **Chỉnh nút**.

- `Slot` là `{ side, x, y, s }`: tâm nút cách mép bên `x`, cách mép dưới `y`, đường kính `s`, tính bằng phần trăm chiều cao tay cầm.
- Bố cục có sẵn: `MOVE` (cần gạt trái), `GUN` (nút bắn to, nút phụ vòng quanh), `FACE` (bốn nút hình thoi như tay cầm máy chơi game).
- `AimButton`: bấm là đánh, giữ rồi kéo là ngắm. `PadButton` nhận thêm `icon`.
- `kind` và `tags` trong manifest dùng cho lọc và tìm kiếm ở sảnh.
