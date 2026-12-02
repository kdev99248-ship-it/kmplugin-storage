# Bốn loại plugin

Mỗi plugin có đúng một `kind`, và `contributes` chỉ được chứa các khoá hợp với loại đó (schema kiểm lúc cài). App gọi **hàm export** của `main` theo tên cố định; manifest khai báo điểm mở rộng mà module thiếu hàm tương ứng thì gói bị từ chối.

| Khoá `contributes` | Loại | Hàm export |
|---|---|---|
| `screens`, `settings` | mọi loại trừ `library` | `render`, `onEvent` |
| `librarySource` | `library-source` | `browse`, `details`, … theo `capabilities` |
| `contentSource` | `content-source` | `popular`, `latest`, `search`, `details`, `chapters`, `chapter` |
| `toolbarButtons`, `selectionActions`, `panels`, `highlighters`, `transforms`, `exporters`, `importers`, `translators` | `reader-extension` | `onToolbar`, `onSelection`, `render`+`onEvent`, `highlight`, `transform`, `exportBook`, `importFile`, `translate` |
| `jobs` | mọi loại trừ `library` (cần quyền `jobs`) | `runJob(id)` |

Mẫu cho từng loại: `kmplug init … --kind <loại>`.

## Nguồn thư viện / đồng bộ (`library-source`)

Đưa sách từ một máy chủ (Calibre, WebDAV, máy chủ riêng) vào Tủ sách và đồng bộ tiến độ đọc. Bạn khai `librarySource.capabilities`, app gọi các hàm tương ứng:

| Capability | Hàm | Việc |
|---|---|---|
| (luôn có) | `details({id})` | thông tin đầy đủ một cuốn |
| `browse` | `browse({cursor, filter})` | `{items, next?, filters?}` |
| `search` | `search({query, cursor})` | như `browse` |
| `download` | `download({id, format})` | trả `{url, headers?, fileName}`; **app tải**, tính `BookId`, thêm vào Tủ sách kèm nhãn nguồn |
| `pushProgress` / `pullProgress` | `pushProgress(…)`, `pullProgress(…)` | đồng bộ tiến độ hai chiều; app hỏi "Chuyển tới" chứ không tự chuyển |
| `annotations` | `annotations(…)` | gộp highlight |

Cài đặt máy chủ / tài khoản khai bằng `settings.fields` (app tự vẽ form; không cần viết màn). Màn duyệt và chi tiết sách dựng bằng thư viện `kmedia.ui.library`. Cần quyền `network:user-host` (máy chủ do người dùng nhập) và `library.import`. **Đặt tên file TXT "Tác giả - Tên.txt"** để app đọc đúng tên và tác giả. Mẫu: `examples/calibre`. Chi tiết: spec §6.1.

## Nguồn nội dung (`content-source`)

Truyện chữ (`"type": "text"`) hoặc truyện tranh (`"comic"`) từ một trang web. Hàm: `popular`, `latest`, `search`, `details`, `chapters`, `chapter`. `chapter` trả `{title, paragraphs}` (chữ) hoặc `{images: [{url, headers?}]}` (tranh). App lưu truyện chữ thành TXT (mỗi chương một tiêu đề `Chương N: …`), truyện tranh thành CBZ, rồi đọc bằng trình đọc thường; có chương mới thì dựng lại và **giữ vị trí đọc, bookmark, highlight**.

Nguồn đơn giản không cần viết JS: dùng [`source.json`](nocode.md). Nguồn nội dung không vào kho chính thức; người dùng tự chịu trách nhiệm về bản quyền trang họ dùng. Mẫu: `examples/nocode-source`, `examples/nocode-comic`. Chi tiết: spec §6.2.

## Mở rộng trình đọc và giao diện (`reader-extension`)

| Khoá | Việc | Hàm |
|---|---|---|
| `toolbarButtons` | nút trong thanh công cụ trình đọc | `onToolbar({id, book})` |
| `selectionActions` | mục trong menu chọn chữ ("Tra", "Dịch"…) | `onSelection({id, book, text, locator})` |
| `panels` | bảng trượt từ dưới trên trang sách | `render`, `onEvent` với màn `panel:<id>` |
| `highlighters` | tô màu tự động (ví dụ lời thoại), ≤ 4 ms / trang | `highlight({id, text})` → `[{start, end, style}]` |
| `transforms` | đổi chữ khi hiện (ví dụ xưng hô), file sách giữ nguyên, ≤ 20 ms / lần gọi | `transform({id, text})` → chữ đã đổi (cùng số dòng) hoặc `[{start, end, text}]` |
| `exporters` | mục "Xuất: …" (Markdown, Anki…) | `exportBook({id, book, highlights, bookmarks})` → `{fileName, data}` |
| `importers` | mục "Nhập bằng …" ở nút "+" của Tủ sách | `importFile({id, handle})` |
| `translators` | bộ dịch online cho đọc theo chương, song ngữ và Đọc to; người dùng chọn theo từng truyện | `translate({id, text, from, to})` → chữ đã dịch, **cùng số dòng**. Xem [Plugin dịch online](translators.md) |

`highlighters` và `transforms` có thể khai `wasm` (một file `.wasm` trong gói): app nạp sẵn module đó ngoài ngân sách của móc, trong móc `await kmedia.wasm.load(...)` trả ngay module đã nạp. Mỗi chỗ đổi của `transforms` dài tối đa 40 ký tự; tìm kiếm, highlight, đọc to vẫn dùng chữ gốc.

`highlight`, `transform` và `reader.text` chạy cho cả TXT và EPUB (không cho truyện tranh). Không có móc tìm kiếm / xếp hạng (spec §6.4). Mẫu: `examples/tra-tu`, `examples/loi-thoai`, `examples/xung-ho`, `examples/audiobook`. Chi tiết: spec §6.4–6.5.

## Plugin thư viện (`library`)

Chỉ cung cấp module JS cho plugin khác (`exports`: `{".": "main.js", "./grid": "grid.js"}`); không có màn, không có điểm mở rộng và **không có quyền riêng**: nó chạy với quyền của plugin đang dùng nó, trong ngữ cảnh của plugin đó. Plugin dùng thư viện khai `"dependencies": {"<id>": "^1.0.0"}` rồi `import … from "<id>"`. Viết thư viện, đóng gói và giải phụ thuộc: [Phụ thuộc và đóng gói](dependencies.md). Mẫu: `libraries/kmedia.ui.library`.
