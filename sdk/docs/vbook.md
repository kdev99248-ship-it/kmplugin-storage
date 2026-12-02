# Nhập extension vBook

KMedia chạy được phần lớn extension viết cho vBook: nguồn truyện chữ, truyện tranh và extension dịch. Bạn không cần viết lại gì: app chuyển extension thành plugin KMedia lúc nhập, rồi chạy script gốc qua thư viện tương thích [`kmedia.compat.vbook`](../libraries/kmedia.compat.vbook/README.md).

> Cần KMedia **1.0.3** trở lên. Bản cũ hơn nhập được nhưng script không chạy đúng (lớp tương thích 1.x). Extension đã nhập bằng bản cũ: nhập lại sau khi cập nhật app, bản mới sẽ thay bản cũ.

## Cách nhập

Mở **Tủ sách → ⋮ → Plugin**, rồi:

| Bạn có | Làm |
|---|---|
| File `plugin.zip` của một extension | **Cài từ file**, chọn file đó |
| Link tải thẳng `plugin.zip` | **Cài từ link**, dán link |
| Link kho JSON vBook (file có `data[]` liệt kê extension) | **Cài từ link**, dán link, rồi chọn extension muốn cài trong danh sách |
| Link GitHub của kho `Darkrai9x/vbook-extensions` | **Cài từ link**, dán link trang GitHub; app tự đổi sang `plugin.json` của kho |

`plugin.json` lẻ của một extension (chỉ mô tả, không có code trong `src/`) và ZIP chứa cả kho nhiều extension không nhập được. Hãy dùng `plugin.zip` của từng extension hoặc link kho JSON.

Trước khi cài, màn xác nhận cho biết:

- **Quyền mạng** suy ra từ `source` và các địa chỉ trong script. Nguồn còn dùng `http://` xin quyền **kết nối không mã hoá**, hiện ở mức cảnh báo cao.
- **Hàm vBook đã chuyển** (`home`, `search`, `detail`, `toc`, `chap`…, hoặc `translate`).
- **Hàm/API chưa hỗ trợ**: phần này của extension sẽ không chạy. Đọc kỹ trước khi cài.

Gói nhập được ký bằng một khoá riêng của máy bạn, nên cập nhật extension (nhập lại bản mới) giữ nguyên dữ liệu của plugin. Gói này không đưa lên kho chính thức được.

## Dùng sau khi nhập

- **Nguồn truyện chữ / truyện tranh** xuất hiện ở **Plugin → Truyện online**: xem Hot / Mới, tìm truyện, đọc chương trực tiếp, hoặc tải vào Tủ sách thành TXT (truyện tranh thành CBZ). Truyện đã tải được kiểm chương mới định kỳ.
- **Extension dịch** (`script.translate`) thành một bộ dịch online: chọn ở **Từ điển → Cách dịch chương** của từng truyện. Nếu dịch vụ cần khoá, nhập ở trường **API key** trong cài đặt plugin. Chi tiết và lưu ý quyền riêng tư: [Plugin dịch online](translators.md).
- Trang mà extension mở bằng trình duyệt ẩn (`Engine.newBrowser`) cần quyền phiên trình duyệt, cũng hiện ở màn cài. Gặp captcha hoặc bước "kiểm tra trình duyệt", app đưa trang lên để **bạn tự** giải; app không vượt captcha thay bạn.

## Những gì chưa chạy

| Thứ | Hiện trạng |
|---|---|
| Script mã hoá (`metadata.encrypt: true`) | Từ chối khi nhập. vBook không công bố cách giải mã. |
| Loại extension audio, video, tin tức, diễn đàn, TTS, AI | Chưa có chỗ trong KMedia; nhập sẽ báo lỗi loại. |
| `WebSocket`, `CryptoJS.AES.encryptGcm/decryptGcm`, `WordArray.random` | Chưa hỗ trợ; script gọi tới sẽ lỗi. |
| `explore`, `track`, `filter`, `config` động, bình luận | Bị bỏ qua, ghi trong danh sách chưa hỗ trợ. |
| `Qt.translate` trong script nguồn | Trả nguyên văn. Dịch bằng VietPhrase hoặc plugin dịch trong trình đọc. |
| Mục lục rất dài | Mỗi plugin tối đa 60 yêu cầu mạng mỗi phút; mục lục cần hơn khoảng 110 trang trong một lần có thể hết giờ. |

Hợp đồng của extension dịch (`execute(text, from, to, apiKey)` trả `Response.success(bản dịch)`) suy từ các extension dịch công khai của vBook. Gặp extension dịch chạy sai, hãy báo kèm link `plugin.zip`.

## Gỡ lỗi

| Hiện tượng | Nguyên nhân thường gặp |
|---|---|
| "Đây là plugin.json mô tả extension, chưa có mã trong src/" | Bạn mở `plugin.json` lẻ. Dùng `plugin.zip` hoặc link kho JSON. |
| "ZIP của cả kho chứa nhiều extension" | Chọn từng `plugin.zip`, hoặc nhập link JSON của kho. |
| "Đường dẫn plugin phải là HTTPS" | Kho JSON trỏ tới link `http://` hoặc có thông tin đăng nhập trong link. |
| Nguồn mở được nhưng danh sách trống | Trang nguồn đổi giao diện; cập nhật extension từ tác giả rồi nhập lại. |
| Lỗi "(mạng: host_not_allowed)" | Script gọi một tên miền không suy ra được lúc nhập (thường là địa chỉ ghép động). Báo tác giả extension hoặc người giữ KMedia. |
| Chữ Trung bị lỗi phông | Trang dùng GBK/Big5 mà không khai trong `Content-Type`; báo kèm link chương. |

Nhật ký lỗi của plugin xem ở trang plugin khi bật **Chế độ nhà phát triển** (xem [Gỡ lỗi](debugging.md)). Khi báo lỗi, ghi tên extension, phiên bản, link `plugin.zip`, link truyện/chương và câu báo lỗi; đừng gửi cookie hay tài khoản.

## Bản quyền nội dung

Nguồn truyện online lấy nội dung từ trang web của bên thứ ba. Người dùng tự chịu trách nhiệm về quyền dùng nội dung của trang đó. Kho plugin chính thức **không nhận** nguồn nội dung, kể cả bản nhập từ vBook; xem [Đưa plugin lên kho](repository.md) để lập kho riêng.
