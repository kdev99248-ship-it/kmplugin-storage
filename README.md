# Plugin KMedia — kho chính thức và tài liệu

Kho cung cấp danh sách plugin đã ký cùng hướng dẫn dành cho người cài và người viết plugin.

**Địa chỉ danh sách dùng trong app:**

```text
https://kdev99248-ship-it.github.io/kmplugin-storage/index.json
```

| Bạn muốn làm gì? | Đọc ở đâu |
|---|---|
| Cài, dùng, cập nhật hoặc gỡ plugin | [Hướng dẫn người dùng](docs/user-guide.md) |
| Tạo plugin đầu tiên | [Bắt đầu với SDK](../plugin-sdk/docs/getting-started.md) |
| Tra API, quyền, UI, đóng gói | [Bộ tài liệu viết plugin](../plugin-sdk/docs/README.md) |
| Dùng khuôn màn duyệt và chi tiết sách | [Thư viện UI 1.1](../plugin-sdk/libraries/kmedia.ui.library/README.md) |
| Gửi plugin vào kho | [Quy trình đóng góp](CONTRIBUTING.md) |
| Cập nhật danh sách và chữ ký kho | [Hướng dẫn người giữ kho](docs/maintaining.md) |

## Kho chứa gì?

Mỗi plugin có một file `plugins/<id>.json` trỏ tới gói `.kmplug` do tác giả lưu tại URL HTTPS cố định. App đọc `index.json` và kiểm `index.json.sig`; bản ghi chứa phiên bản, quyền, phụ thuộc, SHA-256 và khóa ký của từng plugin. Thư viện cung cấp mã dùng chung, thường không có màn riêng để mở.

Kho chính thức nhận `library-source` (nguồn thư viện), `reader-extension` (mở rộng trình đọc) và `library` (thư viện dùng chung). `content-source` (nguồn truyện online) dùng kho riêng do cộng đồng quản lý; xem [hướng dẫn lập kho](../plugin-sdk/docs/repository.md).

## Bắt đầu nhanh

Trong KMedia, mở **Tủ sách → ⋮ → Plugin → Kho plugin**, chọn plugin rồi xem quyền và phụ thuộc trước khi xác nhận cài. Nếu plugin yêu cầu máy chủ hoặc thông tin đăng nhập, mở cài đặt của plugin và điền thông tin của bạn. Không cần bật chế độ nhà phát triển để dùng gói đã ký.

Tác giả plugin bắt đầu từ [SDK](../plugin-sdk/README.md), chọn một [ví dụ](../plugin-sdk/examples/) rồi đóng gói và ký bằng `kmplug`. SDK gồm đặc tả, TypeScript, JSON Schema, ví dụ và bộ kiểm tra; việc chạy plugin cần KMedia trên Android.

**Lưu ý khi gửi PR:** merge file mô tả chưa tự làm plugin xuất hiện trong app. Người giữ kho phải dựng và ký lại danh sách rồi phát hành cả `index.json` và `index.json.sig`. Xem [quy trình hiện tại](docs/maintaining.md).
