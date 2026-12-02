# KMedia plugin SDK

Tài liệu, mã mẫu và bộ kiểm để viết plugin cho KMedia, app đọc sách Android (TXT, EPUB, truyện tranh). Plugin là gói `.kmplug` (JavaScript + JSON, tuỳ chọn WASM) chạy trong hộp cát của app.

Giấy phép: MIT ([`LICENSE`](LICENSE)).

**Bắt đầu từ [mục lục tài liệu](docs/README.md)**: trang đó chia lối đọc theo việc bạn muốn làm. Người mới làm [bài thực hành đầu tiên](docs/getting-started.md).

## Cần gì

- **App KMedia** trên Android: plugin chỉ chạy trong app (module `"kmedia"` do app cung cấp), không chạy bằng Node.js.
- **CLI `kmplug`** trên máy tính để tạo, kiểm, đóng gói và ký: bản Windows x64 ở [`../tools/kmplug/`](../tools/kmplug/README.md). Xem [bảng tương thích](docs/cli.md#tương-thích-với-sdk-mới) trước khi dùng các khoá mới.
- Tuỳ chọn: Node.js/npm nếu viết TypeScript; Python 3.10+ để chạy bộ kiểm SDK.

## Trong thư mục này

| Đường dẫn | Nội dung |
|---|---|
| [`docs/`](docs/README.md) | Hướng dẫn cho người viết plugin |
| [`spec.md`](spec.md) | **Đặc tả v1**, nguồn đúng duy nhất: gói, manifest, quyền, API, điểm mở rộng, phụ thuộc, giao diện, chữ ký, giới hạn |
| `schemas/` | JSON Schema: `manifest.schema.json`, `ui.schema.json` (cây giao diện), `source.schema.json` (nguồn không cần code), `index.schema.json` (danh sách kho) |
| `types/` | Kiểu TypeScript: `kmedia.d.ts` (module `"kmedia"` và các hàm plugin export), `kmedia.compat.vbook.d.ts` |
| `libraries/` | Thư viện chính thức: `kmedia.ui.library` (khuôn màn duyệt / chi tiết sách), `kmedia.compat.vbook` (chạy extension vBook) |
| `examples/` | Plugin mẫu cho từng loại và từng điểm mở rộng, kể cả `index/` (kho mẫu) |
| `conformance/` | `check.py` (kiểm SDK theo đúng luật của app), `resolve.py` + vector giải phụ thuộc, vector manifest dùng chung với CLI |

## Kiểm tra SDK

```powershell
pip install jsonschema
python conformance/check.py
python conformance/resolve.py
```

## Lệnh CLI thường dùng

| Lệnh | Việc |
|---|---|
| `kmplug init <thư mục> --kind <loại> --id <id> [--name <tên>] [--ts]` | tạo dự án |
| `kmplug check <thư mục hoặc gói>` | kiểm như app kiểm lúc cài |
| `kmplug pack <thư mục> --key <khoá> -o <file>` | đóng gói và ký |
| `kmplug serve <thư mục> --port 8787` | phục vụ gói để cài thử qua `adb reverse` |
| `kmplug keygen <file>` | tạo khoá ký (một lần, giữ kỹ) |
| `kmplug index <thư mục kho>` | dựng `index.json` của một kho |

Chi tiết từng lệnh: [CLI](docs/cli.md).
