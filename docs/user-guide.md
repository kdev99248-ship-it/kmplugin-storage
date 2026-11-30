# Cài và sử dụng plugin KMedia

## Cài từ kho chính thức

1. Mở **Tủ sách → ⋮ → Plugin → Kho plugin**.
2. Mở kho KMedia, chọn plugin và đọc mô tả.
3. Kiểm tra các quyền plugin yêu cầu và những thư viện sẽ được cài kèm, rồi xác nhận.
4. Quay lại màn Plugin. Nếu có nút cài đặt, điền máy chủ, thư mục hoặc tài khoản mà nguồn của bạn yêu cầu.

Kho chính thức được app cấu hình sẵn. Địa chỉ danh sách:

```text
https://kdev99248-ship-it.github.io/kmplugin-storage/index.json
```

Plugin nguồn thư viện dùng máy chủ hoặc dịch vụ riêng của bạn; cài plugin không tự cung cấp sách hay tài khoản dịch vụ.

## Mở và sử dụng

| Loại | Cách dùng |
|---|---|
| Nguồn thư viện (`library-source`) | Mở màn của nguồn nếu có, cấu hình máy chủ, duyệt/tìm sách và chọn tải. Khả năng phụ thuộc từng plugin. |
| Mở rộng trình đọc (`reader-extension`) | Mở sách, dùng nút trên thanh công cụ hoặc chọn chữ để thấy thao tác plugin đăng ký. Một số plugin thêm biến đổi chữ, nhập/xuất hoặc highlight. |
| Thư viện (`library`) | Được plugin khác gọi; thường không có nút mở. `kmedia.ui.library` cung cấp khuôn giao diện, không phải một nguồn sách. |
| Nguồn nội dung (`content-source`) | Do kho cộng đồng cung cấp; mở nguồn theo hướng dẫn của tác giả. Kho chính thức không nhận loại này. |

## Cài từ file hoặc link

Tải file `.kmplug` từ tác giả rồi dùng **Cài từ file** ở màn Plugin; hoặc dùng **Cài từ link** với URL HTTPS trỏ thẳng tới file `.kmplug`. Link trang mã nguồn hay trang release không phải link tải gói.

App vẫn kiểm gói, chữ ký và quyền. Gói phải được ký khi cài bình thường. Plugin có phụ thuộc cần gói thư viện đi kèm hoặc thư viện phù hợp trong kho đang bật. Nếu thiếu thư viện, hỏi tác giả về bản đóng gói kèm phụ thuộc.

## Thêm kho cộng đồng

Ở màn Kho plugin, thêm URL HTTPS trỏ tới **`index.json`**, không phải trang chủ GitHub. Đọc cảnh báo và xác nhận kho bạn tin cậy. Kho cộng đồng do người khác duyệt; plugin không trở thành plugin chính thức chỉ vì bạn thêm kho vào app.

## Quyền và dữ liệu

Trước khi cấp quyền, xem plugin cần kết nối máy chủ nào và có cần đọc/nhập sách hay không. Plugin chạy trong hộp cát; thao tác đi qua API của app theo quyền đã duyệt. Chữ ký xác định tác giả và tính toàn vẹn của gói; bạn vẫn cần xem quyền và đánh giá độ tin cậy của tác giả.

Điền thông tin máy chủ/đăng nhập trong cài đặt plugin. Khi báo lỗi công khai, gửi tên plugin, phiên bản, phiên bản KMedia và các bước tái hiện; che thông tin riêng trong log, không gửi mật khẩu hoặc mã ghép cặp.

## Cập nhật, tắt và gỡ

Mở Kho plugin và dùng **Kiểm tra cập nhật**; xem quyền mới trước khi chấp thuận. Cập nhật cùng `id` phải dùng cùng khóa ký đã tin cậy. Với plugin cài bằng file/link, bạn có thể cài file phiên bản mới do tác giả cung cấp.

Trong màn Plugin, dùng công tắc bật/tắt hoặc thao tác gỡ. Xem cảnh báo trước khi gỡ vì dữ liệu riêng của plugin có thể bị xóa. Thư viện cài tự động được dọn khi không còn plugin nào dùng; thư viện được cài tay được giữ lại.

Nếu kho thu hồi phiên bản đã cài, app tắt bản đó khi nhận danh sách thu hồi. Đọc lý do rồi cập nhật sang bản không bị thu hồi hoặc gỡ plugin.

## Xử lý lỗi thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| Kho không tải được | Kiểm tra mạng và URL `index.json`; thử lại sau. |
| Không thấy plugin mới | Kiểm tra cập nhật. Sau merge PR, người giữ kho còn phải phát hành lại danh sách đã ký. |
| Gói chưa ký | Tải bản đã ký từ tác giả. Chế độ nhà phát triển dành cho tự thử plugin. |
| Chữ ký/SHA-256 không khớp | Dừng cài và báo tác giả/người giữ kho; không sửa hash để bỏ qua kiểm tra. |
| Khóa ký cập nhật khác bản cũ | Hỏi tác giả xác nhận; không gỡ bản cũ để thử vượt lỗi vì có thể mất dữ liệu. |
| Thiếu hoặc xung đột thư viện | Kiểm tra kho đang bật, cập nhật plugin liên quan hoặc xin bản kèm phụ thuộc tương thích. |
| Cài xong không có màn mở | Kiểm tra loại plugin; thư viện không có màn riêng, mở rộng trình đọc xuất hiện trong sách. |
| Thiếu quyền/không truy cập được máy chủ | Kiểm tra quyền plugin, cấu hình máy chủ và thông tin đăng nhập. |

Tác giả cần chạy thử code, xem [Bắt đầu với SDK](../../plugin-sdk/docs/getting-started.md).
