# KMedia plugin SDK

Bộ công cụ và tài liệu để viết plugin cho KMedia, app đọc sách Android (TXT, EPUB). Plugin là gói `.kmplug` (JavaScript + JSON, tuỳ chọn WASM) chạy trong hộp cát của app: thêm nguồn sách (Calibre, WebDAV…), nguồn truyện online, nút và panel trong trình đọc, tra từ, highlight tự động, nhập / xuất.

Giấy phép: MIT (`LICENSE`). Toàn bộ thư mục này được viết để công khai.

Người mới bắt đầu từ [hướng dẫn tạo plugin](docs/getting-started.md), sau đó chọn ví dụ cùng loại. Kho đã kèm **CLI Windows x64** ở `tools/kmplug/` ngoài thư mục SDK: [tải ZIP/EXE và cài](../tools/kmplug/README.md). Không cần quyền đọc mã nguồn riêng tư của app. [Tham chiếu CLI](docs/cli.md) mô tả đúng binary đi kèm; [Gỡ lỗi](docs/debugging.md) giúp phân biệt lỗi source, gói và runtime Android.

| Đường dẫn | Nội dung |
|---|---|
| `spec.md` | **Đặc tả v1**, nguồn duy nhất: gói, manifest, quyền, API, điểm mở rộng, phụ thuộc, giao diện, chữ ký, giới hạn |
| `schemas/` | JSON Schema: `manifest.schema.json`, `ui.schema.json` (cây giao diện), `source.schema.json` (nguồn không cần code), `index.schema.json` (danh sách của kho plugin) |
| `types/kmedia.d.ts` | Kiểu TypeScript của module `"kmedia"` và các hàm plugin export |
| `types/kmedia.compat.vbook.d.ts` | Kiểu TypeScript của thư viện tương thích vBook |
| `libraries/` | Thư viện dùng chung: `kmedia.ui.library` và `kmedia.compat.vbook` (HTTP, HTML/XPath, Browser, Graphics; xem README từng thư viện) |
| `examples/` | Plugin mẫu, mỗi loại một cái: `tra-tu` (mở rộng trình đọc), `calibre` (nguồn thư viện đầy đủ: duyệt, tải, đồng bộ tiến độ; dùng thư viện `kmedia.ui.library` ở `libraries/`), `nocode-source` (nguồn truyện chữ không cần code), `nocode-comic` (nguồn truyện tranh không cần code), `audiobook` (sách nói: `media.play` + `reader.speak`); `index/index.json`: danh sách kho mẫu |
| `conformance/` | `check.py` kiểm SDK với chính nó; `resolve.py` + `resolve_vectors.json`: bản tham chiếu luật giải phụ thuộc mà app và CLI phải khớp; mẫu cây giao diện đúng / sai |
| `docs/` | Tài liệu cho người viết plugin: bắt đầu, bốn loại, API, quyền, giao diện, phụ thuộc, ký, nguồn không code, bảo mật, phiên bản, kho (`docs/README.md`) |

Kiểm tra (cần Python 3.10+ và `pip install jsonschema`):

```
python conformance/check.py
python conformance/resolve.py
```

CLI đi kèm: `init`, `check`, `pack`, `keygen`, `sign`, `serve`, `index`. Chưa có `run --device` trong binary này. Xem [cú pháp và ví dụ PowerShell](docs/cli.md); việc build CLI từ Rust chỉ dành cho người có mã nguồn app, không phải bước cần thiết với người dùng kho này.
