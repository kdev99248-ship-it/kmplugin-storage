# Dành cho người giữ kho

## Quy trình đang dùng

Kho GitHub chính thức phục vụ các file tĩnh ở nhánh `main` qua GitHub Pages. Tại lần kiểm tra ngày 2026-11-30, chưa có workflow kiểm gói/dựng/ký index trong kho công khai. Merge `plugins/*.json` chưa phải là phát hành danh sách mới.

Cần `kmplug`, clone kho mới nhất và **khóa ký kho hiện có** được giữ ngoài Git. Khóa kho khác khóa ký plugin. Không tạo khóa kho mới cho mỗi lần phát hành: app ghim dấu vân tay `7d18370ac13dfd36`.

1. Cập nhật clone từ `main`, xem diff descriptor và kiểm URL các gói.
2. Giữ `site/index.json` của lần phát hành trước để công cụ kiểm URL/hash đã ghim. Với kho đang lưu index ở gốc, chép file gốc vào `site/` trước khi dựng.
3. Dựng danh sách và ký bằng khóa kho hiện có:

```powershell
New-Item -ItemType Directory -Force site | Out-Null
Copy-Item index.json site/index.json
kmplug index . --official --key "C:\duong-dan-bi-mat\kmedia-repo.key"
```

4. Kiểm kết quả: tên kho, plugin/phiên bản mong đợi, URL tải bất biến, dấu vân tay plugin, quyền, hash và size. Dừng nếu lệnh thất bại hoặc danh sách đột ngột rỗng. Kiểm chữ ký bằng công cụ xác minh Ed25519 với khóa công khai của kho trước khi đăng.
5. Chép **cùng một lần dựng** `site/index.json` và `site/index.json.sig` ra gốc repo; commit và push cả hai cùng nhau. Không sửa JSON bằng tay sau khi ký.
6. Theo dõi Pages deployment rồi tải lại hai file công khai. Đối chiếu byte/hash với bản đã dựng và kiểm chữ ký; cuối cùng mở Kho plugin trong KMedia để kiểm danh sách và cài/cập nhật thử.

URL phục vụ:

```text
https://kdev99248-ship-it.github.io/kmplugin-storage/index.json
https://kdev99248-ship-it.github.io/kmplugin-storage/index.json.sig
```

Chỉ sửa Markdown/SDK docs thì không cần dựng hoặc ký lại index. Dùng đường dẫn tương đối tới các file để đọc tài liệu ngay trên GitHub. Không cần cấu hình lại Pages để cập nhật hướng dẫn.

## Nếu tự động hóa sau này

Workflow phải kiểm PR không có khóa bí mật; chỉ ký khi chạy mã tin cậy sau merge. Nó cần bản `kmplug` đáng tin cậy và khóa ký kho hiện có trong secret. Giữ index đã phát hành làm đầu vào để kiểm hash của URL cũ. Khi cấu hình và thử thành công, cập nhật tài liệu theo workflow thực tế; bản mẫu ở repo app chưa có nghĩa CI kho công khai đã hoạt động.
