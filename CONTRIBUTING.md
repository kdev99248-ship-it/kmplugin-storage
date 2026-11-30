# Gửi plugin vào kho chính thức

Kho nhận nguồn thư viện, mở rộng trình đọc và thư viện dùng chung. Nguồn truyện online dùng kho riêng. Xem [quy trình ký](../plugin-sdk/docs/signing.md).

1. Thử plugin trên KMedia, kiểm tra cả cấu hình trống, lỗi mạng và quyền bị từ chối.
2. Tăng `version`, đóng gói và ký bằng khóa tác giả; giữ nguyên khóa cho các lần cập nhật cùng `id`.
3. Kiểm bằng `kmplug check <file.kmplug>` rồi tải gói lên URL HTTPS cố định theo phiên bản. Không thay nội dung sau URL đã đăng.
4. Fork [kho chính thức](https://github.com/kdev99248-ship-it/kmplugin-storage), thêm hoặc sửa **một** file `plugins/<id>.json`, rồi mở Pull Request.

Ví dụ `plugins/io.github.alice.tratu.json`:

```json
{
  "id": "io.github.alice.tratu",
  "homepage": "https://github.com/alice/tratu",
  "versions": [
    {"url": "https://github.com/alice/tratu/releases/download/v1.1.0/tratu-1.1.0.kmplug", "released": "2026-11-30"},
    {"url": "https://github.com/alice/tratu/releases/download/v1.0.0/tratu-1.0.0.kmplug", "released": "2026-11-25"}
  ]
}
```

Thay tên, URL và ngày bằng dữ liệu của bạn; bản mới nhất đứng trước, giữ các bản cũ. Tên file phải trùng `id`. Có thể thêm `icon` (HTTPS), `languages`, `nsfw`. Không tự điền hash, size, khóa hay quyền vào descriptor: công cụ dựng danh sách lấy chúng từ gói đã ký.

Nếu có `kmplug`, thử trước bằng `kmplug index <thư mục clone kho> --official`. Lệnh tải các gói và ghi `site/index.json`, chưa ký nếu không có `--key`. Không gửi khóa bí mật, thư mục `site/` hoặc danh sách/chữ ký tự ký của bạn trong PR plugin.

Người giữ kho kiểm gói, loại plugin, khóa ký nhất quán qua các phiên bản và tính bất biến của URL. Kho hiện chưa có workflow tự dựng/ký danh sách trên GitHub; sau khi PR được duyệt và merge, người giữ kho thực hiện [bước phát hành danh sách](docs/maintaining.md). Plugin xuất hiện trong app khi danh sách mới đã được phát hành.

Để báo lỗi tài liệu hoặc plugin, mở issue tại kho này, nêu trang/plugin liên quan và cách tái hiện. Để thu hồi, người giữ kho thêm `"revoked": {"reason": "Lý do cụ thể"}` vào descriptor plugin hoặc một phần tử `versions`, rồi dựng và ký lại danh sách.
