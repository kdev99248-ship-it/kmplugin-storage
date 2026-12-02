# Gửi plugin vào kho chính thức

Kho nhận nguồn thư viện, mở rộng trình đọc (kể cả bộ dịch online) và thư viện dùng chung. Nguồn truyện online, kể cả bản nhập từ vBook, dùng kho riêng. Xem [quy trình ký](sdk/docs/signing.md).

Bộ dịch online (`contributes.translators`) chỉ được nhận khi dùng API công khai đúng điều khoản (khoá của người dùng, máy chủ người dùng tự chạy, hoặc gói miễn phí có công bố) và homepage nói rõ chữ được gửi tới đâu. Plugin gọi endpoint không chính thức thuộc kho cộng đồng. Chi tiết: [Plugin dịch online](sdk/docs/translators.md#quy-tắc-cho-kho-chính-thức).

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

Người giữ kho kiểm gói, loại plugin, khóa ký nhất quán qua các phiên bản và tính bất biến của URL. Repo đã có [workflow tự động](docs/automation.md): PR được kiểm không có khóa ký; sau merge, job main dựng/ký và deploy nếu secret, quyền nhánh và Pages đã cấu hình đúng. Người giữ kho vẫn phải kiểm [kết quả phát hành](docs/maintaining.md). Plugin xuất hiện trong app khi danh sách mới đã được phát hành thành công.

## Checklist trước khi gửi PR

- `kmplug check` trên **gói cuối cùng** đạt, gói đã ký và giữ đúng khóa bản cũ nếu là cập nhật.
- Có hướng dẫn cấu hình và cách dùng ở homepage của plugin; nếu cần dịch vụ/tài khoản riêng, nêu rõ yêu cầu.
- Đã thử cài, mở tính năng, cập nhật từ bản cũ, cấu hình trống và các trường hợp mất mạng/từ chối quyền liên quan.
- File `.kmplug` tải trực tiếp qua HTTPS, tên output và version trong manifest đúng; không dùng link trang release thay link tài sản.
- Mỗi phụ thuộc có gói đã ký trong kho hoặc đi kèm `deps/`; không ký lại thư viện chính thức bằng khóa của mình.
- Diff không có khóa, mật khẩu, log riêng tư, output thử hoặc cặp index kho tự dựng.

Người chưa có công cụ: repo đã kèm [CLI Windows x64](tools/kmplug/README.md). Làm [bài thực hành đầu tiên](sdk/docs/getting-started.md) trước khi viết plugin có mạng hoặc quyền đọc sách.

Để báo lỗi tài liệu hoặc plugin, mở issue tại kho này, nêu trang/plugin liên quan và cách tái hiện. Để thu hồi, người giữ kho thêm `"revoked": {"reason": "Lý do cụ thể"}` vào descriptor plugin hoặc một phần tử `versions`, rồi dựng và ký lại danh sách.
