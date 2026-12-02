# Tài liệu viết plugin KMedia

Plugin KMedia là một gói `.kmplug` (JavaScript + JSON, tuỳ chọn WASM) chạy trong hộp cát của app Android KMedia. Plugin có thể thêm nguồn sách (Calibre, WebDAV…), nguồn truyện online, bộ dịch online, nút và bảng trong trình đọc, tô màu tự động, đổi chữ khi hiện, nhập và xuất sách.

Nguyên tắc: **plugin xin, app làm, người dùng thấy**. Plugin không chạy code native. Mạng, file, âm thanh, chạy định kỳ và vẽ giao diện đều do app làm qua API, theo quyền người dùng đã duyệt lúc cài.

Các trang dưới đây giải thích cách làm. Luật chính xác nằm ở [đặc tả](../spec.md) (số mục ghi trong ngoặc); trang hướng dẫn và đặc tả lệch nhau thì đặc tả đúng.

## Đọc theo mục tiêu

| Bạn muốn | Đọc theo thứ tự |
|---|---|
| Viết plugin đầu tiên | [Bắt đầu](getting-started.md) → [Bốn loại plugin](kinds.md) → [Giao diện](ui.md) |
| Thêm nút, tra từ, tô màu, đổi chữ trong trình đọc | [Bốn loại plugin § mở rộng trình đọc](kinds.md) → [API](api.md) → [Quyền](permissions.md) |
| Viết bộ dịch online | [Plugin dịch online](translators.md) → mẫu `libretranslate` |
| Nối máy chủ sách (Calibre, WebDAV…) | [Bốn loại plugin § nguồn thư viện](kinds.md) → [Thư viện UI](../libraries/kmedia.ui.library/README.md) → mẫu `calibre` |
| Làm nguồn truyện từ một trang web | [Nguồn không cần code](nocode.md), hoặc [Bốn loại plugin § nguồn nội dung](kinds.md) |
| Dùng extension vBook có sẵn | [Nhập extension vBook](vbook.md) |
| Phát hành, cập nhật, đưa lên kho | [Ký và phát hành](signing.md) → [Đưa plugin lên kho](repository.md) → [CONTRIBUTING](../../CONTRIBUTING.md) |
| Sửa lỗi khi cài hoặc chạy | [Gỡ lỗi](debugging.md) |

## Tất cả các trang

| Trang | Nội dung |
|---|---|
| [Bắt đầu](getting-started.md) | Bài thực hành: tạo, kiểm, cài thử, ký một plugin |
| [CLI](cli.md) | Cú pháp từng lệnh `kmplug`, TypeScript, tương thích với SDK mới |
| [Gỡ lỗi](debugging.md) | PATH, manifest, đóng gói, chữ ký, phụ thuộc, mạng, màn UI, báo lỗi |
| [Bốn loại plugin](kinds.md) | Nguồn thư viện, nguồn nội dung, mở rộng trình đọc, thư viện (§1, §6) |
| [Plugin dịch online](translators.md) | `contributes.translators`, hàm `translate`, quyền riêng tư (§6.4) |
| [Nhập extension vBook](vbook.md) | Nhập `plugin.zip`/kho vBook, những gì chạy và chưa chạy |
| [API](api.md) | Module `"kmedia"`, lỗi, giới hạn (§5, [`kmedia.d.ts`](../types/kmedia.d.ts)) |
| [Quyền](permissions.md) | Xin gì, người dùng thấy gì, thu hồi (§4) |
| [Giao diện](ui.md) | Component, sự kiện, trạng thái, khuôn màn `kmedia.ui.library` (§8) |
| [Phụ thuộc và đóng gói](dependencies.md) | Khoảng semver, khe, `deps/`, `--with-deps`, `--inline` (§2, §7) |
| [Ký và phát hành](signing.md) | Khoá Ed25519, chữ ký, cập nhật (§9) |
| [Nguồn không cần code](nocode.md) | `source.json` (§6.3) |
| [Bảo mật và hiệu năng](security.md) | Hộp cát, ngân sách, những gì plugin không làm được (§10) |
| [Chính sách phiên bản](versioning.md) | `apiVersion`, thay đổi nào làm vỡ plugin (§10.1) |
| [Đưa plugin lên kho](repository.md) | `index.json`, gửi PR, kho riêng, thu hồi (§11) |

## Plugin mẫu

Ở [`../examples/`](../examples/), đọc kèm chú thích trong code:

| Mẫu | Loại | Minh hoạ |
|---|---|---|
| `hello-world` | `reader-extension` | màn đếm số lần bấm, trạng thái, không cần quyền (dùng trong [Bắt đầu](getting-started.md)) |
| `tra-tu` | `reader-extension` | menu chọn chữ + bảng nghĩa, cài đặt máy chủ, `http.fetch` |
| `loi-thoai` | `reader-extension` | `highlighters`, `exporters`, `importers` |
| `xung-ho` | `reader-extension` | `transforms` (đổi xưng hô khi hiện chữ) |
| `libretranslate` | `reader-extension` | `translators`: bộ dịch online qua máy chủ người dùng nhập |
| `audiobook` | `reader-extension` | `media.play`, `reader.speak` |
| `calibre` | `library-source` | duyệt, tải, đồng bộ tiến độ, dùng thư viện `kmedia.ui.library` |
| `resolve-url` | `content-source` | `resolveUrl`: mở thẳng link truyện / chương người dùng dán vào |
| `image-compose` | `content-source` | `image.compose`: ghép lại ảnh truyện tranh bị xáo ô |
| `nocode-source`, `nocode-comic` | `content-source` | nguồn truyện chữ / tranh chỉ bằng `source.json` |
| `index/` | — | `index.json` mẫu của một kho |

Thư viện chính thức: [`kmedia.ui.library`](../libraries/kmedia.ui.library/README.md) (khuôn màn duyệt, chi tiết sách) và [`kmedia.compat.vbook`](../libraries/kmedia.compat.vbook/README.md) (chạy extension vBook, app tự dùng khi nhập).

## Kiểm tra SDK

Cần Python 3.10+ và `pip install jsonschema`. Từ thư mục `sdk/`:

```powershell
python conformance/check.py
python conformance/resolve.py
```

`check.py` kiểm mọi ví dụ và thư viện với schema, đúng các luật mà app áp dụng lúc cài. Đây cũng là cách kiểm manifest có khoá mới mà CLI 0.1.0 chưa biết (xem [CLI § tương thích](cli.md#tương-thích-với-sdk-mới)).
