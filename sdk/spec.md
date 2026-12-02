# Đặc tả plugin KMedia (`.kmplug`) v1

Phiên bản đặc tả: **1** (`apiVersion: 1`, 2026-11-25). Thiết kế và lý do: `PLAN.md` §4.13 của repo app.

File này là nguồn duy nhất cho bốn bên: người viết plugin, CLI `kmplug`, engine `bigtext-plugin` (Rust) và phần quản lý plugin trong app (Kotlin). JSON Schema nằm trong `schemas/`, kiểu TypeScript của API trong `types/kmedia.d.ts`, plugin mẫu trong `examples/`. Bản tham chiếu của luật giải phụ thuộc (mục 7) là `conformance/resolve.py`; nó chạy `conformance/resolve_vectors.json`, và code của app phải ra đúng các kết quả đó. `conformance/check.py` kiểm mọi ví dụ khớp schema và các quy tắc schema không diễn tả được. Chỗ nào đặc tả và schema lệch nhau thì đặc tả đúng, phải sửa schema.

Nguyên tắc: **plugin xin, app làm, người dùng thấy.** Plugin chỉ là JavaScript (và WASM) chạy trong hộp cát; nó không chạy code native, không tự cầm quyền Android. Mọi việc thật (mạng, file, phát nền, chạy định kỳ, vẽ giao diện) do app làm qua API, theo quyền người dùng đã duyệt.

Mục lục:
1. Khái niệm
2. Gói `.kmplug`
3. `manifest.json`
4. Quyền
5. Môi trường chạy và API
6. Điểm mở rộng theo loại
7. Phụ thuộc và cách giải
8. Giao diện (component)
9. Chữ ký
10. Phiên bản, giới hạn, an toàn
11. Kho plugin

---

## 1. Khái niệm

| Từ | Nghĩa |
|---|---|
| Plugin | Một gói `.kmplug` cài vào app. Có đúng một **loại** (`kind`) |
| Loại `library-source` | Nguồn thư viện / đồng bộ: đưa sách từ máy chủ (Calibre, WebDAV…) vào Tủ sách, đồng bộ tiến độ |
| Loại `content-source` | Nguồn nội dung: truyện chữ hoặc truyện tranh online. Có dạng "không cần code" (mục 6.3) |
| Loại `reader-extension` | Mở rộng trình đọc và giao diện: nút, panel, highlight tự động, biến đổi chữ, nhập / xuất, tra từ |
| Loại `library` | Plugin thư viện: chỉ cung cấp module JS cho plugin khác. Không có màn, không có điểm mở rộng, **không có quyền riêng** |
| Điểm mở rộng | Chỗ trong app mà plugin gắn vào, khai báo trong `contributes` (mục 6) |
| Ngữ cảnh | Một máy ảo JS riêng của một plugin. Thư viện mà plugin dùng được nạp **vào ngữ cảnh của plugin đó** (mỗi plugin một bản, không chia sẻ trạng thái) |
| Khe (slot) | Cặp `(id, phiên bản chính)` của một thư viện; mỗi khe chỉ cài một bản (mục 7) |
| Kho | File `index.json` trên một trang tĩnh, liệt kê plugin kèm link tải; file `.kmplug` nằm ở chỗ tác giả tự lo (mục 11) |
| Chế độ nhà phát triển | Công tắc trong app: cho cài plugin chưa ký, nạp lại nhanh từ `kmplug serve`, xem log |

## 2. Gói `.kmplug`

Một file zip. Bố cục:

```
manifest.json        bắt buộc
main.js              mã chính (ES module); bắt buộc trừ nguồn không cần code
*.js                 module khác, nạp bằng import tương đối
*.wasm               tuỳ chọn (mục 5.6)
source.json          chỉ nguồn không cần code (mục 6.3)
icon.png             tuỳ chọn, vuông, 96–512 px, PNG hoặc WebP
assets/              ảnh và dữ liệu tĩnh (JSON, TXT)
signature.json       chữ ký (mục 9); thiếu thì chỉ cài được ở chế độ nhà phát triển
deps/*.kmplug        tuỳ chọn: thư viện đi kèm, nguyên gói đã ký của tác giả gốc
```

Quy tắc (app từ chối cả gói nếu sai một điều):

- Tên mục: UTF-8, phân cách `/`, không bắt đầu bằng `/`, không có `..`, `.`, `\`, ký tự điều khiển hay ổ đĩa; không trùng (so sánh không phân biệt hoa thường); không có symlink.
- Chỉ các đuôi: `.js`, `.mjs`, `.wasm`, `.json`, `.png`, `.webp`, `.jpg`, `.jpeg`, `.txt`, `.md`, và `.kmplug` (chỉ trong `deps/`). Không có `.so`, `.dex`, `.apk`, `.jar`, `.html`, `.svg`.
- `deps/` **phẳng**: chứa mọi thư viện cần đi kèm, kể cả thư viện bậc sâu; `deps/` bên trong một gói thư viện bị bỏ qua. `kmplug pack --with-deps` làm việc này.
- Giới hạn: 2 000 mục; gói chính giải nén ≤ 50 MB; cả `deps/` ≤ 50 MB; file nén ≤ 100 MB; tỉ lệ nén mỗi mục ≤ 100 lần (chỉ xét mục nén từ 4 KB, hoặc giải nén quá 400 KB: vài KB JSON lặp có thể nén hơn 100 lần mà không nguy hiểm). Kích thước được đếm khi giải nén, không tin con số ghi trong zip.

## 3. `manifest.json`

Schema: `schemas/manifest.schema.json`. Ví dụ tối thiểu:

```json
{
  "format": "kmplug",
  "apiVersion": 1,
  "id": "io.github.alice.tratu",
  "name": "Tra từ Hán Việt",
  "version": "1.0.0",
  "kind": "reader-extension",
  "description": "Chọn chữ rồi bấm Tra để xem nghĩa Hán Việt.",
  "author": {"name": "Alice"},
  "license": "MIT",
  "main": "main.js",
  "permissions": ["network:hvdic.example.org"],
  "contributes": {
    "selectionActions": [{"id": "lookup", "title": "Tra"}],
    "panels": [{"id": "result", "title": "Nghĩa"}]
  }
}
```

| Trường | Bắt buộc | Nghĩa |
|---|---|---|
| `format` | có | Luôn `"kmplug"` |
| `apiVersion` | có | Số nguyên, phiên bản API plugin viết cho (mục 10.1) |
| `id` | có | Tên miền ngược, chữ thường: `^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$`, ≤ 100 ký tự. Tiền tố `kmedia.` dành cho plugin chính thức. Đổi `id` là plugin khác |
| `name` | có | Tên hiện cho người dùng, ≤ 60 ký tự |
| `version` | có | SemVer 2.0 `MAJOR.MINOR.PATCH`, có thể kèm `-pre` (không kèm `+build`) |
| `kind` | có | `library-source`, `content-source`, `reader-extension`, `library` |
| `description` | có | ≤ 500 ký tự |
| `author` | có | `{name, url?, email?}` |
| `license` | có | Mã SPDX (`MIT`, `Apache-2.0`, `GPL-3.0-only`…) hoặc `"proprietary"` |
| `homepage` | không | URL `https://` |
| `icon` | không | Đường dẫn trong gói |
| `main` | có (trừ nguồn không cần code) | Module vào, thường `main.js` |
| `source` | chỉ nguồn không cần code | `source.json` (mục 6.3); khi đó không có `main` |
| `languages` | không | Mã ngôn ngữ nội dung (`vi`, `zh`…), dùng để lọc nguồn |
| `nsfw` | không | `true` nếu nguồn có nội dung người lớn; app ẩn sau một công tắc |
| `permissions` | không | Danh sách quyền (mục 4). Loại `library` phải để trống |
| `contributes` | không | Điểm mở rộng (mục 6) |
| `dependencies` | không | `{ "<id thư viện>": "<khoảng semver>" }` (mục 7). Chỉ được phụ thuộc vào plugin loại `library` |
| `exports` | chỉ loại `library` | `{ ".": "main.js", "./grid": "grid.js" }`: đường nhập công khai → file |

Trường lạ bị từ chối (để lỗi gõ không im lặng), trừ khoá bắt đầu bằng `x-` (ghi chú riêng của tác giả, app bỏ qua).

## 4. Quyền

Plugin khai báo quyền trong `permissions`. Lúc cài, app hiện **một màn xác nhận** liệt kê quyền bằng lời dễ hiểu (cột "Người dùng thấy"). Người dùng thu hồi được từng quyền ở trang cài đặt plugin; API của quyền đã thu hồi trả lỗi `permission_denied`, plugin không bị crash.

| Quyền | API | Quyền Android của app | Mức | Người dùng thấy |
|---|---|---|---|---|
| *(không cần xin)* | `html.*`, `log.*`, `storage.*` (≤ 5 MB), `ui.*`, `plugin.*`, `crypto.*` | — | — | — |
| `network:<tên miền>` | `http.fetch` tới tên miền đó và tên miền con nếu viết `*.example.com` | `INTERNET` | trung bình | "Kết nối tới example.com" |
| `network:user-host` | `http.fetch` tới máy chủ người dùng tự nhập trong cài đặt plugin (field `type: "server"`) | `INTERNET` | trung bình | "Kết nối tới máy chủ bạn nhập" |
| `network.http:<tên miền>` | Như `network:` nhưng cho cả `http` không mã hóa, **chỉ đúng tên miền đó** (không `*.`). Dùng cho nguồn cũ không có https, ví dụ extension vBook nhập vào | `INTERNET` | cao | "Kết nối không mã hóa (http) tới example.com" |
| `web.session:<tên miền>` | Phiên WebView riêng của plugin tại tên miền đó; mỗi trang/tài nguyên còn cần quyền `network` tương ứng | `INTERNET` | cao | "Mở phiên trình duyệt tại example.com" |
| `files.read` | `files.pick` (bộ chọn file của hệ thống) | — (SAF) | thấp | "Mở file bạn chọn" |
| `files.write` | `files.save` (bộ chọn nơi lưu của hệ thống) | — (SAF) | thấp | "Lưu file vào chỗ bạn chọn" |
| `library.read` | `library.books`, `library.book` (tên, tác giả, định dạng, tiến độ; không có chữ của sách) | — | trung bình | "Xem danh sách sách và tiến độ đọc" |
| `library.import` | `library.add`, `library.addArchive` (thêm file đã tải hoặc sách trong ZIP vào Tủ sách, có nhãn nguồn) | — | thấp | "Thêm sách vào Tủ sách" |
| `reader.text` | `reader.text` (chữ của chương / trang đang mở) | — | cao | "Đọc nội dung sách đang mở" |
| `reader.decorate` | `reader.decorate`, móc `highlighters`, `transforms` | — | trung bình | "Tô màu, chú thích chữ trên trang" |
| `speech` | `reader.speak` (đọc to bằng giọng của app) | — | thấp | "Đọc to bằng giọng của app" |
| `media` | `media.play` (phát âm thanh nền qua dịch vụ đọc to) | `FOREGROUND_SERVICE_MEDIA_PLAYBACK` | thấp | "Phát âm thanh khi tắt màn hình" |
| `notify` | `notify.show` (thông báo mang tên plugin, ≤ 10 lần / giờ) | `POST_NOTIFICATIONS` (hỏi lúc cài, Android 13+) | thấp | "Gửi thông báo" |
| `jobs` | `jobs.schedule` (chạy định kỳ ≥ 6 giờ, ngân sách mục 10.2) | — (WorkManager) | trung bình | "Tự chạy định kỳ, ví dụ kiểm tra chương mới" |
| `ui.web` | *dành cho sau, v1 từ chối* | — | — | — |

Ghi chú:
- Tên miền trong `network:` viết thường, không có giao thức, cổng hay đường dẫn; `*.` chỉ ở đầu. Không cho `network:*`. Chuyển hướng HTTP sang tên miền không khai báo bị chặn. Chỉ `https`, trừ máy chủ người dùng nhập (được `http`, vì máy chủ nhà thường không có chứng chỉ) và tên miền khai báo bằng `network.http:` (màn cài báo mức cao).
- Thư viện chạy **với quyền của plugin đang dùng nó**; nó không có quyền riêng.
- Plugin không thêm được quyền Android. Quyền Android nằm sẵn trong app (danh sách cho phép của app); API mới cần bản app mới.

## 5. Môi trường chạy và API

### 5.1 Ngữ cảnh

- JavaScript ES2023 trên QuickJS, **ES module**. `main` là module vào. `import` tương đối (`./util.js`) trong gói; `import` tên thư viện (`"kmedia.ui.library"`, `"kmedia.ui.library/grid"`) theo `exports` của thư viện đã giải (mục 7). Không có `require`, `eval` của chuỗi từ mạng vẫn chạy được nhưng chỉ trong ngữ cảnh của plugin.
- Không có DOM, `window`, `fetch` toàn cục, `setTimeout` thật. Có `globalThis.kmedia` và module `"kmedia"` (cùng một đối tượng), `console.log/warn/error` (ghi vào log của plugin), `atob/btoa`, `kmedia.sleep(ms)`, `TextEncoder/TextDecoder` (chỉ UTF-8), `URL`, `URLSearchParams` (theo WHATWG), `structuredClone`.
- Code top-level của module được phép `await` API (ví dụ đọc `storage` lúc nạp); việc nạp chịu cùng giới hạn như một lời gọi.
- Mọi API là `async` (trả `Promise`) trừ `log`, `ui.*`, `html.*` (đồng bộ, xử lý ngay trong lõi).
- App gọi các hàm plugin **export** từ module vào (mục 6). Hàm có thể `async`. Giá trị trả về và tham số phải là dữ liệu JSON (không hàm, không vòng).
- Engine chỉ khởi tạo khi plugin được dùng lần đầu, và có thể giải phóng ngữ cảnh khi rảnh; đừng dựa vào biến toàn cục sống mãi, dùng `storage`.

### 5.2 Lỗi

API ném `KMediaError` có `code`:

| `code` | Khi nào |
|---|---|
| `permission_denied` | Thiếu quyền, hoặc người dùng đã thu hồi |
| `host_not_allowed` | Tên miền không khai báo, hoặc chuyển hướng ra ngoài |
| `network` | Lỗi mạng, DNS, TLS |
| `http` | Máy chủ trả mã ≥ 400 khi gọi với `throwOnError: true`; có `status` |
| `timeout` | Hết thời gian |
| `quota` | Vượt hạn mức (bộ nhớ, `storage`, số yêu cầu, thông báo) |
| `cancelled` | Người dùng huỷ (thoát màn, đóng bộ chọn file) |
| `invalid` | Tham số sai |
| `unavailable` | API có trong `apiVersion` nhưng máy này không làm được (ví dụ không có giọng đọc) |

Plugin ném lỗi khác ra khỏi hàm export thì app hiện lỗi chung cho người dùng và ghi log; lỗi lặp lại thì app tạm tắt plugin (mục 10.2).

### 5.3 API

Định nghĩa đầy đủ: `types/kmedia.d.ts`. Tóm tắt:

| Nhóm | Hàm |
|---|---|
| `http` | `fetch(url, {method, headers, body, timeoutMs, responseType: "text"\|"json"\|"bytes", throwOnError, cache: "default"\|"no-store"})` → `{status, headers, url, body}`. Cookie riêng từng plugin. Không đặt được `Host`, `Cookie` của plugin khác |
| `web` | `open(url, {timeout?})`, `loadHtml(html, {baseUrl, timeout?})` → phiên có `eval`, `html`, `waitUrl`, `waitElement`, `block`, `urls`, `setUserAgent`, `setCookie`, `cookies`, `close`. Cần giao của quyền `web.session` và `network`; xem mục 5.5a |
| `image` | `info(src)` → `{width,height}`; `compose({width,height,parts,format:"jpeg",output:"dataUri"})` → JPEG data URI; chạy trong lõi Rust, URL nguồn qua quyền mạng; xem mục 5.5a |
| `html` | `parse(text, baseUrl?)` → tài liệu; `select(doc, css)` / `selectOne` → phần tử `{text, html, innerHtml, attr(name), absUrl(name), select(css), selectXpath(path), remove()}`; `selectXpath(doc, path)` → phần tử. Phân tích trong Rust, CSS selector cấp 3; XPath có hạn mức ở mục 5.5a. `text` gộp khoảng trắng, bỏ chữ trong `script` / `style`, mép khối (`p`, `div`, `li`, `br`…) thành một dấu cách. Mỗi lần ≤ 10 MB; tài liệu còn giữ của một plugin ≤ 64 MB (`quota`) |
| `storage` | `get(key)`, `set(key, value)`, `remove(key)`, `keys()`; khoá 1–256 ký tự, giá trị JSON; ≤ 5 MB mỗi plugin (khoá + giá trị, UTF-8); giữ qua cập nhật, mất khi gỡ |
| `secrets` | `get(key)`, `set(key, value)`: chuỗi bí mật (mật khẩu, token) lưu mã hoá bằng Android Keystore; không đi theo bản sao lưu |
| `log` | `debug/info/warn/error(...)`; xem được ở trang plugin khi bật chế độ nhà phát triển |
| `crypto` | `sha256(bytes\|string)`, `hmacSha256(key, data)`, `randomBytes(n)`, `md5(...)` (cho máy chủ cũ); `aesCbcDecrypt(key, data, iv?)` → `Uint8Array` (AES-CBC không padding, khóa 16/24/32 byte, IV 16 byte mặc định toàn 0, dữ liệu gồm các khối 16 byte, tối đa 64 KiB; dùng cho metadata, không chép cả sách qua JS) |
| `text` | `decode(bytes, label = "utf-8")` → chuỗi: giải mã GBK, GB18030, Big5, Shift_JIS, EUC-KR, windows-1258… (nhãn WHATWG) ngay trong engine, không cần quyền, BOM thắng nhãn, nhãn lạ ném `RangeError` |
| `plugin` | `info()` → `{id, version, apiVersion, appVersion}`; `settings()` → giá trị form cài đặt (mục 6.5); `openScreen(id, params)` |
| `ui` | Tạo nút giao diện (mục 8); `toast(text)`; `confirm(title, text)` → `boolean` |
| `files` | `pick({mimeTypes, multiple})` → tay cầm `{handle, name, size, mimeType}` (`multiple`: danh sách, ≤ 50); `read(handle, {as: "text"\|"bytes"})` (UTF-8, bỏ BOM; ≤ 20 MB); `save({name, mimeType, data})` → tay cầm (≤ 20 MB); `release(handle)` (không cần quyền). `pick` / `save` chỉ gọi được từ màn của plugin, **ngay sau khi người dùng bấm** (trong `onEvent` của nút, tab, mục danh sách, công tắc, phím Xong; gõ chữ hay kéo thanh trượt không tính), **mỗi lần bấm một bộ chọn**; không thì `invalid`, không có màn nào của plugin đang mở thì `unavailable`, người dùng đóng bộ chọn thì `cancelled`. Tay cầm sống lâu dài (cất vào `storage`, đọc lại cả trong `runJob`) tới khi plugin `release`, người dùng thu hồi ở trang plugin, hoặc gỡ plugin; tay cầm lạ hoặc của plugin khác → `permission_denied`; file đã bị xoá → `unavailable` |
| `library` | `books({query, limit, offset})`, `book(id)` (quyền `library.read`; không có chữ của sách, `limit` ≤ 200); `add({url\|handle, headers?, fileName, source?, expectedSize?, decrypt?})` → `bookId`; `addArchive` cùng tùy chọn, nhận ZIP → `bookId[]` (quyền `library.import`, mục 6.1) |
| `reader` | `current()` → `{bookId, format, locator, chapter}`; `text({scope: "page"\|"chapter"\|"selection"})`; `decorate([{start, end, style, note}])`; `speak(text, {voice, rate})`; `open(bookId, locator?)` |
| `media` | `play({url\|handle, title, artist, artwork})`, `pause()`, `resume()`, `stop()`, `state()` |
| `notify` | `show({title, text, screen?, params?})` |
| `jobs` | `schedule(id, {everyHours ≥ 6, requiresNetwork, requiresCharging})` (`id` phải có trong `contributes.jobs`; số giờ nguyên 6–720; gọi lại với cùng tuỳ chọn không đổi lịch), `cancel(id)`, `list()` → `[{id, everyHours, lastRunAt, lastError, paused}]`; khi đến giờ app gọi hàm export `runJob(id)` (lần đầu chạy ngay khi có điều kiện). Lỗi 3 lần liền thì việc đó **tạm dừng** và app báo người dùng; chỉ người dùng cho chạy tiếp ở trang plugin (plugin gọi `schedule` lại không gỡ tạm dừng). Plugin tắt hoặc quyền `jobs` bị thu hồi thì lần chạy bị bỏ qua, lịch vẫn giữ |
| `wasm` | `load(path, imports?)` (mục 5.6) |
| `sleep` | `sleep(ms)`, ≤ 30 000 ms |

### 5.4 Vị trí trong sách

`locator` là chuỗi JSON của app (cùng dạng `Locator` lưu bookmark): plugin chỉ cất và trả lại nguyên vẹn, không tự dựng. Offset trong `reader.text` và `reader.decorate` là **đơn vị UTF-16** tính từ đầu đoạn chữ mà `reader.text` vừa trả (`scope`), giống chuỗi JavaScript.

### 5.5 Mạng

`http.fetch` do app làm (OkHttp): tuân thủ quyền tên miền, ≤ 60 yêu cầu / phút / plugin (ảnh `image.url` / bìa lưới của màn plugin cũng theo quyền tên miền nhưng không tính vào con số này), ≤ 4 yêu cầu cùng lúc, thân trả về ≤ 20 MB, mặc định hết giờ 30 s, bộ đệm HTTP riêng 20 MB. User-Agent: `KMedia/<phiên bản app> (plugin <id>/<version>)`; plugin đặt được header `User-Agent` riêng.

### 5.5a Phiên web, HTML/XPath và ghép ảnh

`web.open` / `loadHtml` tạo WebView khi cần, profile riêng cho từng plugin;
WebView không hỗ trợ `MULTI_PROFILE` trả `unavailable`. Tối đa một phiên/plugin,
tự đóng sau 120 giây; timeout mỗi thao tác chờ 1–30.000 ms. Phiên trả JSON,
`eval` chỉ nhận giá trị đồng bộ (không tự chờ Promise trong trang).
`waitUrl` / `block` dùng glob với `*`, ký tự khác là ký tự thường; mẫu ≤ 512 ký tự,
URL ≤ 8.192 ký tự, ≤ 100 mẫu chặn, ≤ 500 URL được ghi. HTML/giá trị trả về ≤ hai
triệu ký tự, script ≤ 100.000 ký tự. `close` huỷ tải và lời gọi đang chờ.

Mỗi trang, tài nguyên, cookie và chuyển hướng chỉ được dùng miền còn **cả hai**
quyền `web.session:<miền>` và `network:<miền>` (hoặc máy chủ đã cấp qua
`network:user-host`); quy tắc tên miền giống `network:`. Host kiểm lại quyền khi
tải. Cookie dùng chung với HTTP của chính plugin, đồng bộ khi mở/chạy JS/đóng;
xoá dữ liệu hoặc gỡ plugin cũng xoá cookie profile. Mọi tải qua HTTP host, chịu
cùng hạn mức và kiểm chuyển hướng. Phiên chỉ hỗ trợ GET; POST dùng `http.fetch`.

**Người dùng tự xác minh (`show`, TV.1):** `session.show({message?, doneUrl?, timeout?})`
đưa trang của phiên lên màn hình để **người dùng tự** giải captcha / bước "kiểm tra
trình duyệt"; app không tự vượt. Xong khi người dùng bấm "Xong" hoặc URL khớp glob
`doneUrl`, trả `{url}`; người dùng đóng → `cancelled`; hết `timeout` (10.000–600.000 ms,
mặc định 5 phút) → `timeout`; app không ở trên màn hình → `unavailable`. Trong lúc
hiện, trang tải như trình duyệt thường (POST, khung con, DOM storage) để captcha chạy
được, nhưng điều hướng cấp trên vẫn chỉ trong miền được phép; plugin không gọi được
thao tác nào khác trên phiên (`quota`) cho tới khi xong. Xong thì trở lại chế độ cách
ly và cookie trang đặt được nhập vào HTTP của plugin (chỉ miền được phép). Thời gian
người dùng làm không tính vào thời gian của lần gọi (như `ui.confirm`), không gọi
được đồng bộ qua `kmedia.sync`. Cookie như `cf_clearance` thường gắn với User-Agent:
plugin nên dùng cùng User-Agent cho `http.fetch` và phiên.
Chặn file/content URL, worker, frame, socket và cửa sổ phụ. Chưa có màn captcha
cho người dùng tự giải (TV.1).

Phần tử `html` có thêm `innerHtml`, `remove()` (sửa cây gốc) và
`selectXpath(expression)`, cũng gọi được bằng `html.selectXpath(node, expression)`.
XPath 1.0 chỉ nhận tập phần tử; không nhận kết quả scalar, nút chữ/thuộc tính,
predicate lồng hay đường dẫn bên trong predicate. Giới hạn biểu thức 512 byte,
32 dấu `/`, 8 tầng ngoặc; cây ≤ 4.096 nút, sâu ≤ 128, chữ/thuộc tính ≤ 1 MiB.
Lỗi cú pháp/dạng không hỗ trợ trả `invalid`, vượt hạn mức trả `quota`.

`image.info` / `compose` nhận PNG/JPEG/WebP dạng data URI hoặc URL được quyền
mạng cho phép. Mỗi phần ghép có `{src,sx,sy,sw,sh,dx,dy,dw,dh,rotate?}`; xoay
0/90/180/270 độ, crop và scale gần nhất, nền trắng, JPEG chất lượng 90.
Mỗi cạnh ≤ 8.192; canvas và nguồn đang giải mã cộng ≤ 16 triệu pixel; ảnh nguồn
và kết quả ≤ 20 MiB, ≤ 1.024 phần, yêu cầu native ≤ 30 MiB. Ảnh nguồn lặp lại
chỉ truyền một lần. Giải mã/vẽ trong worker Rust theo ngân sách CPU của plugin.
Việc dùng data URI trong `chapter.images` thuộc tích hợp TV.3, chưa có ở bước này.

Thư viện chính thức `kmedia.compat.vbook` chuyển các API trên sang tên/hợp đồng
vBook; xem [README](libraries/kmedia.compat.vbook/README.md) và
[`types/kmedia.compat.vbook.d.ts`](types/kmedia.compat.vbook.d.ts).
Bản 2.0 chạy script vBook **đồng bộ** như Rhino, qua `kmedia.sync` (dưới);
importer TV.8 sinh plugin `content-source` gọi `createVbook` của thư viện.

**`kmedia.sync`** (cho lớp tương thích): `sync.fetch(url, request)`,
`sync.storage.get/set/remove/keys`, `sync.web.open/loadHtml` (phiên có các hàm
như `web`), `sync.image.info/composeDataUri`, `sync.sleep(ms)`, `sync.call(method, args)`.
Chặn luồng của plugin tới khi app trả lời (tối đa thời gian của lần gọi, ≤ 120 s
mỗi yêu cầu); thời gian chờ không tính CPU. Chỉ `http.fetch`, `storage.*`,
`web.*`, `crypto.*`, `secrets.get`, `plugin.settings`, `sleep`; cùng quyền như
bản async. Plugin thường nên dùng API async.

### 5.5b Âm thanh: `media` và `reader.speak`

- **`media.play({url | handle, title, artist?, headers?})`** (quyền `media`): phát một luồng âm thanh bằng trình phát của app (Media3 / ExoPlayer) trong dịch vụ nền có thông báo, nút trên màn hình khoá và tai nghe, nên phát tiếp khi tắt màn hình. Mỗi lúc một luồng: gọi lại thì thay luồng cũ, và **khi đọc to (hoặc `reader.speak`) bắt đầu thì luồng của plugin dừng, và ngược lại**. `url` phải thuộc tên miền plugin được phép (`network:`) hoặc máy chủ người dùng nhập, **kể cả mọi lần chuyển hướng** (luồng đi qua máy khách OkHttp riêng của plugin: cookie của plugin, `headers` gửi kèm mọi yêu cầu, không dùng bộ đệm HTTP); sai thì `host_not_allowed`. `handle` là file đã chọn bằng `files.pick` (cần thêm `files.read`). `title` bắt buộc (≤ 200 ký tự). `artwork` (tuỳ chọn) là ảnh bìa hiện trên thông báo: **app** tải bằng quyền mạng của plugin (≤ 5 MB, tối đa 5 ảnh khác nhau mỗi lần gọi), tải không được thì bỏ qua ảnh, vẫn phát. **Danh sách phát:** `media.play({items: [{url | handle, title, artist?, artwork?}], index?, headers?, startMs?})` (≤ 500 mục), nút bài trước / sau trên thông báo và tai nghe chạy theo danh sách; `media.next()` / `media.previous()` → `false` khi hết danh sách; `media.seek(positionMs)`. **Nghe tiếp:** app nhớ vị trí từng mục theo plugin (khi dừng, tạm dừng, chuyển mục); gọi `play` không có `startMs` thì mục đó phát tiếp từ chỗ cũ; nghe hết (hoặc còn dưới 5 giây) thì lần sau phát từ đầu.
- **`media.pause()`, `media.resume()`, `media.stop()`**, **`media.state()`** chỉ tác động lên luồng do chính plugin đó mở (luồng của plugin khác thì không làm gì, `state` trả trạng thái rỗng). `media.play` khi app đang chạy nền (ví dụ trong `jobs`) trên Android 12+ bị từ chối với `unavailable`, vì hệ thống không cho mở dịch vụ phát nền lúc đó. `media.state()` → `{playing, positionMs, durationMs | null, title | null, error?, index, count}` (`error` khi luồng lỗi, ví dụ máy chủ từ chối). Hết bài thì trình phát tự dừng (`title` về `null`).
- **`reader.speak(text, {voice?, rate?})`** (quyền `speech`): đọc `text` (≤ 200 000 ký tự) bằng giọng của app qua dịch vụ đọc to; `voice` là ID giọng đã cài (không có thì giọng mặc định), `rate` 0,5–2 (1 = nhịp của giọng; ngoài khoảng bị kẹp). Hứa hẹn xong khi đã bắt đầu đọc, không phải khi đọc xong.

### 5.6 WASM

Module WASM (`*.wasm` trong gói) nạp bằng `await kmedia.wasm.load("filters.wasm")` → `{exports}`. Chạy trên `wasmi` (thông dịch), không có WASI. Hàm export nhận và trả **số** (`i32`, `i64`, `f32`, `f64`); bộ nhớ export thành `{read(ptr, len) → Uint8Array, write(ptr, bytes), size()}`. **Nạp lại cùng một file trả về cùng một module** (cùng bộ nhớ, biến toàn cục giữ giá trị giữa các lần gọi) cho tới khi ngữ cảnh của plugin đóng; mỗi ngữ cảnh giữ tối đa 8 module, quá thì lần nạp sau được bản mới không giữ lại. Bộ nhớ tuyến tính ≤ 64 MB; mỗi lần gọi có hạn mức "nhiên liệu" (khoảng số lệnh), hết thì hàm ném lỗi. **Bản v1 chưa nhận module có import** (truyền hàm JS vào WASM): `load` từ chối với `invalid`; tham số `imports` để dành. Dùng cho phần nặng chạy thường xuyên (highlight, biến đổi chữ).

## 6. Điểm mở rộng theo loại

`contributes` chỉ được chứa khoá hợp với `kind` (bảng dưới; schema kiểm). App gọi hàm export của module vào theo tên cố định; thiếu hàm mà manifest khai báo điểm mở rộng cần nó thì gói bị từ chối lúc cài (app nạp thử module và đọc danh sách export).

| Khoá `contributes` | Loại được dùng | Hàm export app gọi |
|---|---|---|
| `screens`, `settings` | mọi loại trừ `library` | `render`, `onEvent` (mục 8) |
| `librarySource` | `library-source` | mục 6.1 |
| `contentSource` | `content-source` | mục 6.2 |
| `toolbarButtons`, `selectionActions`, `panels`, `highlighters`, `transforms`, `exporters`, `importers` | `reader-extension` | mục 6.4 |
| `jobs` (danh sách id) | mọi loại trừ `library`, cần quyền `jobs` | `runJob(id)` |

### 6.1 `library-source`

```json
"contributes": {
  "librarySource": {
    "title": "Calibre",
    "needsServer": true,
    "capabilities": ["browse", "search", "download", "pushProgress", "pullProgress", "annotations"]
  }
}
```

| Hàm | Khi nào | Trả về |
|---|---|---|
| `browse({cursor, filter})` | Mở nguồn, cuộn tiếp | `{items: LibraryItem[], next?: cursor, filters?: Filter[]}` |
| `search({query, cursor})` | capability `search` | như trên |
| `details({id})` | Chạm một cuốn | `LibraryItem` đầy đủ (`description`, `formats`) |
| `download({id, format})` | Bấm Tải | `{url, headers?, fileName}`; **app tải** (theo quyền mạng của plugin), tính `BookId`, thêm vào Tủ sách với nhãn nguồn `{pluginId, id}` |
| `pushProgress({id, bookId, progress, locator, updatedAt})` | Đọc xong một phiên (`pushProgress`) | `void` |
| `pullProgress({id, bookId})` | Mở sách có nhãn nguồn (`pullProgress`) | `{progress, locator?, updatedAt}` hoặc `null`; app lấy bản mới hơn |
| `annotations({id, bookId, highlights})` | Đồng bộ highlight (`annotations`) | `{highlights}`: danh sách sau khi gộp |

`LibraryItem`: `{id, title, authors[], cover?, series?, seriesIndex?, tags[], formats: [{format: "epub"|"txt"|"pdf"|"cbz", size?}], description?, updatedAt?, progress?}` (`progress` 0–1: đã đọc tới đâu theo máy chủ, tuỳ chọn).

Khi app xử lý một nguồn thư viện:
- **Thêm sách:** `library.add({url | handle, headers?, fileName, source: {id, url?}})` (quyền `library.import`). App tải `url` bằng quyền mạng của plugin (cùng luật tên miền, chuyển hướng, cookie, giới hạn tốc độ như `http.fetch`; ≤ 1 GB, ghi thẳng ra file, 60 s không có dữ liệu thì dừng) hoặc chép từ `handle` (cần `files.read`), tính `BookId`, đọc tên / tác giả / bìa từ file, rồi đưa vào Tủ sách chung kèm **nhãn nguồn** `{pluginId, source.id}`. Nhận TXT, EPUB, CBZ (theo đuôi `fileName`); khác thì `invalid`. **Đặt tên file TXT theo dạng "Tác giả - Tên.txt"**: app đọc tên và tác giả của TXT từ tên file theo thứ tự đó. Thêm lại cùng sách thì không tạo bản thứ hai. Thêm lại cùng `source.id` mà nội dung đã đổi (sửa trên máy chủ) thì sách mới nhận vị trí đọc, bookmark, highlight của sách cũ, sách cũ bị bỏ (cùng định dạng).
- **Tải có mã hóa (tùy chọn):** `expectedSize` là số byte dương ≤ 1 GB; tải sai kích thước bị từ chối trước khi nhập. `decrypt: {algorithm: "AES-CTR", key, iv}` yêu cầu khóa 16/24/32 byte, IV 16 byte; nhận `Uint8Array` khi gọi host hoặc đối tượng `{$bytes: "base64"}` khi trả từ export `download`. Host tải qua quyền mạng, giải mã ra file bằng buffer 64 KiB rồi nhập; file tạm được dọn khi xong/lỗi/hủy. Tùy chọn này chỉ giải mã CTR, không tự xác thực MAC của dịch vụ. Không giải mã cả sách trong JS. Export `download` có thể trả thêm `expectedSize`, `decrypt` để nút cập nhật nguồn dùng cùng luồng.
- **Nhập ZIP:** `library.addArchive` có cùng tùy chọn như `add`, `fileName` phải có đuôi ZIP; trả danh sách ID sách. Host đọc ZIP, kể cả ZIP lồng tối đa độ sâu 3, nhập TXT/EPUB/CBZ và bỏ định dạng khác. Giới hạn 128 entry (gồm thư mục), tổng byte giải nén 200 MiB (tính cả ZIP trung gian); kiểm đường dẫn và file trùng trước khi nhập. Tên entry không được dùng làm đường dẫn ghi file. Mỗi sách có `source.id` riêng suy ra từ ID gốc và đường dẫn trong ZIP. Tệp phải giải nén hợp lệ trước khi bắt đầu nhập; lỗi đọc metadata của một sách ở bước nhập vẫn có thể để lại các sách đã nhập trước đó. Chưa hỗ trợ cập nhật riêng thành viên ZIP từ nguồn. Cả `add` và `addArchive` đều cần `library.import`; không cần quyền lưu trữ Android rộng.
- **Tương thích host:** các API AES/ZIP mới không có trong app cũ. Plugin phải kiểm khả năng rồi báo cập nhật app; API version 1 không tự bổ sung implementation native.
- **Tiến độ:** thoát trang đọc thì app gọi `pushProgress` (nền, tối đa 60 s, lỗi chỉ ghi log, đọc không phải chờ); mở sách thì gọi `pullProgress` (tối đa 15 s). Vị trí có `updatedAt` mới hơn lần đọc / đồng bộ gần nhất của máy này **và** khác vị trí hiện tại hơn 0,2 % thì app **hỏi** "Chuyển tới" (không tự chuyển). Có `locator` (của chính file này) thì nhảy đúng chỗ, không thì theo `progress`. Vị trí máy này vừa gửi không quay lại thành "mới hơn". Chỉ làm khi plugin còn cài, đang bật và khai báo capability tương ứng.
- **Cập nhật từ nguồn:** ở thông tin sách, nút "Cập nhật từ …" (khi plugin khai `download`) gọi `details` để chắc nguồn còn đúng định dạng, `download`, rồi như `library.add`.
- **Nhãn nguồn** ở lại khi gỡ plugin (đồng bộ dừng); mất khi xoá sách. Ảnh bìa là URL (app tải qua quyền mạng của plugin, có bộ đệm).

### 6.2 `content-source`

```json
"contributes": {
  "contentSource": {"type": "text", "title": "Truyện Mẫu", "baseUrl": "https://truyenmau.example.org"}
}
```

`type` là `text` (truyện chữ) hoặc `comic` (truyện tranh).

Nguồn có thể khai báo `urlPatterns`, ví dụ `https://*.example.org/truyen/*`. Tối đa 16 mẫu, mỗi mẫu không quá 200 ký tự. Chỉ nhận URL `http` hoặc `https`, host tên miền ASCII viết thường (IDN phải chuyển sang punycode), cổng tuỳ chọn từ 1 đến 65535; không có khoảng trắng, ký tự điều khiển hay `#`. Trong host, `*` khớp mọi chuỗi trừ `/`; vì vậy `*.example.org` khớp cả `example.org`, `a.example.org` và `a.b.example.org`. Host trong mẫu phải được quyền `network:` bao phủ. `*` trong path/query khớp mọi chuỗi, kể cả `/`; scheme, path và query phải khớp chính xác. Fragment của URL đầu vào bị bỏ qua khi so khớp. Trước khi so, cả mẫu lẫn URL được viết về một dạng: path rỗng là `/`, ký tự ngoài ASCII mã hoá phần trăm theo UTF-8, `%xx` viết hoa; vì vậy mẫu `/truyện/*` khớp URL trình duyệt gửi `/truy%E1%BB%87n/…`. Mã phần trăm của ký tự ASCII không được giải mã (`%2F` khác `/`). Không dùng regex. Khi người dùng đưa URL khớp, app gọi `resolveUrl({url})` nếu plugin export hàm này; `{kind:"story",id}` mở truyện, `{kind:"chapter",id,chapterId}` mở chương, còn `null` hoặc thiếu export dùng URL làm `id` cho `details({id})`.

Nguồn có thể đặt cấu hình tải mặc định trong `contentSource`: `downloadDelayMs` (0–10.000 ms, mặc định 250 ms), `downloadConnections` (1–4, mặc định 4) và `downloadUserAgent` (tối đa 200 ký tự; bỏ trống thì app dùng User-Agent mặc định). App đưa các giá trị này vào trang cài đặt plugin để người dùng sửa; giá trị người dùng lưu được ưu tiên hơn manifest. Delay được chờ giữa các chương trong hàng đợi tải/lưu truyện. Ảnh của truyện tranh được tải song song theo giới hạn kết nối đã chọn. Các yêu cầu vẫn dùng cùng quyền tên miền, cookie và giới hạn 60 yêu cầu/phút của `http.fetch`; User-Agent do plugin đặt trực tiếp trên một yêu cầu vẫn được giữ.

| Hàm | Trả về |
|---|---|
| `popular({page})`, `latest({page})` | `{items: Story[], hasMore}` |
| `search({query, page, filters})` | như trên |
| `details({id})` | `Story` đầy đủ (`description`, `status: "ongoing"\|"completed"\|"unknown"`) |
| `chapters({id})` | `Chapter[]` theo thứ tự đọc: `{id, title, number?, updatedAt?}` |
| `chapter({id, chapterId})` | `text`: `{title, paragraphs: string[]}`; `comic`: `{images: [{url, headers?}]}` |

App lưu truyện chữ thành TXT trong bộ nhớ app (mỗi chương một tiêu đề `Chương N: …`), đọc bằng trình đọc TXT; khi có chương mới app dựng lại file (chương đã tải lấy từ bộ đệm) và thêm lại với cùng `source.id`, nên vị trí đọc, bookmark, highlight được giữ. `chapter` trả `paragraphs` không rỗng. Truyện tranh: app tải ảnh từng chương bằng **quyền mạng của plugin** (cùng luật tên miền, cookie, giới hạn tốc độ; mỗi ảnh ≤ 40 MB), gửi kèm `headers` của ảnh (nguồn không cần code mặc định `Referer` = `baseUrl`), lưu ảnh từng chương vào bộ đệm rồi gộp thành một file `.cbz` (mỗi chương một thư mục `0001 - Chương N_ …`: số thứ tự đứng đầu để trang xếp đúng thứ tự chương và hai chương trùng tên không lẫn vào nhau; mục lục của trình đọc truyện tranh bỏ số thứ tự khi hiện tên chương). Ảnh mà máy chủ trả về là trang HTML / JSON (lỗi, captcha) thì chương đó lỗi, không lưu thành ảnh hỏng và đưa vào Tủ sách như sách thường kèm nhãn nguồn. Chương mới = dựng lại CBZ với cùng `source.id` (vị trí đọc và bookmark được giữ), chỉ tải chương chưa có. Gộp xong thì ảnh trong bộ đệm bị xoá (khỏi tốn gấp đôi chỗ); lần dựng lại sau lấy ảnh các chương cũ ra từ CBZ trước đó, sách đó đã bị xoá thì tải lại. Ảnh nằm ở tên miền không có trong `permissions` thì lỗi ghi rõ tên miền cần thêm.

### 6.3 Nguồn không cần code (`source.json`)

Nguồn đơn giản khai báo bằng URL mẫu và CSS selector, không có `main.js`. Schema: `schemas/source.schema.json`. App (lõi Rust) tự tải trang và lấy dữ liệu. Biến trong URL: `{page}`, `{query}` (đã mã hoá URL), `{id}`, `{chapterId}`. Ví dụ: `examples/nocode-source/` (truyện chữ), `examples/nocode-comic/` (truyện tranh).

**Truyện tranh (`"type": "comic"`):** `chapter` khai `images` thay cho `content`: selector của các ảnh trang, `@attr` chọn thuộc tính (mặc định `src`; trang tải lười thường dùng `img@data-src`); URL tương đối được đổi theo trang, ảnh trùng và URL không phải http(s) bị bỏ. `imageHeaders` (tuỳ chọn) là header khi tải ảnh, mặc định `Referer: <baseUrl>/` vì nhiều trang chặn ảnh không có Referer. Tên miền của máy chủ ảnh (CDN) phải có trong `permissions` (`network:<tên miền>`).

Mỗi danh sách là `{url, list, fields}`: `list` là selector của từng mục; `fields` ánh xạ trường → selector, thêm `@attr` để lấy thuộc tính (`"a@href"`), `@text` (mặc định), `@html`. URL tương đối được đổi theo trang. `id` của truyện / chương là đường dẫn tương đối của link. `hasMore` là selector của nút "trang sau": có phần tử khớp thì còn trang; **không khai `hasMore` thì coi như không còn trang nào** (nguồn có phân trang phải khai). `chapter.next` dành cho chương chia nhiều trang: app chỉ đi theo khi link vẫn thuộc chương đó (cùng đường dẫn khác query, hoặc đường dẫn nối tiếp sau `/`, `-`, `_`, như `/chuong-1/2`), nên link "chương sau" không bị nối vào.

### 6.4 `reader-extension`

| Khoá | Khai báo | Hàm export | Ghi chú |
|---|---|---|---|
| `toolbarButtons` | `[{id, title, icon?}]` | `onToolbar({id, book})` | Nút trong menu "Thêm" (···) của thanh dưới trình đọc; `icon` là ảnh PNG / WebP trong gói (không có thì dùng `icon` của manifest) |
| `selectionActions` | `[{id, title}]` | `onSelection({id, book, text, locator})` | Mục trong menu chọn chữ. `text` ≤ 2 000 ký tự |
| `panels` | `[{id, title}]` | `render`, `onEvent` với màn `panel:<id>` | Bảng chiếm 60 % dưới màn hình, trang sách vẫn thấy phía trên (chạm vào đó thì đóng); mở bằng `plugin.openScreen("panel:<id>")` từ một nút / hành động |
| `highlighters` | `[{id, title, wasm?}]` | `highlight({id, text})` → `[{start, end, style}]` | Chạy mỗi khi trang mới hiện; ngân sách 4 ms / trang (đo cả JS và WASM); cần `reader.decorate` |
| `transforms` | `[{id, title, wasm?}]` | `transform({id, text})` → `text` hoặc `[{start, end, text}]` | Biến đổi chữ khi hiển thị (không sửa file), ví dụ đổi xưng hô; độ dài có thể khác, app tự ánh xạ vị trí; ngân sách 20 ms / lần gọi; cần `reader.decorate` |
| `exporters` | `[{id, title, mimeType}]` | `exportBook({id, book})` → `{fileName, data}` | Mục trong "Xuất…"; app gọi `files.save` thay plugin |
| `importers` | `[{id, title, mimeTypes}]` | `importFile({id, handle})` → `{fileName, text}` hoặc `{fileName, bytes, format}` | Mục "Nhập bằng …" khi thêm sách |
| `translators` (≤ 4) | `[{id, title, from?, to?, maxChars?}]` | `translate({id, text, from, to})` → chuỗi, cùng số dòng | Dịch online trong "Từ điển" của truyện |

`style` của highlight: `{"color": "yellow"|"green"|"blue"|"pink"|"purple", "underline"?: true}`. Plugin không đặt mã màu tuỳ ý (để luôn đọc được trên cả năm màu nền).

Người dùng bật / tắt từng `highlighter` và `transform` trong "Chữ & trang" ("Móc của plugin"); móc mới cài mặc định bật (quyền đã được hỏi lúc cài).

**Đã chạy trong app (TP.16):**
- **`highlighters`** (sách TXT và EPUB): app gọi `highlight({id, text})` với chữ của trang đang hiện (EPUB: các đoạn của trang, mỗi đoạn một dòng, như `reader.text`) mỗi khi trang đổi (chờ 150 ms sau lần lật cuối), tối đa 4 ms CPU mỗi lần; mốc ngoài chữ, quá 500 mốc, hay trả không phải mảng đều là lỗi. Mốc vẽ như highlight (màu theo chủ đề trang, không lưu); `style.underline` vẽ thành gạch dưới chữ thay cho nền. Mốc có `note` có thêm một chấm nhỏ cuối chữ, chạm vào thì hiện ghi chú; mốc không có `note` không nhận chạm (chạm vẫn lật trang / mở menu như thường). Quá ngân sách / lỗi **3 lần trong 1 phút** thì móc đó tự tắt, hiện lý do ở "Móc của plugin" và người dùng bật lại ở đó.
- **`exporters`** (mọi định dạng): mục "Xuất: …" ở menu "Thêm" của thanh dưới. App gọi `exportBook({id, book, highlights, bookmarks})`: `highlights` là `[{text, color, note?, chapter?, locator, createdAt}]` và `bookmarks` là `[{chapter?, locator, createdAt}]` của sách đang mở (plugin không cần quyền đọc sách), trả `{fileName, data}` (`data` là chuỗi UTF-8 hoặc `Uint8Array`, ≤ 20 MB); rồi **app** mở bộ chọn nơi lưu của hệ thống với `mimeType` đã khai.
- **`importers`** (không cần sách đang mở): mục "Nhập bằng …" ở nút "+" của Tủ sách. Người dùng chọn file (theo `mimeTypes`), plugin nhận **tay cầm** của file đó trong `importFile({id, handle})` (đọc bằng `files.read`, cần quyền này; tay cầm bị thu hồi ngay khi xong), trả `{fileName, text}` (thành TXT) hoặc `{fileName, bytes, format: "txt" | "epub" | "cbz"}`; sách vào Tủ sách như `library.add` (≤ 1 GB), phần mở rộng tên file theo `format`.
- **`translators`** (dịch online): một lựa chọn trong "Cách dịch chương" ở màn Từ điển của từng truyện, bên cạnh VietPhrase trên máy. Chọn nó luôn hiện hộp báo chữ của chương sẽ được gửi tới các tên miền trong `network:` của plugin; chỉ truyện đó dùng plugin, hồ sơ "chung" không bao giờ dịch online. App gọi `translate({id, text, from: "zh", to: "vi"})` với các đoạn nối bằng `\n`, mỗi lần tối đa `maxChars` ký tự (100–20000, mặc định 3000; đoạn dài hơn được cắt ở cuối câu); trả chuỗi (hoặc mảng chuỗi, nối bằng `\n`) **cùng số dòng**, khác số dòng thì app gửi lại từng đoạn một. Dùng cho đọc theo chương, song ngữ và Đọc to (một lần gọi cho mỗi lô câu); bản dịch chương lưu trên máy theo plugin + phiên bản + chữ gốc. Tra từ khi chạm và bản dịch trong trang chỉ dùng VietPhrase. Không có ngân sách CPU riêng (chạy như `callExport`); lỗi hiện dưới chương kèm nút "Dịch lại".
- **`transforms`** (sách TXT và EPUB, chế độ đọc): trước khi dàn trang một đoạn sách (TXT: một chunk, khoảng 16 KB, vài trang; EPUB: các đoạn của một chương, mỗi lần gọi khoảng 16 KB), app gọi `transform({id, text})` với các đoạn văn của nó nối bằng `\n`, tối đa **20 ms CPU** mỗi lần gọi. Plugin trả về:
  - **chuỗi** đã đổi, **cùng số dòng** (khác số dòng là lỗi): app so với chữ gốc từng dòng, nới mỗi chỗ khác ra cho trọn từ ("huynh" → "anh" là cả từ, không phải "huy" → "a"), rồi vẽ chữ mới đè lên chữ cũ; hoặc
  - **mảng** `[{start, end, text}]` với offset (UTF-16) trong `text` đã nhận: mỗi mục nằm trong một dòng, không chồng lên nhau, `text` không có xuống dòng; sai là lỗi.

  EPUB: app đổi chữ ngay trong HTML của chương lúc trang được nạp (đoạn bị thay vẫn nằm trong trang nhưng ẩn, chữ mới vẽ bằng CSS), nên tìm kiếm, đọc to, trích đoạn và câu trích của highlight vẫn dùng chữ gốc. Bật / tắt móc thì trang được nạp lại tại chỗ đang đọc. Giới hạn: không chọn được chữ trong đoạn đã thay; một thay thế phải nằm gọn trong một nút chữ (không vắt qua `<em>`…).

  Mỗi chỗ đổi dài tối đa **40 ký tự** ở cả chữ gốc lẫn chữ mới (chuỗi: chỗ dài hơn được bỏ qua, hiện chữ gốc; mảng: là lỗi). Chỗ đổi được vẽ như một khối liền (không xuống dòng giữa khối), cùng chiều cao dòng. **File sách không đổi**: vị trí đọc, highlight, tìm kiếm, `reader.text`, đọc to và sao chép vẫn dùng chữ gốc; chọn chữ trong khối đã đổi chọn cả khối. App nhớ câu trả lời của mỗi đoạn văn tới khi đổi cài đặt chữ / trang, nên plugin chỉ được gọi một lần cho mỗi đoạn sách, và một đoạn văn đã hiện thì không đổi nữa (ranh giới trang không xê dịch). Vượt ngân sách / lỗi tính như `highlighters` (3 lần trong 1 phút thì tự tắt); bật, tắt móc thì app dàn lại trang, giữ chữ đầu trang. Nhiều `transforms` cùng bật: mỗi móc chạy trên chữ gốc, chỗ chồng nhau thì móc cài trước thắng. Trong chế độ sửa (T7.6) chữ hiện là chữ gốc. Mẫu: `examples/xung-ho`.
- **`wasm` của móc** (`highlighters[].wasm`, `transforms[].wasm`): app nạp module đó vào ngữ cảnh của plugin **trước** lần gọi móc, ngoài ngân sách 4 ms / 20 ms (biên dịch module tốn hơn nhiều lần so với một lần chạy); trong móc, `await kmedia.wasm.load("<cùng file>")` trả ngay module đã nạp (mục 5.6). Module không nạp được (thiếu, sai định dạng, có import) thì lần gọi đó là lỗi của móc.
- **Hook tìm kiếm / xếp hạng: không có** trong v1 (chốt 2026-11-27): tìm trong sách chạy trong lõi Rust trên cả file (hàng trăm MB, xem PLAN §4.2h), không có chỗ nào để gọi JS cho từng kết quả mà vẫn giữ tốc độ; plugin muốn tìm theo cách riêng thì đọc `reader.text({scope: "chapter"})` và tô kết quả bằng `reader.decorate`. Có thể thêm sau như một điểm mở rộng mới (không tăng `apiVersion`, mục 10.1).
- **EPUB**: `highlighters`, `transforms`, `reader.text` và `reader.decorate` chưa chạy (sách EPUB hiện trong WebView của Readium, không có offset UTF-16 cho plugin); `reader.current` có.

`reader.current()` → `{bookId, title, format, locator}`; `reader.text({scope})` (`page` mặc định, `chapter` ≤ 100 000 đơn vị, `selection`) có cho sách **TXT và EPUB** (truyện tranh báo `unavailable`). EPUB: chữ là các đoạn của tài liệu đang đọc, mỗi đoạn một dòng, `page` từ đầu trang tới cuối trang, `chapter` từ đầu tài liệu; mốc được đặt theo câu trích (chữ của mốc và 64 đơn vị hai bên), nên chữ lặp lại y hệt trong cùng chương có thể bám vào chỗ khác; `reader.decorate(decorations)` đặt mốc cho đoạn chữ plugin vừa nhận từ `reader.text` (gọi `reader.text` trước, mỗi lần gọi thay mốc cũ của plugin đó; mảng rỗng là xoá).

### 6.5 `screens` và `settings`

```json
"contributes": {
  "screens": [{"id": "home", "title": "Calibre", "entry": true}],
  "settings": {
    "fields": [
      {"key": "server", "type": "server", "title": "Địa chỉ máy chủ", "placeholder": "http://192.168.1.10:8080"},
      {"key": "user", "type": "text", "title": "Tên đăng nhập"},
      {"key": "password", "type": "secret", "title": "Mật khẩu"},
      {"key": "sync", "type": "switch", "title": "Đồng bộ tiến độ", "default": true}
    ]
  }
}
```

- `screens`: màn trong khu riêng của plugin (`Route.Plugin(id, màn)`). Màn có `entry: true` là lối vào từ mục "Plugin" của Tủ sách (tối đa một). Nội dung màn do `render` dựng (mục 8). Tên màn dành riêng: `settings` (trang cài đặt của plugin do app vẽ; `navigate: {screen: "settings"}` mở nó) và `panel:<id>` (panel trên trang sách); không khai báo chúng trong `screens`.
- `settings.fields`: app tự vẽ form trong trang cài đặt plugin, không cần JS. Kiểu: `text`, `secret` (lưu như `secrets`, không hiện lại), `server` (URL do người dùng nhập; đây là máy chủ duy nhất mà `network:user-host` cho phép), `switch`, `number` (`min`, `max`), `select` (`options: [{value, title}]`). Đọc bằng `plugin.settings()`; `secret` đọc bằng `secrets.get(key)`.

## 7. Phụ thuộc và cách giải

### 7.1 Khai báo

`dependencies` là `{ id: khoảng }`. Chỉ phụ thuộc vào plugin loại `library`. Khoảng (tập con của npm):

| Viết | Nghĩa |
|---|---|
| `1.2.3` | đúng bản đó |
| `^1.2.3` | `>=1.2.3 <2.0.0`; với `^0.2.3` là `>=0.2.3 <0.3.0`; `^0.0.3` là `=0.0.3` |
| `~1.2.3` | `>=1.2.3 <1.3.0` |
| `>=1.2.0 <1.5.0` | các so sánh `>`, `>=`, `<`, `<=`, `=` cách nhau bằng dấu cách, phải thoả tất cả |

Không có `||`, `*`, `x`, `latest`. Bản `-pre` chỉ khớp khi khoảng nêu đúng bản `-pre` cùng `MAJOR.MINOR.PATCH`.

### 7.2 Khe và cài song song

Khe của một bản = `(id, MAJOR)` khi `MAJOR ≥ 1`, `(id, 0.MINOR)` khi `MAJOR = 0`. Mỗi khe cài **một** bản, dùng chung cho mọi plugin cần khe đó. Hai khe khác nhau cùng `id` cài song song (`kmedia.ui.library@1`, `kmedia.ui.library@2`). Một khoảng hợp lệ luôn nằm gọn trong một khe; khoảng trải hai khe (`>=1.0.0 <3.0.0`) bị từ chối lúc kiểm manifest.

### 7.3 Giải khi cài

Đầu vào: plugin cần cài `P`, các plugin đã cài (với phụ thuộc của chúng), **các bản có thể lấy**: gói trong `deps/` của `P` cộng thư viện trong các kho đang bật (mục 11; bản từ kho được tải về lúc cài). Đầu ra: **kế hoạch** (cài mới / cập nhật / giữ nguyên từng thư viện) hoặc **lỗi**. Thuật toán (bản tham chiếu: `conformance/resolve.py`):

1. Hàng đợi bắt đầu bằng các phụ thuộc của `P`. Lấy từng yêu cầu `(id, khoảng, người cần)`.
2. Khe = khe của khoảng. Ràng buộc của khe = mọi khoảng mà plugin đã cài (trừ bản cũ của chính `P` nếu đang cập nhật `P`) và các gói trong kế hoạch đặt lên khe đó, cộng khoảng mới.
3. Nếu khe đã chọn trong kế hoạch: bản đã chọn phải thoả khoảng mới, không thì lỗi `conflict`.
4. Nếu khe đã có bản cài và bản đó thoả mọi ràng buộc của khe: **giữ** (không đổi gì, kể cả khi `deps/` có bản mới hơn).
5. Không thì chọn trong các bản có thể lấy bản **cao nhất** cùng khe thoả mọi ràng buộc và **không thấp hơn** bản đã cài: cài mới hoặc **cập nhật** (cập nhật cần người dùng đồng ý trên màn xác nhận, kèm danh sách plugin đang dùng nó). Đưa các phụ thuộc của bản chọn vào hàng đợi. Khi cập nhật, ràng buộc do bản cũ của thư viện đó đặt lên khe khác được bỏ.
6. Không có bản nào: lỗi `missing` nếu khe không có bản nào ở đâu cả; lỗi `conflict` nếu có bản nhưng không thoả (nêu plugin nào ràng buộc gì).
7. Phụ thuộc vòng (thư viện cần lại chính nó qua chuỗi) là lỗi `cycle`. Sâu quá 8 bậc hoặc quá 32 thư viện trong một lần cài là lỗi `too_many`.

Cài **tất cả hoặc không gì cả**: kiểm chữ ký và nạp thử mọi gói trong kế hoạch trước, rồi mới ghi.

Plugin cài lại cùng `id`: cùng khoá ký (mục 9), `version` mới hơn hoặc bằng (bằng: cài lại); thấp hơn thì hỏi "Hạ phiên bản?" (chế độ nhà phát triển mới cho). `P` cũng có thể là thư viện (người dùng cài trực tiếp): khi đó nó được đánh dấu **cài tay**.

### 7.4 Gỡ và cập nhật về sau

- Gỡ một thư viện còn plugin dùng: báo tên các plugin đó; người dùng phải gỡ chúng trước (hoặc gỡ cùng lúc).
- Gỡ plugin: các thư viện **mồ côi** (không còn ai cần, không cài tay) bị gỡ theo.
- Cập nhật thư viện mà bản mới không thoả khoảng của một plugin đang dùng: không được (đó là khe khác thì cài song song).
- Thiếu phụ thuộc (gói thư viện bị hỏng / xoá): plugin bị tắt, trang plugin có nút "Cài phần còn thiếu" (lấy từ kho, hoặc chọn file).

### 7.5 Nạp module

Trong ngữ cảnh của plugin `P`, `import "x.y"` nạp `exports["."]` của bản thư viện `x.y` mà kế hoạch đã chọn cho khe ứng với khoảng `P` khai báo; `import "x.y/grid"` nạp `exports["./grid"]`. Thư viện nhập thư viện khác theo `dependencies` của chính nó. Mỗi ngữ cảnh nạp mỗi module một lần. Thư viện không thấy `storage`, `secrets`, cài đặt của riêng nó: mọi lời gọi API là của `P`.

## 8. Giao diện (component)

Màn và panel của plugin là cây JSON do hàm export `render({screen, params, state})` trả về; schema: `schemas/ui.schema.json`. App vẽ bằng Compose, theo theme và cỡ chữ của app; plugin không đặt nền, phông hay mã màu, chỉ chọn `tone` (`primary`, `secondary`, `error`, `neutral`). Cây sai schema thì app hiện trạng thái lỗi của màn, không crash.

Mỗi nút có `type` và `id` tuỳ chọn (cần cho nút có sự kiện và ô nhập). Component v1:

| `type` | Thuộc tính chính | Sự kiện |
|---|---|---|
| `column`, `row` | `children`, `gap` (0–32), `padding` (0–32), `align` | — |
| `text` | `text`, `style` (`title`, `body`, `caption`, `label`), `tone`, `maxLines` | — |
| `image` | `url` (qua quyền mạng của plugin) hoặc `asset`, `aspect`, `description` | `tap` |
| `button` | `text`, `variant` (`filled`, `outlined`, `text`), `icon?`, `enabled` | `tap` |
| `textField` | `label`, `value`, `placeholder`, `secret`, `singleLine` | `change` (`{value}`), `submit` |
| `switch` | `label`, `checked` | `change` (`{checked}`) |
| `slider` | `label`, `value`, `min`, `max`, `step` | `change` (`{value}`) |
| `list` | `items: [{id, title, subtitle?, image?, trailing?}]`, `more?` (còn trang); app vẽ danh sách cuộn lazy | `tap` (`{itemId}`), `more` |
| `imageGrid` | `items: [{id, title, image, subtitle?, progress?}]`, `columns` (2–6), `adaptive?`, `minCellWidth?`, `more?`; lưới lazy, tuỳ chọn tự đổi số cột theo chiều rộng | `tap` (`{itemId}`), `more` |
| `card` | `title?`, `children` | `tap` |
| `tabs` | `tabs: [{id, title}]`, `selected`, `children` (nội dung tab đang chọn) | `select` (`{tabId}`) |
| `progress` | `value?` (0–1, không có thì quay vòng), `label?` | — |
| `status` | `kind` (`empty`, `error`, `loading`), `title`, `text?`, `action?` (`{id, text}`) | `tap` của `action` |
| `divider`, `spacer` | `size` | — |
| `section` | `title`, `subtitle?`, `children`, `action?: {id, text}` | `tap` của `action` |
| `shelf` | `title?`, `items`, `itemWidth?`, `more?`; hàng cuộn ngang lazy | `tap` (`{itemId}`), `more` |
| `chip` | `label`, `kind` (`assist`, `filter`), `selected?`, `enabled?`, `icon?` | `tap` hoặc `select` (`{selected}`) |
| `itemCard` | `item: {id, title, subtitle?, image?, trailing?, progress?}` | `tap` (`{itemId}`) |

Cây vượt hạn mức của app (≤ 1 MB, sâu ≤ 24 tầng, ≤ 5 000 nút + mục danh sách) cũng bị coi là sai. Sự kiện đi về JS qua `onEvent({screen, params, id, event, value, state})` (`params` là của màn đang mở, như `render` nhận). Hàm trả về `{state?, navigate?: {screen, params}, back?: true, toast?: string}`; app gọi `render` lại với `state` mới. `state` là JSON ≤ 256 KB, app giữ qua xoay màn hình. `ui.column(...)`, `ui.text(...)`… trong `kmedia.d.ts` chỉ là hàm tạo đối tượng tiện tay.

Khuôn màn dùng chung (màn duyệt có tìm / lọc / lưới hoặc danh sách / tải thêm, chi tiết sách, trạng thái trống / lỗi, màn "chưa có máy chủ"…) nằm trong plugin thư viện chính thức `kmedia.ui.library`, không nằm trong app: mã nguồn và cách dùng ở `libraries/kmedia.ui.library/` (README), kiểu ở `types/kmedia.ui.library.d.ts`. Form cài đặt (máy chủ, tài khoản, mật khẩu) do app vẽ từ manifest (mục 6.5).

## 9. Chữ ký

`signature.json` ở gốc gói:

```json
{"algorithm": "ed25519", "publicKey": "<base64, 32 byte>", "signature": "<base64, 64 byte>"}
```

Nội dung được ký là **bảng băm** dựng như sau: với mọi mục file trong zip (mục thư mục không tính) trừ `signature.json` và trừ mọi thứ dưới `deps/`, một dòng `<sha256 hex chữ thường> <đường dẫn>\n` (hai dấu cách), sắp theo đường dẫn tăng dần theo byte UTF-8. Chữ ký = Ed25519(khoá bí mật, bảng băm UTF-8). Mỗi gói trong `deps/` có chữ ký riêng của tác giả thư viện.

Khoá: dấu vân tay = 16 ký tự hex đầu của SHA-256(publicKey). App **nhớ khoá lần đầu** cài mỗi `id`; bản sau phải cùng khoá, khác khoá thì từ chối (người dùng phải gỡ trước, kèm cảnh báo). Gói chưa ký chỉ cài ở chế độ nhà phát triển và mang nhãn "Chưa ký". `kmplug sign` tạo chữ ký; `kmplug keygen` tạo khoá.

## 10. Phiên bản, giới hạn, an toàn

### 10.1 Phiên bản API

`apiVersion` là số nguyên; bản đặc tả này là `1`. App chạy plugin có `apiVersion` bằng bản hiện tại hoặc bản trước đó; cũ hơn thì tắt kèm lời "Plugin cần cập nhật", mới hơn thì "Cần cập nhật KMedia". Thêm API, component, điểm mở rộng hay trường tuỳ chọn **không** tăng `apiVersion`; đổi hoặc bỏ thì tăng. Mỗi điểm mở rộng và component có test hợp đồng trong app.

### 10.2 Giới hạn

| Thứ | Giới hạn | Vượt thì |
|---|---|---|
| CPU mỗi lần gọi hàm export (không tính lúc chờ API) | 2 s; `highlight` 4 ms / trang; `transform` 20 ms / lần gọi (một đoạn sách, khoảng 16 KB) | Ngắt, lỗi `timeout` |
| Bộ nhớ mỗi ngữ cảnh | 32 MB JS + 64 MB WASM | Ngắt, lỗi `quota` |
| Tổng thời gian mỗi lần gọi (kể cả chờ app, mạng) | 2 phút; lúc người dùng đang ở bộ chọn file (`files.pick` / `files.save`) hay hộp `ui.confirm` không tính (tối đa 15 phút) | Ngắt, lỗi `timeout` |
| Mỗi lần `runJob` | 60 s CPU, 5 phút tổng; chạy trong ngữ cảnh riêng, không bắt màn hình của plugin phải chờ | Ngắt |
| `storage` | 5 MB | `quota` |
| Mạng | mục 5.5 | `quota` |
| Thông báo | 10 / giờ | `quota` |
| Lỗi lặp lại | 5 lỗi liên tiếp, hoặc móc vượt ngân sách 3 lần trong 1 phút | Tạm tắt plugin (hoặc móc đó), báo người dùng, bật lại ở trang plugin |

### 10.3 An toàn

- App không bao giờ tự gửi dữ liệu đọc, thư viện, ghi chú ra ngoài; plugin chỉ thấy những gì quyền cho phép và người dùng đã duyệt.
- App không kèm sẵn nguồn truyện nào. Người dùng tự cài plugin nguồn và tự chịu trách nhiệm về bản quyền của trang họ dùng.
- Plugin lỗi không làm treo hay crash app: mỗi lời gọi chạy ngoài luồng chính, có giới hạn, lỗi được bắt.
- Không cài plugin nào thì app như cũ, engine không khởi tạo.

## 11. Kho plugin

Kho chỉ là **danh sách**: mô tả plugin và link tải. File `.kmplug` nằm ở chỗ tác giả tự chọn (GitHub / Codeberg Releases, trang riêng). Kho không chứa file, không chứa dữ liệu của người dùng. Cài từ file trên máy (mục 2) vẫn luôn dùng được, có kho hay không.

### 11.1 `index.json`

Schema: `schemas/index.schema.json`; ví dụ: `examples/index/index.json`. Phục vụ qua `https`, ≤ 5 MB, ≤ 5 000 plugin.

```json
{
  "format": "kmplug-index",
  "version": 1,
  "name": "Kho KMedia",
  "updated": "2026-11-25T08:00:00Z",
  "plugins": [
    {
      "id": "kmedia.calibre",
      "name": "Calibre (mẫu)",
      "kind": "library-source",
      "author": "KMedia",
      "description": "Duyệt và tải sách từ máy chủ Calibre.",
      "key": "3f2a9c0d11e4b7a8",
      "versions": [
        {
          "version": "1.0.0",
          "apiVersion": 1,
          "url": "https://github.com/example/calibre/releases/download/v1.0.0/calibre-1.0.0.kmplug",
          "sha256": "<64 hex>",
          "size": 18342,
          "permissions": ["network:user-host", "library.import"],
          "dependencies": {"kmedia.ui.library": "^1.0.0"},
          "released": "2026-11-25"
        }
      ]
    }
  ]
}
```

Mỗi plugin: `id`, `name`, `kind`, `author`, `description`, `key` (dấu vân tay khoá ký, mục 9), tuỳ chọn `icon` (URL `https`), `homepage`, `languages`, `nsfw`, `revoked`; `versions` mới nhất trước. Mỗi phiên bản: `version`, `apiVersion`, `url` (`https`), `sha256`, `size`, `permissions`, `dependencies` (chép đúng từ manifest), `released`, tuỳ chọn `revoked`.

### 11.2 Tải và kiểm

App tải gói từ `url` (theo chuyển hướng, chỉ `https`), rồi **từ chối** nếu một điều sai:

1. Dung lượng khác `size`, hoặc SHA-256 khác `sha256`. Đây là chốt chặn chính: tác giả thay file ở cùng URL, hay tài khoản lưu file bị chiếm, đều bị phát hiện.
2. `id`, `version`, `kind`, `permissions`, `dependencies` trong `manifest.json` khác bản ghi trong kho.
3. Chữ ký sai, hoặc dấu vân tay khoá khác `key`. Gói từ kho **phải** có chữ ký. Luật nhớ khoá của mục 9 vẫn áp dụng.

URL không tải được thì báo "Không tải được, có thể tác giả đã gỡ file"; plugin đã cài không bị ảnh hưởng.

Chế độ nhà phát triển: app nhận thêm kho và link gói dạng `http://localhost`, `http://127.0.0.1`, `http://10.0.2.2` (máy của người viết plugin, qua `kmplug serve` hay `adb reverse`); chỉ bản debug của app mở http tới các địa chỉ đó. Ngoài chế độ này, mọi link phải là `https`.

### 11.3 Nhiều kho

- App có sẵn kho chính thức. Người dùng thêm kho khác bằng URL `index.json` (`https`); app hiện tên kho, số plugin và lời cảnh báo rằng plugin trong kho đó do người khác duyệt. Bật / tắt / xoá kho trong trang "Kho plugin".
- Kho chính thức chỉ nhận nguồn thư viện, mở rộng trình đọc và thư viện; **không nhận nguồn nội dung** (truyện online). Nguồn nội dung nằm ở kho do người khác lập; app không kèm sẵn nguồn nào (mục 10.3).
- Cùng `id` ở hai kho: cùng `key` thì coi là một plugin (lấy bản cao hơn); khác `key` thì hiện cả hai, ghi rõ kho, người dùng chọn. Plugin đã cài nhớ kho nó đến từ đó và chỉ cập nhật từ kho đó (hoặc từ file).
- Kho có thể ký danh sách: `index.json.sig` cạnh `index.json`, cùng dạng `signature.json` (mục 9) nhưng nội dung được ký là nguyên các byte của `index.json`. Khi thêm kho, app nhớ khoá của kho (nếu có); về sau chữ ký sai thì không dùng bản danh sách đó. Kho chính thức luôn ký.

### 11.4 Riêng tư

- App chỉ tải `index.json` **nguyên cả file**, khi người dùng mở "Kho plugin" hoặc bấm "Kiểm tra cập nhật", và (nếu người dùng bật, mặc định tắt) mỗi tuần một lần. Việc so phiên bản làm trên máy, nên kho không biết máy đã cài plugin nào.
- Lần tải gói là yêu cầu duy nhất nói lên plugin nào được cài, và nó đi tới chỗ lưu file của tác giả. App không gửi gì khác (không mã máy, không danh sách plugin, không thống kê dùng).

### 11.5 Thu hồi

`revoked: {"reason": "…"}` trên plugin (mọi bản) hoặc trên một phiên bản. Lần tải danh sách sau, app **tắt** bản đã cài bị thu hồi, hiện lý do, cho người dùng gỡ hoặc cập nhật lên bản không bị thu hồi; bản bị thu hồi không cài được nữa. Thu hồi chỉ có hiệu lực với plugin cài từ kho đó.

### 11.6 Gửi plugin vào kho chính thức

Kho chính thức là một repo công khai; trang của nó (GitHub Pages) phục vụ `index.json`. Tác giả gửi Pull Request chỉ thêm / sửa **metadata và URL**: một file `plugins/<id>.json` dạng `{"id", "icon"?, "homepage"?, "languages"?, "nsfw"?, "revoked"?, "versions": [{"url", "released"?, "revoked"?}]}`; tên, loại, tác giả, mô tả, khoá, quyền, phụ thuộc, `apiVersion`, `sha256`, `size` đều lấy từ chính gói. CI chạy `kmplug index <repo> --official [--key <khoá kho>]`: tải từng gói, kiểm như app (mục 2, 3, 9; gói phải có chữ ký, mọi phiên bản cùng khoá và cùng loại), từ chối nguồn nội dung, xếp phiên bản mới nhất trước, ghi `site/index.json` và (có khoá) `site/index.json.sig`. Mỗi URL đã có trong `index.json` đang đăng bị **ghim** bằng `sha256` của nó: file sau một URL đã đăng mà đổi thì CI dừng. Người duyệt chỉ cần đọc PR. Khung repo: `plugin-repo/` trong repo app. Về sau nếu cần (form đăng, tìm kiếm, báo cáo vi phạm), một server nhỏ vẫn xuất ra đúng định dạng này, app không phải đổi.


### image.compose (TV.3, apiVersion 1)

API mới là bổ sung tương thích; không tăng apiVersion. Import `image` từ `kmedia`.
`await image.compose({width, height, format: "jpeg"|"webp", quality, parts})` trả `{handle}`.
Mỗi part gồm `{src, sx, sy, sw, sh, dx, dy, dw, dh, rotate?}`: crop hình chữ nhật nguồn,
xoay **theo chiều kim đồng hồ** 0/90/180/270 độ rồi co giãn nearest-neighbour tới hình chữ nhật đích.
Mảnh sau ghi đè mảnh trước; nền và alpha nguồn được làm phẳng lên trắng. Mọi tọa độ là số nguyên
không âm; chiều rộng/cao phải dương, các hình chữ nhật phải nằm trọn trong ảnh. Không tự cắt phần vượt biên.

Nguồn là URL HTTPS, Uint8Array, hoặc object `{handle}` của ảnh ghép/file người dùng đã cấp.
URL đi qua đúng http.fetch: quyền network của plugin (kể cả khi chuyển hướng), cookie,
User-Agent, timeout, giới hạn tốc độ. Đọc file handle cần files.read và quyền sở hữu handle;
ảnh ghép và bytes không cần quyền mới. Không nhận đường dẫn, file://, content:// hay URL dữ liệu.
Ảnh đầu vào hỗ trợ JPEG/PNG/WebP. quality là số nguyên 1–100 (mặc định 90) cho JPEG;
WebP luôn lossless và bỏ qua quality sau khi kiểm kiểu/miền giá trị. Trang truyện tranh
dạng ảnh chụp/tô màu nên dùng `"jpeg"`: WebP lossless của trang lớn dễ vượt giới hạn 20 MiB kết quả.

Giới hạn: width ≤4096, height ≤16384, canvas và mỗi ảnh nguồn ≤16×1024² pixel;
≤32 nguồn khác nhau, ≤1024 mảnh, tổng pixel nguồn ≤64×1024², tổng pixel vẽ và tổng
pixel giải mã (tính lại khi đổi nguồn) mỗi loại ≤64×1024². Tổng bytes nguồn và bytes
kết quả mỗi loại ≤20 MiB. Decoder có ngân sách 96 MiB best effort cho bộ nhớ tạm;
không coi đó là giới hạn cứng RSS của toàn tiến trình. Ảnh nguồn của các plugin tải song song;
chỉ bước ghép trong Rust được xếp hàng. Kotlin chạy IO và Rust dùng pool chung; không giải mã trên main thread.

Kết quả nằm trong **cache tạm riêng của app**, không giữ bitmap trong RAM và không nằm trong backup.
Handle ngẫu nhiên, chỉ plugin tạo nó đọc được, hết hạn sau 10 phút hoặc khi tiến trình kết thúc;
cache ≤128 MiB tổng cộng và ≤256 handle/plugin (đủ cho một chương dài; app giải phóng
mỗi handle ngay sau khi chép vào cache chương), dọn file hết hạn/orphan khi truy cập tiếp.
Dùng `files.release(handle)` để giải phóng sớm (không cần files.read).
Chương truyện tranh trả `{images: [{handle}]}`; app chép ngay vào cache chương/CBZ để đọc lâu dài.
UI trả `{type:"image", handle, aspect:1}` (chỉ một trong url/asset/handle).
Hết hạn/khác plugin → permission_denied; lỗi hình học/codec → invalid;
quota tiền kiểm → quota (quota phát hiện bên codec/Rust hiện trả invalid).

Ví dụ tự tạo, không chứa nguồn truyện thật: `examples/image-compose`.
