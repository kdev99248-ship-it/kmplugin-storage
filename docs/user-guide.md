# Cài và dùng plugin KMedia

Plugin thêm tính năng cho KMedia: nối máy chủ sách của bạn, đọc truyện từ trang web, dịch truyện online, tra từ, tô màu lời thoại, nhập và xuất sách… Mọi plugin chạy trong hộp cát và chỉ làm được những gì bạn đã cho phép lúc cài.

Mọi thao tác bắt đầu từ **Tủ sách → ⋮ → Plugin**.

## Cài từ kho chính thức

1. Ở màn Plugin, mở **Kho plugin** rồi mở kho KMedia (app đã cấu hình sẵn).
2. Chọn plugin, đọc mô tả.
3. Xem **quyền** plugin xin và **thư viện** sẽ cài kèm, rồi xác nhận.
4. Plugin cần máy chủ, thư mục hay tài khoản thì mở trang cài đặt của nó và điền thông tin.

Cài plugin không tự mang sách hay tài khoản dịch vụ tới: plugin nguồn thư viện dùng máy chủ của chính bạn.

## Mở và dùng

| Loại | Ở đâu trong app |
|---|---|
| Nguồn thư viện (`library-source`) | Màn của plugin (mở từ danh sách Plugin): cấu hình máy chủ, duyệt, tìm, tải sách vào Tủ sách |
| Mở rộng trình đọc (`reader-extension`) | Trong sách: nút trên thanh công cụ, mục trong menu chọn chữ, tô màu / đổi chữ tự động (bật tắt ở **Chữ & trang → Móc của plugin**), mục **Xuất: …** và **Nhập bằng …** |
| Bộ dịch online | **Dịch / song ngữ → Từ điển và cách dịch** của từng truyện (xem bên dưới) |
| Nguồn truyện (`content-source`) | **Plugin → Truyện online** |
| Thư viện (`library`) | Không có màn riêng; plugin khác dùng nó. `kmedia.ui.library` chỉ là khuôn giao diện, không phải nguồn sách |

## Cài từ file hoặc link

| Bạn có | Làm |
|---|---|
| File `.kmplug` trên điện thoại | **Cài từ file** |
| Link HTTPS tải thẳng file `.kmplug` | **Cài từ link** |
| Link kết thúc bằng `index.json` | Thêm kho ở màn **Kho plugin** |
| `plugin.zip` hoặc link kho của vBook | **Cài từ file / Cài từ link** (xem phần vBook) |
| Trang mã nguồn GitHub, trang release, ZIP mã nguồn | Không cài được; hỏi tác giả link file `.kmplug` |
| `kmplug.exe` hay ZIP CLI | Công cụ cho máy tính Windows, không mở bằng KMedia |

App vẫn kiểm gói, chữ ký và quyền như khi cài từ kho. Gói phải được ký (trừ khi bạn bật Chế độ nhà phát triển để tự thử plugin). Plugin cần thư viện thì thư viện phải đi kèm gói hoặc có trong kho đang bật.

## Nhập extension vBook

KMedia nhập được extension của vBook (nguồn truyện chữ, truyện tranh, extension dịch) mà không cần sửa gì: **Cài từ file** với `plugin.zip`, hoặc **Cài từ link** với link `plugin.zip`, link kho JSON vBook hay link GitHub của kho `Darkrai9x/vbook-extensions`. Với kho, app cho chọn extension muốn cài.

Màn xác nhận liệt kê các hàm đã chuyển và những phần **chưa hỗ trợ**. Nguồn còn dùng `http://` hiện cảnh báo kết nối không mã hoá. Cần KMedia 1.0.3 trở lên. Chi tiết, giới hạn và cách xử lý lỗi: [Nhập extension vBook](../sdk/docs/vbook.md).

Bạn tự chịu trách nhiệm về quyền dùng nội dung của trang mà nguồn truyện đọc.

## Dịch truyện online

Ngoài bộ dịch VietPhrase chạy trên máy, KMedia (1.0.3 trở lên) dịch được qua plugin dịch, ví dụ extension dịch của vBook hoặc plugin dùng máy chủ LibreTranslate của bạn.

1. Cài plugin dịch. Nếu dịch vụ cần khoá, nhập ở trường **API key** trong cài đặt plugin.
2. Mở truyện, chọn **Dịch / song ngữ → Từ điển và cách dịch**.
3. Ở thẻ **Cách dịch chương**, chọn bộ dịch online. App cho biết chữ sẽ được gửi tới những tên miền nào và hỏi lại trước khi bật.
4. Chọn **Dịch** hoặc **Song ngữ** khi đọc theo chương. **Đọc to** ở chế độ Dịch cũng đọc bản dịch online.

Cần biết:

- Lựa chọn áp dụng **cho từng truyện**. Truyện khác vẫn dịch trên máy cho tới khi bạn bật riêng.
- Chữ của chương bạn mở bản dịch được gửi tới dịch vụ đó; dịch vụ có thể lưu chữ hoặc giới hạn số lần dịch theo điều khoản của họ. Bản dịch được lưu trên máy, nên mở lại chương không gửi lại.
- Chạm cụm từ để tra nghĩa và bản dịch hiện ngay trong trang sách vẫn dùng VietPhrase, vì cần từ điển trên máy.
- Muốn thôi gửi chữ, chọn lại **VietPhrase trên máy** ở cùng thẻ.

## Thêm kho cộng đồng

Ở màn Kho plugin, thêm URL HTTPS trỏ tới **`index.json`** của kho đó (không phải trang chủ GitHub). Đọc cảnh báo và chỉ thêm kho bạn tin. Plugin trong kho cộng đồng do người khác duyệt; thêm kho vào app không biến chúng thành plugin chính thức. Nguồn truyện (`content-source`) chỉ có ở kho cộng đồng hoặc do bạn tự nhập.

## Quyền và dữ liệu

- Trước khi cài, xem plugin kết nối tới máy chủ nào, có đọc chữ của sách hay thêm sách vào Tủ sách không. Quyền không liên quan tới tính năng là dấu hiệu nên hỏi tác giả.
- Chữ ký cho biết gói đúng của tác giả và không bị sửa; nó không bảo đảm tác giả đáng tin. Bạn vẫn tự đánh giá.
- Mật khẩu và khoá API nhập ở trường bí mật được mã hoá bằng Android Keystore và không đi theo bản sao lưu.
- Có thể thu hồi từng quyền ở trang của plugin.

## Cập nhật, tắt và gỡ

- **Cập nhật:** ở màn Kho plugin bấm **Kiểm tra cập nhật**. Bản mới xin thêm quyền thì app hỏi lại. Cập nhật phải cùng `id` và cùng khoá ký với bản đã cài; app nhận plugin theo `id` và khoá, không theo tên hiển thị.
- **Tắt / gỡ:** dùng công tắc hoặc thao tác gỡ ở màn Plugin. Gỡ có thể xoá dữ liệu riêng của plugin; đọc cảnh báo trước. Thư viện cài kèm được dọn khi không còn plugin nào dùng.
- **Bị thu hồi:** nếu kho thu hồi phiên bản bạn đang dùng, app tắt bản đó và hiện lý do. Cập nhật sang bản khác hoặc gỡ.

## Cấu hình nguồn thư viện

Nguồn như Calibre cần máy chủ đang chạy mà điện thoại kết nối được. Trong cài đặt plugin, nhập địa chỉ đầy đủ theo hướng dẫn của tác giả (gồm `http://` hoặc `https://` và cổng nếu có), lưu rồi mở lại nguồn. Tài khoản là tài khoản của dịch vụ đó, không phải GitHub. Lỗi đăng nhập thì kiểm ở chính dịch vụ trước khi cài lại plugin.

## Lỗi thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| Kho không tải được | Kiểm mạng và URL `index.json`, thử lại sau |
| Không thấy plugin mới | Bấm Kiểm tra cập nhật. Sau khi PR được merge, kho còn phải phát hành lại danh sách đã ký |
| Gói chưa ký | Xin tác giả bản đã ký. Chế độ nhà phát triển chỉ để tự thử |
| Chữ ký hoặc SHA-256 không khớp | Dừng cài, báo tác giả / người giữ kho |
| Khoá ký của bản cập nhật khác bản cũ | Hỏi tác giả. Đừng gỡ bản cũ để "vượt lỗi" vì có thể mất dữ liệu |
| Thiếu hoặc xung đột thư viện | Cập nhật plugin liên quan, bật kho có thư viện, hoặc xin bản kèm phụ thuộc |
| Cài xong không có màn mở | Bình thường với thư viện và mở rộng trình đọc: tính năng nằm trong sách |
| Không kết nối được máy chủ | Kiểm quyền plugin, địa chỉ máy chủ, tài khoản |
| Dịch online báo lỗi dưới chương | Đọc câu báo lỗi (thường là thiếu API key hoặc dịch vụ giới hạn lượt), bấm **Dịch lại** sau |
| Plugin dịch đã chọn "không còn hoặc đang tắt" | Bật lại plugin, hoặc chọn lại cách dịch ở Từ điển |

## Báo lỗi

Mở issue ở kho này, ghi phiên bản KMedia, tên và phiên bản plugin, màn đang mở và các bước tái hiện. Có thể đính ảnh câu báo lỗi đã che địa chỉ và tài khoản riêng. Không gửi mật khẩu, khoá API, mã ghép cặp hay cả thư viện sách.

Bạn viết plugin? Bắt đầu ở [SDK](../sdk/docs/getting-started.md).
