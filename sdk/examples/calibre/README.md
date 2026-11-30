# Calibre (plugin mẫu, `library-source`)

Duyệt, tìm và tải sách từ **máy chủ nội dung** của Calibre vào Tủ sách của KMedia, đồng bộ tiến độ đọc hai chiều. Mẫu đầy đủ cho loại `library-source` (spec §6.1), màn dựng bằng `kmedia.ui.library`.

## Chuẩn bị Calibre

1. Calibre → *Kết nối/chia sẻ* → *Bật máy chủ nội dung*. Ghi lại địa chỉ (ví dụ `http://192.168.1.10:8080`).
2. Muốn đồng bộ tiến độ: *Tuỳ chỉnh → Thêm cột của riêng bạn*, tạo cột **`#progress`** kiểu *Số nguyên* (0–100). Tuỳ chọn thêm cột **`#kmedia_sync`** kiểu *Chữ dài* để giữ vị trí chính xác và thời điểm đọc.
3. Đồng bộ cần quyền ghi: bật đăng nhập (*Máy chủ → Người dùng*, cho người dùng quyền sửa) hoặc chạy máy chủ với `--enable-local-write` khi chỉ dùng trong mạng nhà.

## Cài trong KMedia

Trang plugin → nhập địa chỉ, tên đăng nhập, mật khẩu (lưu trong Android Keystore), tên các cột. Calibre đăng nhập kiểu *digest* khi chạy `http` và *basic* khi `https`; plugin tự nhận ra kiểu nào.

## Làm gì

| Việc | Cách |
|---|---|
| Duyệt / tìm | `/ajax/search` + `/ajax/books`; tab *Mới thêm*, *Theo tên*, *Đang đọc* (cột tiến độ 1–99) |
| Thêm vào Tủ sách | bấm *Thêm bản EPUB/TXT* → `library.add({url, headers, source: {id}})`; app tải, sách mang nhãn "Plugin Calibre". Tải lại cùng sách mà file trên máy chủ đã đổi: vị trí, bookmark, highlight chuyển sang file mới |
| Gửi tiến độ | khi rời trang đọc, app gọi `pushProgress` → `/cdb/set-fields` ghi `#progress` (và `#kmedia_sync`) |
| Lấy tiến độ | khi mở sách, app gọi `pullProgress`; vị trí trên máy chủ mới hơn thì app hỏi "Chuyển tới" |

## Giới hạn

- Chỉ EPUB và TXT (KMedia chưa đọc PDF / CBZ).
- Ảnh bìa chỉ hiện với máy chủ không cần đăng nhập (app tải ảnh không kèm thông tin đăng nhập).
- Highlight / ghi chú của trình đọc Calibre (annotations) chưa đồng bộ: vị trí của Calibre là EPUB CFI, của KMedia là locator riêng.

Kiểm: `CalibrePluginTest` trong app chạy với một máy chủ Calibre giả (digest, tìm, tải, ghi cột, đọc cột).
