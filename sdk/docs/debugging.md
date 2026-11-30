# Gỡ lỗi plugin theo từng bước

## 1. Xác định lỗi ở công cụ hay trong app

Ghi lại phiên bản CLI (`kmplug --version`), phiên bản KMedia, `id`/version plugin và thao tác gây lỗi. Tách ba mốc: **kiểm source → kiểm gói → cài/chạy trên Android**. Mỗi mốc phát hiện loại lỗi khác nhau; `check` thành công không thay thế việc mở tính năng thật.

```powershell
& $kmplug check .\my-plugin
& $kmplug pack .\my-plugin -o .\out\debug.kmplug
& $kmplug check .\out\debug.kmplug
```

Đọc lỗi đầu tiên trước, sửa rồi kiểm lại. Không gửi `.key`, mật khẩu, token, URL có thông tin đăng nhập hoặc nội dung sách riêng tư vào issue.

## 2. CLI không khởi động hoặc lệnh không tồn tại

| Lỗi | Kiểm và xử lý |
|---|---|
| `kmplug is not recognized` | Chưa có PATH. Dùng `& "C:\duong-dan\kmplug.exe" --version` hoặc khai báo biến theo [cài CLI](../../tools/kmplug/README.md). |
| PowerShell báo đường dẫn không tồn tại | Chạy `Get-Location`, `Test-Path`, kiểm đã giải nén ZIP và đúng thư mục có EXE. |
| Chạy nhầm bản CLI | `Get-Command kmplug -All`, sau đó gọi bằng đường dẫn tuyệt đối. |
| `run` hoặc `--lib-key` in usage | Binary 0.1.0 đi kèm chưa có tính năng đó; dùng `pack`/`serve` và gói thư viện đã ký. |
| EXE bị Windows chặn | Đối chiếu nguồn và SHA-256; nếu không khớp thì dừng. Không tắt bảo vệ toàn hệ thống để thử. |
| Chạy trên Linux/macOS không được | EXE đi kèm là Windows x64; cần binary đúng nền tảng. |

## 3. Manifest hoặc JavaScript không hợp lệ

- JSON không cho phép comment và dấu phẩy cuối. Kiểm tên trường, loại dữ liệu và đường dẫn `main` bằng [schema manifest](../schemas/manifest.schema.json).
- `id` phải hợp lệ và không đổi qua cập nhật. `version` dùng dạng SemVer như `1.0.1`, không viết `v1.0.1` trong manifest.
- Mỗi điểm mở rộng cần export tương ứng: `screens` cần `render`/`onEvent`, `selectionActions` cần `onSelection`, v.v. Đọc [các loại plugin](kinds.md).
- Dùng ES module (`import`/`export`), không dùng `require`, DOM, `window` hoặc `fetch` của Node/trình duyệt. API mạng là `http.fetch` từ `kmedia`.
- Với TypeScript, build để tạo `main.js` trước khi pack; kiểm thời gian sửa JS nếu thay TS mà app vẫn chạy code cũ.

## 4. Không cài được gói

| Thông báo/tình huống | Hành động |
|---|---|
| Chưa ký | Để thử local, bật chế độ nhà phát triển; để chia sẻ, ký bằng khóa tác giả. |
| Khóa ký khác bản đã cài | Dùng đúng khóa cũ. Nếu chỉ là dữ liệu thử bỏ được, đọc cảnh báo gỡ trước khi cài lại; không hướng dẫn người dùng xóa dữ liệu thật để vượt kiểm tra. |
| SHA-256/size khác kho | Kiểm file ở URL có bị thay hay tải thiếu; phát hành phiên bản/URL mới nếu cần sửa, không sửa hash để lách kiểm tra. |
| Thiếu phụ thuộc | Dùng gói đã ký từ kho đang bật hoặc pack `--with-deps` với `--lib` trỏ đúng gói. |
| Xung đột phiên bản thư viện | Xem khoảng semver của các plugin cùng dùng thư viện; cập nhật plugin liên quan, không chỉ đổi ràng buộc cho qua. |
| Không có phiên bản tương thích | Kiểm API/node UI app đích hỗ trợ và yêu cầu của plugin. Cập nhật app nếu cần. |

## 5. Plugin cài xong nhưng không mở hoặc màn lỗi

Trong app, bật plugin và mở trang của nó. Khi có chế độ nhà phát triển, xem nhật ký ở trang plugin. Thêm `console.log` tại đầu export, log tên màn/sự kiện và dữ liệu đã loại bỏ thông tin riêng; không log khóa, cookie hoặc mật khẩu.

Kiểm `entry: true` nếu cần màn mở riêng; thư viện không có màn mở. Mở rộng trình đọc có thể chỉ xuất hiện khi chọn chữ trong sách hoặc ở toolbar. Trong `render`, trả đối tượng node hoặc cây hợp schema, không trả HTML, Promise chưa await hay instance có hàm. Cây quá lớn/sâu cũng bị từ chối; dùng phân trang và giới hạn số mục.

`onEvent` nhận `id`/`event` đúng với node đã khai báo. Trả `{state: ...}` để app render lại; sửa biến toàn cục không bảo đảm cập nhật màn. Phân biệt state tạm của màn và dữ liệu cần lưu dài hạn bằng `storage`.

## 6. Mạng, máy chủ và `serve`

Máy chủ nguồn sách: kiểm URL, quyền network trong manifest, cài đặt host được người dùng chọn và thông tin đăng nhập. `401/403` thường cần kiểm tài khoản/quyền; timeout cần kiểm mạng và dịch vụ. Đừng dùng dịch vụ thật để thử khi chưa biết plugin sẽ gửi gì.

Với `serve`: terminal phải còn chạy, cùng cổng với `adb reverse`, đúng ID trong URL, app hỗ trợ HTTP localhost và đang bật chế độ nhà phát triển. Nếu cổng bận, đổi cả `--port`, `adb reverse` và URL. Nếu source thay mà app chưa đổi: kiểm đã lưu file/build TS, thử cài lại link, xem log terminal và trang plugin. Khi không chắc app release cho HTTP, quay về pack rồi cài file.

## 7. Kiểm SDK ngoại tuyến và gửi báo lỗi

Từ **gốc repo**, nếu có Python và thư viện `jsonschema`:

```powershell
python -m pip install jsonschema
python .\sdk\conformance\check.py
python .\sdk\conformance\resolve.py
```

Các kiểm tra này dùng schema/ví dụ/vector trong SDK, không tải sách và không xác nhận máy chủ của bạn. Kiểm JavaScript thư viện UI nếu có Node hỗ trợ tùy chọn sau:

```powershell
node --experimental-vm-modules --test --test-isolation=none .\sdk\libraries\kmedia.ui.library\test\ui.test.mjs
```

Khi báo lỗi, nêu môi trường, phiên bản, bước tái hiện ngắn nhất, mong đợi/thực tế, đoạn log đã che thông tin riêng và ví dụ tối thiểu nếu có. Thử lại [hello-world](../examples/hello-world/README.md) để phân biệt môi trường chưa cài đúng với lỗi logic của plugin bạn.
