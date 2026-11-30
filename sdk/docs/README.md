# Tài liệu viết plugin KMedia

Plugin KMedia là một gói `.kmplug` (JavaScript + JSON, tuỳ chọn WASM) chạy trong hộp cát của app: thêm nguồn sách (Calibre, WebDAV…), nguồn truyện online, nút và panel trong trình đọc, tra từ, highlight tự động, nhập / xuất. Nguyên tắc: **plugin xin, app làm, người dùng thấy**: plugin không chạy code native; mạng, file, âm thanh, chạy định kỳ, vẽ giao diện đều do app làm qua API, theo quyền người dùng đã duyệt.

Các trang dưới đây giải thích cách dùng. Chi tiết chính xác từng điều luật nằm ở [`../spec.md`](../spec.md) (số mục ghi trong ngoặc); chỗ hai bên lệch nhau thì đặc tả đúng.

| Trang | Nội dung |
|---|---|
| [Bắt đầu](getting-started.md) | Chuẩn bị CLI, `kmplug init`, `serve`, chế độ nhà phát triển |
| [CLI đi kèm](cli.md) | Cú pháp từng lệnh, PowerShell, TypeScript, giới hạn binary 0.1.0 |
| [Gỡ lỗi](debugging.md) | PATH, manifest, đóng gói, chữ ký, phụ thuộc, mạng, màn UI và báo lỗi |
| [Bốn loại plugin](kinds.md) | Nguồn thư viện, nguồn nội dung, mở rộng trình đọc, thư viện (§1, §6) |
| [API](api.md) | Module `"kmedia"`, lỗi, giới hạn (§5, `../types/kmedia.d.ts`) |
| [Quyền](permissions.md) | Xin gì, người dùng thấy gì, thu hồi (§4) |
| [Giao diện](ui.md) | Component, sự kiện, trạng thái, khuôn màn `kmedia.ui.library` (§8) |
| [Phụ thuộc và đóng gói](dependencies.md) | Khoảng semver, khe, `deps/`, `--with-deps`, `--inline` (§2, §7) |
| [Ký và phát hành](signing.md) | Khoá Ed25519, chữ ký, cập nhật (§9) |
| [Nguồn không cần code](nocode.md) | `source.json` (§6.3) |
| [Bảo mật và hiệu năng](security.md) | Hộp cát, ngân sách, những gì plugin không làm được (§10) |
| [Chính sách phiên bản](versioning.md) | `apiVersion`, cái gì làm vỡ, cái gì không (§10.1) |
| [Đưa plugin lên kho](repository.md) | `index.json`, gửi PR, kho riêng, thu hồi (§11) |

Plugin mẫu (đọc kèm chú thích trong code), ở [`../examples/`](../examples/):

| Mẫu | Loại | Minh hoạ |
|---|---|---|
| `tra-tu` | `reader-extension` | menu chọn chữ + panel, cài đặt máy chủ, `http.fetch` |
| `hello-world` | `reader-extension` | màn đếm số lần bấm, hai nút, state, không cần quyền hoặc dịch vụ |
| `loi-thoai` | `reader-extension` | `highlighters`, `exporters`, `importers` |
| `xung-ho` | `reader-extension` | `transforms` (đổi xưng hô khi hiện chữ) |
| `audiobook` | `reader-extension` | `media.play`, `reader.speak` |
| `calibre` | `library-source` | duyệt / tải / đồng bộ tiến độ, dùng thư viện `kmedia.ui.library` |
| `nocode-source`, `nocode-comic` | `content-source` | nguồn truyện chữ / tranh chỉ bằng `source.json` |

Thư viện chính thức: [`kmedia.ui.library`](../libraries/kmedia.ui.library/README.md) (khuôn màn duyệt, chi tiết sách).
