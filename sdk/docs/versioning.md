# Chính sách phiên bản

Có ba số phiên bản khác nhau, đừng nhầm:

| Số | Của | Ở đâu |
|---|---|---|
| `apiVersion` | **API plugin** (đặc tả này) | `manifest.json`, số nguyên |
| `version` | **plugin của bạn** | `manifest.json`, SemVer `MAJOR.MINOR.PATCH` (có thể `-pre`) |
| khoảng trong `dependencies` | thư viện bạn dùng | `manifest.json`, xem [Phụ thuộc](dependencies.md) |

## `apiVersion`

Bản đặc tả hiện tại là **`apiVersion: 1`**. Đặt `apiVersion` bằng bản API bạn viết cho. App chạy plugin có `apiVersion` bằng bản hiện tại **hoặc bản trước đó**; plugin cũ hơn thế thì bị tắt kèm lời "Plugin cần cập nhật", plugin mới hơn app thì "Cần cập nhật KMedia". Mỗi điểm mở rộng và component có test hợp đồng trong app, nên một plugin viết cho `apiVersion: 1` chạy tiếp ở các bản app sau cho tới khi API 1 bị bỏ (được báo trước, xem dưới).

## Thay đổi không làm vỡ

Những thay đổi sau **không tăng** `apiVersion`; plugin cũ không phải sửa:
- thêm hàm API, thêm quyền mới, thêm lỗi `code` mới ở API mới;
- thêm component, thêm điểm mở rộng, thêm trường **tuỳ chọn** vào manifest hay vào dữ liệu trả về / tham số;
- sửa lỗi, nới giới hạn, làm nhanh hơn.

Vì thế, **hãy bỏ qua trường lạ** trong tham số mà app đưa vào hàm export của bạn (ví dụ `onSelection` có thể nhận thêm trường mới) và đừng dựa vào thứ tự khoá.

## Thay đổi làm vỡ và cách báo trước

Đổi nghĩa hay bỏ một API, component, điểm mở rộng hay trường bắt buộc thì **tăng `apiVersion`** (lên 2). Khi đó:
- bản app mới hỗ trợ cả `apiVersion` mới và bản ngay trước nó, nên plugin cũ chạy tiếp ít nhất một đời API;
- thay đổi được ghi trong ghi chú phát hành của SDK và trong `spec.md` (mục "Phiên bản") trước khi app phát hành;
- kho chính thức ghi `apiVersion` từng phiên bản plugin để người dùng thấy bản nào hợp app của mình.

Việc của bạn: ghi đúng `apiVersion`, và khi API mới ra thì cập nhật plugin, đổi `apiVersion`, phát hành `version` mới.

## `version` của plugin bạn

Dùng SemVer: sửa lỗi → PATCH, thêm tính năng → MINOR, đổi cách dùng hay bỏ tính năng → MAJOR. Cài đè cùng `id`: bản mới hơn hoặc bằng thì cài, thấp hơn thì app hỏi "Hạ phiên bản?" (chỉ chế độ nhà phát triển cho hạ). Với **thư viện**, MAJOR còn là ranh giới **khe** (`(id, MAJOR)`, hay `(id, 0.MINOR)` khi MAJOR = 0): bản MAJOR mới cài song song với bản cũ, nên đổi vỡ hợp đồng công khai thì tăng MAJOR là đủ để không làm hỏng plugin đang dùng bản cũ.
