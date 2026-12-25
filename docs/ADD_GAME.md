# Thêm một game

Tạo `games/<id>/`. Không cần đăng ký ở đâu, web tự tìm thư mục.

| File | Việc |
|---|---|
| `package.json` | Thư viện riêng của game. Game khác không bị tải kèm. |
| `manifest.ts` | Tên, số người, tuỳ chọn, chiều cầm máy. Luôn được nạp, nên không import three ở đây. |
| `en.ts` | Bản tiếng Anh, gọi `addEnglish({...})`. `manifest.ts` import file này. |
| `cover.svg` | Ảnh bìa 320×200. |
| `sim.ts` | Luật chơi, `implements GameHost`. Không đụng DOM hay three để test bằng Node. |
| `view.ts` | Hình 3D, trả về `GameView`. |
| `screen.ts` | Xuất `createHost`, `createView`, `interpolate`. |
| `controller.tsx` | Tay cầm, export default một component React. |
| `sim.test.ts` | Tối thiểu: toàn máy chơi hết một trận. |

Luồng dữ liệu: điện thoại gửi trạng thái nút → `sim.input()` trên màn hình chính → `sim.step()` 60 lần/giây → `view.render(state)`. Màn hình phụ và điện thoại xem hình nhận `sim.snapshot()` 30 lần/giây rồi nội suy.

Ngôn ngữ: câu tiếng Việt chính là khoá.

- Nơi hiển thị (`view.ts`, `controller.tsx`) gọi `tr('Đợt {0}', n)`.
- `sim.ts` không gọi `tr`, vì mỗi máy có thể dùng ngôn ngữ khác. Trả `msg('{0} thắng!', tên)` để máy nhận tự dịch.
- `pnpm test` báo ngay câu nào thiếu bản tiếng Anh.

Menu và tiến trình:

- Sảnh chỉ chọn game. Mọi tuỳ chọn hiện ở menu của game, phía sau là một trận do máy chơi, nên `sim` phải chạy được khi không có người.
- `options[].when(o)`: ẩn mục không hợp. `scene: true`: đổi mục này thì dựng lại cảnh nền. `choices[].locked(save)`: khoá màn chưa mở.
- `ctx.setSave('m3', 1)` lưu tiến trình trên máy làm màn hình; `resume(save)` chọn sẵn màn kế tiếp.
- `ctx.end({ ..., next: { mission: '4' } })` hiện nút chơi tiếp với lựa chọn đó.
- Giải nhiều trận: thêm `carry` (chuỗi bất kỳ, thường là `packPoints(điểm)`), trận sau nhận lại ở `ctx.carry`. Về menu thì giải bị bỏ.

Nên nhớ:

- Gửi trạng thái, không gửi sự kiện. Nút bấm một lần thì dùng bộ đếm tăng dần (xem `use` trong kart).
- Việc chỉ xảy ra một lần (nổ, bắn) đưa vào `EventLog`, để màn hình nào cũng thấy.
- Thông tin bí mật chỉ trả qua `hud(id)`, đừng để trong `snapshot()`.
- `setOnline(id, false)`: để máy chơi thay cho tới khi người đó quay lại.

Mẫu Blender: `games/zombie/assets/build_models.py` dựng và xuất `.glb`, màu nằm ở đỉnh nên không cần texture.
