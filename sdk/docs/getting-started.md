# Tạo plugin đầu tiên: từ CLI đến chạy trong KMedia

Hướng dẫn này dùng **Windows PowerShell**, CLI đi kèm kho và một điện thoại Android có KMedia hỗ trợ plugin. Bạn sẽ tạo plugin có màn đếm số lần bấm, cài vào app, sửa code, ký và chuẩn bị file để chia sẻ. Ví dụ không dùng mạng, không yêu cầu quyền đọc sách hay tài khoản.

## 1. Chuẩn bị và chọn thư mục làm việc

Cần tải cả repo để có CLI, SDK và ví dụ. Clone bằng Git hoặc trên GitHub chọn **Code → Download ZIP**, giải nén rồi xác định thư mục có `README.md`, `sdk/`, `tools/`. Không chạy lệnh trong file ZIP chưa giải nén.

```powershell
Set-Location "C:\duong-dan\kmplugin-storage"
$repo = (Get-Location).Path
$kmplug = (Resolve-Path .\tools\kmplug\kmplug.exe).Path
& $kmplug --version
```

Thay đường dẫn đầu bằng vị trí repo trên máy bạn. CLI phải in `kmplug 0.1.0`; xem [cách tải, kiểm hash và PATH](../../tools/kmplug/README.md) nếu chưa chạy được. Node.js, Python, Rust và Android Studio **không bắt buộc** cho ví dụ JavaScript này. `adb` chỉ cần cho lựa chọn thử qua USB ở bước 6.

Tạo thư mục dự án và thư mục giữ khóa **bên ngoài repo**:

```powershell
$work = Join-Path $env:USERPROFILE "KMediaPluginWork"
New-Item -ItemType Directory -Force $work | Out-Null
New-Item -ItemType Directory -Force (Join-Path $work "keys") | Out-Null
New-Item -ItemType Directory -Force (Join-Path $work "out") | Out-Null
Set-Location $work
```

Các lệnh tiếp theo giả định cùng cửa sổ PowerShell và vị trí `$work`. `$repo` và `$kmplug` là đường dẫn tuyệt đối nên vẫn dùng được sau khi đổi thư mục.

## 2. Xem khung được sinh bởi CLI

```powershell
& $kmplug init counter-skeleton --kind reader-extension --id io.github.example.counter --name "Đếm lần bấm"
Get-ChildItem .\counter-skeleton -Force
Get-Content .\counter-skeleton\manifest.json
```

`init` tạo manifest, mã JavaScript khung và các file hỗ trợ. Thân hàm mới chỉ là khung để bạn triển khai, chưa phải tính năng hoàn chỉnh. Không gọi lại `init` lên một dự án đã có dữ liệu.

`--kind` chọn một trong `reader-extension`, `library-source`, `content-source`, `library`; xem [Bốn loại plugin](kinds.md). `--id` là định danh ổn định, nên đổi `example` thành tên tài khoản của bạn trước khi phát hành. Tiền tố `kmedia.` dành cho plugin chính thức. Đổi `id` sau phát hành tạo thành plugin khác.

## 3. Chép ví dụ đã hoàn chỉnh

Để có màn hoạt động ngay, chép mẫu `hello-world` sang một thư mục mới:

```powershell
Copy-Item -Recurse (Join-Path $repo "sdk\examples\hello-world") .\counter
& $kmplug check .\counter
```

Mẫu gồm [manifest.json](../examples/hello-world/manifest.json) và [main.js](../examples/hello-world/main.js). Mở bằng trình soạn thảo hỗ trợ UTF-8. Thay `author.name` và `id` bằng thông tin của bạn trước khi chia sẻ.

Manifest khai báo màn `home` có `entry: true`, nên app có lối mở từ màn Plugin. Plugin không cần quyền vì chỉ dùng trạng thái giao diện:

```json
"contributes": {
  "screens": [{"id": "home", "title": "Đếm lần bấm", "entry": true}]
}
```

`render({screen, state})` trả cây JSON của màn. Nút `increment` gửi sự kiện `tap`; `onEvent` trả `{state: {count: ...}}`, app giữ trạng thái rồi gọi lại `render`. Không cần tự thao tác DOM hay giữ số đếm trong biến toàn cục. Mẫu có nút đặt lại, không lưu số đếm lâu dài vào `storage`; bắt đầu màn mới có thể về 0.

## 4. Kiểm và đóng gói thử chưa ký

```powershell
& $kmplug check .\counter
if ($LASTEXITCODE -ne 0) { throw "Plugin chưa hợp lệ" }
& $kmplug pack .\counter -o .\out\counter-dev.kmplug
if ($LASTEXITCODE -ne 0) { throw "Đóng gói thất bại" }
& $kmplug check .\out\counter-dev.kmplug
```

Mỗi lệnh thành công trả mã 0. `check` kiểm cấu trúc và khai báo, không xác nhận tính năng hoạt động trên điện thoại. `pack` lấy các file hợp lệ trong dự án và tạo gói `.kmplug`; không đặt file đầu ra hoặc khóa riêng trong thư mục `counter/`.

## 5. Cài từ file trên Android

1. Trong KMedia, mở **Tủ sách → ⋮ → Plugin**.
2. Bật **Chế độ nhà phát triển** để cài bản thử chưa ký.
3. Chép `out/counter-dev.kmplug` sang điện thoại bằng USB hoặc cách chia sẻ file của bạn.
4. Chọn **Cài từ file**, chọn gói, đọc thông tin và xác nhận. Mẫu không yêu cầu quyền.
5. Trong danh sách đã cài, tìm **Đếm lần bấm**, mở màn của plugin.
6. Bấm **Tăng một** ba lần: phải thấy số 3. Bấm **Đặt lại**: phải về 0.

Nếu không thấy nút mở, kiểm `contributes.screens`, `entry: true`, plugin đang bật và có lỗi nào trên trang plugin hay không. Nếu chữ tiếng Việt sai, lưu source bằng UTF-8 rồi pack lại. Xem [gỡ lỗi](debugging.md) cho các trường hợp khác.

## 6. Tùy chọn: sửa nhanh qua `serve` và USB

Cách cài file ở bước 5 hoạt động mà không cần `adb`. Nếu có Android Platform Tools và app debug cho phép HTTP localhost, có thể dùng cách sau để giảm thao tác chép file. Kết nối USB, bật USB debugging và chấp thuận máy tính trên điện thoại:

```powershell
adb devices
adb reverse tcp:8787 tcp:8787
& $kmplug serve .\counter --port 8787
```

`serve` giữ terminal chạy; nhấn **Ctrl+C** để dừng. Nếu nhiều thiết bị, dùng `adb -s <serial> reverse tcp:8787 tcp:8787`. Trên điện thoại, giữ chế độ nhà phát triển bật, chọn **Cài từ link**:

```text
http://localhost:8787/io.github.example.counter.kmplug
```

Nếu đã sửa `id`, sửa tên gói trong URL cho khớp. `localhost` trên điện thoại được `adb reverse` chuyển về máy tính. Không thay bằng đường dẫn file Windows hoặc URL trang GitHub.

`serve` dựng gói từ source khi có yêu cầu. Với app hỗ trợ tự cài lại trong chế độ nhà phát triển, app theo dõi `/status` khi đang mở và cài lại bản sửa cùng version nếu quyền không đổi. Có thể sửa chữ nút, lưu file rồi quan sát màn plugin. Nếu app không tự nhận, cài lại URL hoặc quay về cách pack/file. Bản release có thể chặn HTTP dù đã bật chế độ nhà phát triển; dùng cài file thay vì đổi thiết lập bảo vệ mạng.

Bản CLI đi kèm **chưa có `run --device`**. Không dùng lệnh ghép cặp LAN trong quy trình này. Không cần chạy `node main.js`; `kmedia` là module do app cung cấp.

## 7. Ký gói để người khác cài bình thường

Tạo khóa của bạn một lần, giữ ở thư mục `keys/` ngoài dự án:

```powershell
& $kmplug keygen .\keys\counter-author.key
& $kmplug pack .\counter --key .\keys\counter-author.key -o .\out\counter-1.0.0.kmplug
& $kmplug check .\out\counter-1.0.0.kmplug
```

`keygen` không ghi đè khóa có sẵn; nếu đã tạo thì dùng lại, không tạo khóa mới mỗi lần pack. Ghi lại dấu vân tay khóa in bởi công cụ và sao lưu khóa bí mật. Không gửi `.key` cho người dùng hoặc đính vào release.

Cài gói đã ký bằng **Cài từ file**; tắt chế độ nhà phát triển rồi kiểm lại nút bấm. Nếu đã cài bản thử cùng `id` nhưng app báo khóa khác, dừng và đọc [hướng dẫn gỡ lỗi](debugging.md) trước khi gỡ dữ liệu thử. Từ bản đã ký đầu tiên, mọi cập nhật cùng `id` phải dùng cùng khóa.

## 8. Sửa và phát hành bản cập nhật

1. Sửa code, thử lại hành vi cũ và mới.
2. Tăng `version` trong manifest từ `1.0.0` lên `1.0.1`.
3. Pack bằng **khóa cũ**, đổi tên output thành `counter-1.0.1.kmplug`, kiểm gói.
4. Đăng file `.kmplug` ở GitHub Releases hoặc URL HTTPS tải trực tiếp, cố định cho phiên bản đó.
5. Gửi descriptor tới kho; xem [CONTRIBUTING](../../CONTRIBUTING.md) và [Ký/phát hành](signing.md).

Không thay nội dung file ở URL của `1.0.0` sau khi đã công bố. Kho dùng SHA-256 để phát hiện việc thay file. Chỉ gói đã ký và hợp lệ mới được đưa lên kho chính thức.

## Sau ví dụ này

| Mục tiêu | Trang tiếp theo |
|---|---|
| Tra đầy đủ lệnh thực sự có trong CLI đi kèm | [CLI](cli.md) |
| Viết màn, xử lý sự kiện và trạng thái | [Giao diện](ui.md) |
| Kết nối máy chủ, lưu dữ liệu, đọc/nhập sách | [API](api.md), [Quyền](permissions.md) |
| Dùng khuôn tìm/duyệt/chi tiết sách | [UI library](../libraries/kmedia.ui.library/README.md) |
| Đóng kèm thư viện đã ký | [Phụ thuộc](dependencies.md) |
| Viết TypeScript | [Phần TypeScript trong CLI](cli.md#typescript) |
| Tìm lỗi trước khi chia sẻ | [Gỡ lỗi](debugging.md) |
