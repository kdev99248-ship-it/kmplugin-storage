# Hello world: Đếm lần bấm

Mẫu `reader-extension` có màn mở riêng, hai nút và state, không gọi mạng hoặc đọc sách. Không cần tài khoản hay máy chủ. Mã dùng API UI cơ bản thay vì thư viện phụ thuộc để có ví dụ tối thiểu.

Chép thư mục này ra vùng dự án riêng trước khi sửa; làm theo [hướng dẫn từng bước](../../docs/getting-started.md). Trong manifest, thay `io.github.example.counter` và `author.name` bằng thông tin của bạn trước khi phát hành. Giữ source UTF-8.

Từ gốc repo, với biến `$kmplug` đã được đặt theo [hướng dẫn CLI](../../../tools/kmplug/README.md):

```powershell
& $kmplug check .\sdk\examples\hello-world
& $kmplug pack .\sdk\examples\hello-world -o "$env:TEMP\counter-dev.kmplug"
```

Gói chưa ký chỉ để thử trong chế độ nhà phát triển. Cài file vào KMedia, mở plugin **Đếm lần bấm**, bấm tăng ba lần (thấy 3), đặt lại (thấy 0). State thuộc màn, không được lưu lâu dài; mở một phiên màn mới có thể bắt đầu lại từ 0.

Giấy phép: [MIT của SDK](../../LICENSE).
