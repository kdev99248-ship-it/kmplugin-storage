# Plugin KMedia — kho chính thức và tài liệu

Kho cung cấp danh sách plugin đã ký cùng hướng dẫn dành cho người cài và người viết plugin.

**Địa chỉ danh sách dùng trong app:**

```text
https://kdev99248-ship-it.github.io/kmplugin-storage/index.json
```

| Bạn muốn làm gì? | Đọc ở đâu |
|---|---|
| Cài, dùng, cập nhật hoặc gỡ plugin | [Hướng dẫn người dùng](docs/user-guide.md) |
| Tải và cài CLI Windows x64 | [kmplug 0.1.0: EXE, ZIP, SHA-256](tools/kmplug/README.md) |
| Tạo plugin đầu tiên | [Bắt đầu với SDK](sdk/docs/getting-started.md) |
| Tra lệnh, TypeScript và sửa lỗi | [Tham chiếu CLI](sdk/docs/cli.md), [Gỡ lỗi](sdk/docs/debugging.md) |
| Tra API, quyền, UI, đóng gói | [Bộ tài liệu viết plugin](sdk/docs/README.md) |
| Dùng khuôn màn duyệt và chi tiết sách | [Thư viện UI 1.1](sdk/libraries/kmedia.ui.library/README.md) |
| Gửi plugin vào kho | [Quy trình đóng góp](CONTRIBUTING.md) |
| Cập nhật danh sách và chữ ký kho | [Hướng dẫn người giữ kho](docs/maintaining.md) |

## Kho chứa gì?

Mỗi plugin có một file `plugins/<id>.json` trỏ tới gói `.kmplug` do tác giả lưu tại URL HTTPS cố định. App đọc `index.json` và kiểm `index.json.sig`; bản ghi chứa phiên bản, quyền, phụ thuộc, SHA-256 và khóa ký của từng plugin. Thư viện cung cấp mã dùng chung, thường không có màn riêng để mở.

Kho chính thức nhận `library-source` (nguồn thư viện), `reader-extension` (mở rộng trình đọc) và `library` (thư viện dùng chung). `content-source` (nguồn truyện online) dùng kho riêng do cộng đồng quản lý; xem [hướng dẫn lập kho](sdk/docs/repository.md).

## Bắt đầu nhanh

Trong KMedia, mở **Tủ sách → ⋮ → Plugin → Kho plugin**, chọn plugin rồi xem quyền và phụ thuộc trước khi xác nhận cài. Nếu plugin yêu cầu máy chủ hoặc thông tin đăng nhập, mở cài đặt của plugin và điền thông tin của bạn. Không cần bật chế độ nhà phát triển để dùng gói đã ký.

Tác giả plugin bắt đầu từ [SDK](sdk/README.md), chọn một [ví dụ](sdk/examples/) rồi đóng gói và ký bằng `kmplug`. SDK gồm đặc tả, TypeScript, JSON Schema, ví dụ và bộ kiểm tra; việc chạy plugin cần KMedia trên Android.

## Dành cho người viết plugin: bắt đầu từ đâu?

1. [Tải CLI](tools/kmplug/README.md) hoặc dùng ngay `tools/kmplug/kmplug.exe` trong bản clone. Không cần mã nguồn repo app riêng tư.
2. Làm theo [bài thực hành đầu tiên](sdk/docs/getting-started.md): tạo dự án → kiểm/pack → cài trên Android → thử hai nút → ký gói.
3. Chọn [loại plugin](sdk/docs/kinds.md), khai báo [quyền](sdk/docs/permissions.md), đọc [API](sdk/docs/api.md) và [UI](sdk/docs/ui.md) phù hợp với tính năng.
4. Dùng [phụ thuộc đã ký](sdk/docs/dependencies.md) khi cần thư viện, thử cả lỗi mạng/cấu hình/quyền, rồi [phát hành và gửi PR](CONTRIBUTING.md).

Binary đi kèm là **Windows x64, CLI 0.1.0**. Có `init`, `check`, `pack`, `sign`, `keygen`, `serve`, `index`; chưa có `run --device`. SDK không thay thế app Android: plugin chỉ chạy với module `kmedia` trong host KMedia. Xem bảng tương thích tại trang CLI trước khi dùng lệnh từ tài liệu/source phiên bản khác.

## Khi nào plugin mới xuất hiện trong app?

Repo đã có [workflow tự kiểm/ký/phát hành](docs/automation.md). PR được kiểm không có khóa bí mật; sau merge, workflow main cần cấu hình đúng để ký và deploy cặp index. Merge descriptor chưa đủ nếu Actions/Pages thất bại. Người giữ kho kiểm cả deployment và danh sách trong app theo [quy trình nghiệm thu](docs/maintaining.md).
