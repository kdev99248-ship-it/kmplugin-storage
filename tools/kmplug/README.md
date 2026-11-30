# Cài CLI `kmplug`

`kmplug` là công cụ dòng lệnh để tạo dự án plugin, kiểm tra, đóng gói, ký, phục vụ gói để cài thử và dựng danh sách kho. CLI chạy trên máy tính; app KMedia chạy plugin trên Android. Bạn không cần mã nguồn riêng tư của app để dùng bản CLI đi kèm kho này.

## Tải xuống

| Tệp | Nội dung |
|---|---|
| [kmplug-0.1.0-windows-x64.zip](kmplug-0.1.0-windows-x64.zip) | Gói Windows x64: `bin/kmplug.exe`, giấy phép, hướng dẫn và thông tin phiên bản |
| [kmplug.exe](kmplug.exe) | Chỉ file thực thi; trên GitHub chọn **Download raw file** để tải |
| [SHA256SUMS](SHA256SUMS) | SHA-256 của ZIP và EXE để kiểm sau tải |

Nền tảng của bản đi kèm: **Windows x64**, CLI báo phiên bản **0.1.0**. Kho chưa cung cấp binary Linux/macOS; không đổi đuôi `.exe` để chạy trên các hệ điều hành đó. Nếu cần bản khác, mở issue cho người giữ kho. SDK/type mới có thể mô tả tính năng mà CLI cũ chưa hỗ trợ; xem bảng tương thích dưới đây.

## Cách 1: dùng sau khi clone hoặc tải cả repo

Mở PowerShell trong thư mục repo:

```powershell
Set-Location "C:\duong-dan\kmplugin-storage"
$kmplug = (Resolve-Path .\tools\kmplug\kmplug.exe).Path
& $kmplug --version
& $kmplug --help
```

Kết quả phiên bản: `kmplug 0.1.0`. PowerShell dùng `&` để chạy đường dẫn nằm trong biến hoặc có dấu cách. Biến `$kmplug` dùng được trong cửa sổ PowerShell hiện tại; mở cửa sổ mới thì khai báo lại. Lệnh CLI dùng cú pháp sai hoặc `--help` của bản này in usage và có thể trả mã khác 0; điều đó không có nghĩa EXE hỏng.

## Cách 2: chỉ tải ZIP CLI

1. Tải ZIP ở trên; nếu GitHub mở trang file, bấm **Download raw file**.
2. Giải nén vào thư mục dễ nhớ, ví dụ `C:\Tools\kmplug-0.1.0`.
3. Tìm `bin\kmplug.exe` trong thư mục đã giải nén và chạy:

```powershell
$kmplug = "C:\Tools\kmplug-0.1.0\bin\kmplug.exe"
& $kmplug --version
```

ZIP CLI không kèm toàn bộ SDK. Để có ví dụ, schema và tài liệu offline, tải/clone cả kho `kmplugin-storage`.

## Thêm vào PATH (không bắt buộc)

Chỉ áp dụng cho cửa sổ PowerShell hiện tại:

```powershell
$env:Path = "C:\Tools\kmplug-0.1.0\bin;" + $env:Path
kmplug --version
```

Muốn dùng lâu dài, mở **Edit environment variables for your account → Path → Edit → New**, thêm thư mục `bin`, rồi mở PowerShell mới. Thêm **thư mục**, không thêm đường dẫn file EXE. Không cần quyền quản trị khi sửa Path của tài khoản mình. Nếu có nhiều bản CLI, `Get-Command kmplug -All` cho biết bản nào đang được gọi.

## Kiểm SHA-256

Từ thư mục repo:

```powershell
Get-FileHash .\tools\kmplug\kmplug.exe -Algorithm SHA256
Get-FileHash .\tools\kmplug\kmplug-0.1.0-windows-x64.zip -Algorithm SHA256
Get-Content .\tools\kmplug\SHA256SUMS
```

Hash EXE phải là:

```text
b453480c77b9e0d3652f32b28cbc0292a8975978ae3a16e7abd15b04a52e3a14
```

So sánh không phân biệt chữ hoa/thường. Nếu không khớp, dừng và tải lại từ đúng kho, rồi báo người giữ kho. Hash kiểm việc tải có đúng file đã công bố; không phải chữ ký Windows của nhà phát hành. Nếu Windows chặn file, kiểm nguồn và hash trước khi quyết định cho phép; không cần tắt bảo vệ toàn hệ thống.

## Bản CLI này hỗ trợ gì?

| Lệnh/tính năng | Bản 0.1.0 đi kèm |
|---|---|
| `init`, `init --ts` | Có; sinh khung JavaScript hoặc TypeScript |
| `check`, `pack`, `sign`, `keygen` | Có |
| `pack --lib`, `--with-deps`, `--inline` | Có |
| `serve`, `--key`, `--port` | Có |
| `index`, `--official`, `--local`, `--today` | Có |
| `run --device` / ghép cặp LAN | **Chưa có trong binary này**; không dùng làm bước bắt buộc trong hướng dẫn |
| `--lib-key` | Không có trong usage của binary đi kèm; dùng gói thư viện đã ký của tác giả |

Để chạy thử với binary này, dùng **pack → cài từ file** hoặc **serve → cài từ link**. Không chạy JavaScript plugin bằng `node main.js`: module `kmedia` chỉ có trong host KMedia.

Tiếp theo: [Tạo plugin hoàn chỉnh đầu tiên](../../sdk/docs/getting-started.md) hoặc [Tra từng lệnh CLI](../../sdk/docs/cli.md).

## Với người giữ kho

GitHub Actions cũng sử dụng chính `tools/kmplug/kmplug.exe`; `.github/scripts/build_index.py` ghim SHA-256 trước khi chạy. Không thay EXE chỉ để sửa tài liệu. Khi nâng CLI, kiểm binary, cập nhật EXE, ZIP, SHA256SUMS, bảng tương thích và hash ghim trong script cùng một thay đổi được xem xét. Giữ nguyên khóa ký kho/plugin, không bỏ qua kiểm chữ ký. Giấy phép SDK: [MIT](../../sdk/LICENSE).
