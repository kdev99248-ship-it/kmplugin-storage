# Plugin KMedia: kho chính thức và tài liệu

Kho này chứa danh sách plugin đã ký mà app KMedia dùng, cùng SDK và hướng dẫn cho người cài lẫn người viết plugin.

Địa chỉ danh sách (app đã cấu hình sẵn, không cần nhập):

```text
https://kdev99248-ship-it.github.io/kmplugin-storage/index.json
```

## Bạn cần gì?

| Bạn muốn | Đọc |
|---|---|
| Cài, dùng, cập nhật hoặc gỡ plugin | [Hướng dẫn người dùng](docs/user-guide.md) |
| Dùng extension vBook trong KMedia | [Nhập extension vBook](sdk/docs/vbook.md) |
| Dịch truyện online bằng plugin | [Hướng dẫn người dùng § dịch online](docs/user-guide.md#dịch-truyện-online) |
| Viết plugin đầu tiên | [Bắt đầu với SDK](sdk/docs/getting-started.md) |
| Tra API, quyền, giao diện, đóng gói | [Mục lục tài liệu SDK](sdk/docs/README.md) |
| Tải CLI `kmplug` (Windows x64) | [tools/kmplug](tools/kmplug/README.md) |
| Gửi plugin vào kho này | [Quy trình đóng góp](CONTRIBUTING.md) |
| Giữ kho: duyệt PR, ký, phát hành | [Hướng dẫn người giữ kho](docs/maintaining.md), [Tự động hoá](docs/automation.md) |

## Kho nhận gì

| Loại | Kho chính thức |
|---|---|
| `library-source`: nối máy chủ sách (Calibre, WebDAV…) | nhận |
| `reader-extension`: nút, tra từ, tô màu, đổi chữ, nhập/xuất, **bộ dịch online** | nhận; bộ dịch phải theo [quy tắc riêng](sdk/docs/translators.md#quy-tắc-cho-kho-chính-thức) |
| `library`: thư viện dùng chung cho plugin khác | nhận |
| `content-source`: nguồn truyện từ trang web, kể cả bản nhập từ vBook | **không nhận**; dùng kho cộng đồng ([cách lập kho](sdk/docs/repository.md)) |

Mỗi plugin là một file `plugins/<id>.json` trỏ tới gói `.kmplug` mà tác giả lưu ở một URL HTTPS cố định. Sau khi PR được merge, workflow của kho tải gói, kiểm chữ ký, ghi phiên bản, quyền, phụ thuộc, SHA-256 và khoá ký vào `index.json`, rồi ký danh sách (`index.json.sig`). App chỉ tin danh sách có chữ ký đúng.

## Bắt đầu nhanh

**Người dùng:** trong KMedia mở **Tủ sách → ⋮ → Plugin → Kho plugin**, chọn plugin, đọc quyền và phụ thuộc rồi xác nhận. Plugin cần máy chủ hoặc tài khoản thì điền ở trang cài đặt của plugin.

**Người viết plugin:**

1. Lấy CLI ở [`tools/kmplug`](tools/kmplug/README.md) (hoặc dùng luôn `tools/kmplug/kmplug.exe` trong bản clone).
2. Làm [bài thực hành đầu tiên](sdk/docs/getting-started.md): tạo dự án, kiểm, cài thử trên điện thoại, ký.
3. Chọn [loại plugin](sdk/docs/kinds.md), xin [quyền](sdk/docs/permissions.md) tối thiểu, dùng [API](sdk/docs/api.md) và [giao diện](sdk/docs/ui.md).
4. Thử cả trường hợp mất mạng, cấu hình trống, quyền bị từ chối, rồi [gửi PR](CONTRIBUTING.md).

CLI đi kèm là **0.1.0 cho Windows x64**. Bản này chưa có `run --device` và chưa biết hai khoá mới (`translators`, `network.http:`); xem [bảng tương thích](sdk/docs/cli.md#tương-thích-với-sdk-mới).

## Khi nào plugin mới xuất hiện trong app

PR được kiểm tự động (không dùng khoá bí mật). Sau khi merge, job trên `main` dựng và ký lại danh sách rồi phát hành qua GitHub Pages. Merge xong chưa đủ nếu job hoặc Pages lỗi; người giữ kho kiểm kết quả theo [quy trình nghiệm thu](docs/maintaining.md). Trong app, bấm **Kiểm tra cập nhật** ở màn Kho plugin để tải danh sách mới.
