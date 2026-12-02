# Quyền

Plugin chỉ làm được những gì nó **xin** trong `permissions` và người dùng đã duyệt. Plugin không thêm được quyền Android: quyền Android nằm sẵn trong app (danh sách cho phép), nên một API mới cần bản app mới.

## Bảng quyền

| Quyền | Cho phép | Người dùng thấy |
|---|---|---|
| *(không cần xin)* | `html.*`, `log.*`, `storage.*` (≤ 5 MB), `ui.*`, `plugin.*`, `crypto.*` | — |
| `network:<tên miền>` | `http.fetch` tới tên miền đó (`*.example.com` gồm tên miền con) | "Kết nối tới example.com" |
| `network:user-host` | `http.fetch` tới máy chủ **người dùng tự nhập** trong cài đặt (field `type: "server"`) | "Kết nối tới máy chủ bạn nhập" |
| `network.http:<tên miền>` | Như `network:` nhưng cho cả `http` **không mã hoá**, chỉ đúng tên miền đó (không `*.`). Dành cho nguồn cũ chưa có https, chủ yếu do bộ nhập vBook thêm; KMedia 1.0.3 trở lên | "Kết nối không mã hoá (http) tới example.com", mức cảnh báo cao |
| `web.session:<tên miền>` | Phiên WebView riêng của plugin; mọi trang/tài nguyên còn cần `network` tương ứng | "Mở phiên trình duyệt tại example.com" |
| `files.read` | `files.pick` | "Mở file bạn chọn" |
| `files.write` | `files.save` | "Lưu file vào chỗ bạn chọn" |
| `library.read` | `library.books`, `library.book` (không có chữ của sách) | "Xem danh sách sách và tiến độ đọc" |
| `library.import` | `library.add` | "Thêm sách vào Tủ sách" |
| `reader.text` | `reader.text` | "Đọc nội dung sách đang mở" |
| `reader.decorate` | `reader.decorate`, móc `highlighters` | "Tô màu, chú thích chữ trên trang" |
| `speech` | `reader.speak` | "Đọc to bằng giọng của app" |
| `media` | `media.play` | "Phát âm thanh khi tắt màn hình" |
| `notify` | `notify.show` | "Gửi thông báo" |
| `jobs` | `jobs.schedule` | "Tự chạy định kỳ" |

Quy tắc viết tên miền: chữ thường, không giao thức, cổng hay đường dẫn; `*.` chỉ ở đầu; không có `network:*`. Chỉ `https`, trừ máy chủ người dùng nhập (cho `http`, vì máy chủ nhà hiếm có chứng chỉ) và tên miền khai bằng `network.http:`.

`contentSource.urlPatterns` không tự cấp quyền. Mỗi host trong mẫu phải được quyền `network:` của plugin bao phủ; mẫu `*.example.com` cần quyền wildcard phù hợp, không thể chỉ xin quyền cho một host con. Host wildcard khớp cả miền gốc và tên miền con nhiều cấp, nên cần `network:*.example.com`.

**Xin ít nhất có thể.** Mỗi quyền thêm là một dòng trên màn xác nhận mà người dùng phải đọc. Nếu cần đọc một trang cụ thể, xin `network:example.com`, đừng xin máy chủ tự nhập; nếu chỉ cần một file một lần, dùng `files.pick` thay vì quyền rộng hơn.

Plugin thư viện (`library`) phải để `permissions` trống: nó chạy **với quyền của plugin đang dùng nó**.

`web.session` dùng cùng cách viết tên miền và wildcard như `network:`. Cấp
`web.session:reader.example` không tự cấp quyền mạng; khai cả
`network:reader.example`. Miền CDN cũng cần cả hai quyền nếu Browser tải tài nguyên
từ đó. Cookie thuộc profile riêng từng plugin; không dùng profile của trình duyệt
trong app. `image.info/compose` không cần quyền với data URI cục bộ; URL ảnh vẫn
kiểm quyền mạng như `http.fetch`.

## Màn xác nhận lúc cài

Cài xong chưa chạy: app hiện một màn liệt kê quyền bằng lời ở cột "Người dùng thấy", danh sách thư viện sẽ cài hoặc cập nhật kèm plugin đang dùng chúng, và dung lượng. Quyền `notify` còn xin thêm quyền thông báo của Android (Android 13+). Cài **tất cả hoặc không gì cả**: kiểm chữ ký và nạp thử mọi gói trước, rồi mới ghi. Cập nhật plugin mà bản mới xin thêm quyền thì màn xác nhận nêu rõ quyền mới.

## Thu hồi và lỗi `permission_denied`

Người dùng thu hồi từng quyền ở trang cài đặt của plugin. API của quyền đã thu hồi ném `KMediaError` mã `permission_denied`; plugin **không bị crash**. Hãy bắt lỗi này và hiện lời nhắn có ích:

```js
try { await notify.show({ title: "Chương mới", text }); }
catch (e) { if (e.code !== "permission_denied") throw e; /* người dùng đã tắt thông báo: bỏ qua */ }
```

Quyền `jobs` bị thu hồi thì lần chạy bị bỏ qua nhưng lịch vẫn giữ.

## Máy chủ người dùng nhập

Plugin nguồn thư viện thường nối tới máy chủ của người dùng (Calibre, WebDAV…): địa chỉ chưa biết lúc viết. Khai một field cài đặt `type: "server"` và xin `network:user-host`:

```json
"permissions": ["network:user-host"],
"contributes": {"settings": {"fields": [
  {"key": "server", "type": "server", "title": "Địa chỉ máy chủ", "placeholder": "http://192.168.1.10:8080"}
]}}
```

Đây là **máy chủ duy nhất** mà quyền này mở; địa chỉ khác bị `host_not_allowed`. Đọc bằng `(await plugin.settings()).server`. Mật khẩu: field `type: "secret"`, đọc bằng `secrets.get`.
