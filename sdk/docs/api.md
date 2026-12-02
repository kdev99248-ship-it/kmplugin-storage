# API

Định nghĩa đầy đủ từng hàm và kiểu: [`../types/kmedia.d.ts`](../types/kmedia.d.ts). Trang này nói cách dùng; bảng quyền ở [Quyền](permissions.md).

## Ngữ cảnh và module

Plugin là **ES module** chạy trên QuickJS (ES2023), mỗi plugin một máy ảo riêng. Không có DOM, `window`, `fetch` toàn cục hay `setTimeout` thật; có `console.log/warn/error`, `atob/btoa`, `TextEncoder/TextDecoder` (UTF-8), `URL`, `URLSearchParams`, `structuredClone`, `kmedia.sleep(ms)` (≤ 30 s).

```js
import { http, html, storage, plugin, ui } from "kmedia";   // hoặc globalThis.kmedia

export async function onSelection({ id, text }) {
  const { server } = await plugin.settings();
  const r = await http.fetch(server + "/api?q=" + encodeURIComponent(text), { responseType: "json" });
  await storage.set("last", text);
  await ui.toast(String(r.body.title));
}
```

- `import "./util.js"` (tương đối) trong gói; `import "kmedia.ui.library"` cho thư viện đã khai trong `dependencies`.
- Mọi API là `async` trừ `log`, `ui.*`, `html.*`.
- App gọi các hàm bạn **export**; tham số và giá trị trả về là dữ liệu JSON thuần (không hàm, không vòng).
- Engine chỉ khởi tạo khi plugin được dùng lần đầu và có thể giải phóng khi rảnh: **đừng giữ trạng thái trong biến toàn cục**, dùng `storage`.

## Lỗi

API ném `KMediaError` có `code`:

| `code` | Khi nào |
|---|---|
| `permission_denied` | thiếu quyền, hoặc người dùng đã thu hồi |
| `host_not_allowed` | tên miền không khai báo, hoặc chuyển hướng ra ngoài |
| `network` | lỗi mạng, DNS, TLS |
| `http` | mã ≥ 400 khi gọi với `throwOnError: true` (có `status`) |
| `timeout` | hết thời gian |
| `quota` | vượt hạn mức |
| `cancelled` | người dùng huỷ (đóng bộ chọn file, thoát màn) |
| `invalid` | tham số sai |
| `unavailable` | API có nhưng máy này không làm được (không có giọng đọc, sách không phải TXT…) |

```js
try { await files.pick({ mimeTypes: ["text/html"] }); }
catch (e) { if (e.code === "cancelled") return; throw e; }
```

Ném lỗi khác ra khỏi hàm export thì app hiện lỗi chung và ghi log; lỗi lặp lại thì app tạm tắt plugin ([Bảo mật](security.md)).

## http, html

`http.fetch(url, {method, headers, body, timeoutMs, responseType: "text"|"json"|"bytes", throwOnError, cache})` → `{status, headers, url, body}`. Theo quyền tên miền (`network:…`), chỉ `https` (trừ máy chủ người dùng nhập, cho `http`), cookie riêng từng plugin, ≤ 60 yêu cầu/phút, ≤ 4 cùng lúc, thân ≤ 20 MB, mặc định hết giờ 30 s. Chuyển hướng ra tên miền không khai báo bị chặn (`host_not_allowed`).

`html` phân tích trang trong Rust (CSS selector cấp 3), đồng bộ:

```js
const doc = html.parse(r.body, r.url);
for (const el of html.select(doc, "ul.chapters li a")) {
  console.log(el.text, el.absUrl("href"));
}
const title = html.selectOne(doc, "h1")?.text;
```

Phần tử có `text`, `html`, `attr(name)`, `select(css)`. `text` đã gộp khoảng trắng và bỏ chữ trong `script`/`style`.

## Browser, XPath và ghép ảnh

`html.Element` có thêm `innerHtml`, `remove()` và `selectXpath(expression)`.
XPath chỉ trả phần tử; có giới hạn cây/biểu thức và không nhận đường dẫn trong
predicate. Đặc tả và hạn mức: [spec mục 5.5a](../spec.md#55a-phiên-web-htmlxpath-và-ghép-ảnh).

`await web.open(url, {timeout})` hoặc `web.loadHtml(html, {baseUrl, timeout})`
trả phiên riêng của plugin, có `eval`, `html`, chờ URL/phần tử, chặn tài nguyên,
cookie và `close`. Cần cả quyền `web.session:<miền>` và `network` cho mỗi miền.
Dùng `try/finally` để đóng; một phiên/plugin, tối đa 120 giây. Host hiện nhận GET
và cần WebView hỗ trợ nhiều profile. Màn captcha thủ công chưa triển khai.

`await image.info(src)` đọc kích thước PNG/JPEG/WebP; `await image.compose({width,
height,parts,format:"jpeg",output:"dataUri"})` ghép các vùng nguồn/đích và trả JPEG data URI.
Nguồn là data URI hoặc URL theo quyền mạng. Lõi Rust thực hiện ngoài main thread,
giới hạn cạnh 8.192 pixel, canvas + nguồn đang giải mã 16 triệu pixel, 1.024 vùng.

Khi chuyển script vBook, dùng thư viện
[`kmedia.compat.vbook`](../libraries/kmedia.compat.vbook/README.md) và
[khai báo kiểu](../types/kmedia.compat.vbook.d.ts). Từ 2.0 thư viện chạy
script vBook nguyên trạng, đồng bộ (`kmedia.sync`); thường chỉ cần nhập
`plugin.zip` qua "Cài từ file/link", xem [Nhập extension vBook](vbook.md).

## storage, secrets

`storage.get/set/remove/keys`: giá trị JSON, ≤ 5 MB mỗi plugin, giữ qua cập nhật, mất khi gỡ. `secrets.get/set`: chuỗi bí mật (mật khẩu, token) mã hoá bằng Android Keystore, không đi theo bản sao lưu. Trường `type: "secret"` trong `settings.fields` cũng lưu ở đây; đọc bằng `secrets.get(key)`. `plugin.settings()` trả các giá trị khác của form cài đặt; `plugin.info()` trả `{id, version, apiVersion, appVersion}`.

## files

Bộ chọn file của hệ thống (SAF), không cần quyền Android:

```js
// trong onEvent của một nút: pick/save chỉ gọi được ngay sau khi người dùng bấm
const f = await files.pick({ mimeTypes: ["text/html"] });   // quyền files.read
const text = await files.read(f.handle, { as: "text" });    // ≤ 20 MB
await storage.set("last-file", f.handle);                   // tay cầm sống lâu dài
await files.save({ name: "ghi-chu.md", mimeType: "text/markdown", data: text });  // quyền files.write
```

`pick`/`save` chỉ gọi được từ màn của plugin, ngay sau khi người dùng bấm (không phải khi gõ chữ hay kéo thanh trượt), mỗi lần bấm một bộ chọn. Tay cầm sống tới khi `files.release(handle)`, người dùng thu hồi ở trang plugin, hoặc gỡ plugin.

## library, reader

- `library.books({query, limit, offset})`, `library.book(id)` (quyền `library.read`; không có chữ của sách). `library.add({url|handle, headers, fileName, source: {id, url}})` (quyền `library.import`): app tải hoặc chép file, tính `BookId`, thêm vào Tủ sách kèm nhãn nguồn; chỉ TXT và EPUB (theo đuôi `fileName`).
- `reader.current()` → `{bookId, title, format, locator}`. `reader.text({scope: "page"|"chapter"|"selection"})` (quyền `reader.text`) và `reader.decorate([{start, end, style, note}])` (quyền `reader.decorate`) cho sách **TXT và EPUB** (EPUB: mỗi đoạn một dòng, mốc đặt theo câu trích; xem spec §5.3). Offset là đơn vị UTF-16 tính từ đầu chuỗi `reader.text` vừa trả, giống chuỗi JavaScript. `locator` là chuỗi của app: cất và trả lại nguyên vẹn, đừng tự dựng.
- `style` của highlight: `{"color": "yellow"|"green"|"blue"|"pink"|"purple"}`; không đặt mã màu tuỳ ý.

## media, notify, jobs

- `media.play({url|handle, title, artist?, headers?})` (quyền `media`) phát luồng âm thanh nền qua trình phát của app; một luồng mỗi lúc; đọc to bắt đầu thì luồng dừng. `pause/resume/stop/state`, `seek(ms)`, danh sách phát `play({items, index?})` với `next()` / `previous()`, `artwork` (app tự tải bằng quyền mạng của plugin), nghe tiếp từ chỗ cũ khi không truyền `startMs`. `reader.speak(text, {voice, rate})` (quyền `speech`) đọc bằng giọng của app.
- `notify.show({title, text, screen?, params?})` (quyền `notify`, ≤ 10 lần/giờ).
- `jobs.schedule(id, {everyHours, requiresNetwork, requiresCharging})` (quyền `jobs`; `everyHours` nguyên 6–720; `id` phải có trong `contributes.jobs`). Khi đến giờ app gọi hàm export `runJob(id)` (60 s CPU, 5 phút tổng). Lỗi 3 lần liền thì việc **tạm dừng** và chỉ người dùng cho chạy tiếp.

## wasm

```js
const mod = await kmedia.wasm.load("filters.wasm");   // file trong gói
const out = mod.exports.score(12, 34);                // chỉ số: i32 i64 f32 f64
const bytes = mod.memory.read(ptr, len);
```

Chạy trên `wasmi` (thông dịch), không có WASI; bộ nhớ ≤ 64 MB, mỗi lần gọi có hạn mức lệnh. Nạp lại cùng file trả về **cùng module** (bộ nhớ và biến toàn cục giữ nguyên) tới khi plugin được nạp lại; móc khai `wasm` thì app nạp sẵn module trước khi gọi móc. **Bản v1 chưa nhận module có import**: `load` từ chối với `invalid`. Dùng cho phần nặng chạy thường xuyên (xem [Bảo mật và hiệu năng](security.md)).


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
