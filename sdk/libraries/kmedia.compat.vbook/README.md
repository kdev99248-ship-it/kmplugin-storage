# `kmedia.compat.vbook` 2.2

Thư viện chạy extension vBook đã nhập vào KMedia. Người dùng không gọi trực tiếp:
bộ nhập của app (nút "Cài từ file/link" khi chọn `plugin.zip` hoặc link kho vBook)
sinh một plugin có `main.js` gọi `createVbook(...)` và đóng gói kèm thư viện này
trong `deps/`: `content-source` cho extension truyện, `reader-extension` khai
`translators` cho extension dịch. Hướng dẫn cho người dùng: [Nhập extension vBook](../../docs/vbook.md). Thư viện không có quyền riêng; mọi yêu cầu chạy bằng danh tính,
quyền, cookie, kho lưu trữ và hạn mức của **plugin đã nhập**.

## Vì sao 2.0 khác 1.0

Script vBook viết cho Rhino, **đồng bộ**: `let r = fetch(url); if (r.ok) { let doc = r.html(); }`.
Bản 1.0 trả Promise nên `r.ok` luôn `undefined` và mọi extension thật đều hỏng;
importer 1.0 còn ghép mọi file vào một module ES (strict, trùng tên khai báo),
để nguyên `load('config.js')`, và hiểu sai `home.js`/`page.js`. Bản 2.0:

- **API đồng bộ** qua `kmedia.sync` (engine): luồng của plugin chờ app trả lời;
  thời gian chờ không tính vào ngân sách CPU, chỉ tính vào thời gian của lần gọi.
  Chỉ các lệnh `http.fetch`, `storage.*`, `web.*`, `crypto.*`, `secrets.get`,
  `plugin.settings`, `sleep` được gọi đồng bộ; hộp thoại của người dùng thì không.
- **Mỗi file một phạm vi riêng, chế độ sloppy** (`new Function`), như Rhino:
  biến không khai báo, hàm cùng tên ở nhiều file đều chạy được.
- **`load('x.js')` được thay bằng nội dung file lúc nhập** (đúng cách vBook làm),
  đệ quy, mỗi file một lần mỗi script. `config` tĩnh của `plugin.json` thành `var`.
- **Hợp đồng vBook → KMedia** (`plugin-sdk/spec.md` §6.2):

| KMedia | vBook |
|---|---|
| `popular` / `latest` | tab thứ 1 / thứ 2 mà `home.js` trả `{title, input, script}` (bỏ tab `explore`; không có home thì `genre`); script của tab chạy `execute(input, token)` |
| `search` | `search.js` `execute(query, token)` |
| trang 2, 3… | `data2` là token mờ (`""` = hết). Token được nhớ trong ngữ cảnh; mất ngữ cảnh thì đi lại từ trang 1 (tối đa 30 bước) |
| `details` | `detail.js` `execute(url)`; `ongoing` → `status`, `description` + `detail` thành chữ thường |
| `chapters` | có `page.js`: lấy danh sách trang mục lục rồi chạy `toc.js` từng trang; không thì `toc.js(url)`. Bỏ mục `type: "section"`, bỏ trùng |
| `chapter` | `chap.js` `execute(url)`: truyện chữ là HTML → đoạn; `data2` là tên chương; truyện tranh là danh sách ảnh (kèm `Referer` = `source`) |

URL tương đối nối theo `host` của mục, không có thì `source`; dấu `/` cuối URL
truyền vào script bị cắt (như vBook). Mọi tham số truyền vào `execute` là chuỗi.

## API mà script thấy

`fetch` (không bao giờ ném lỗi: lỗi mạng/quyền là `ok: false`, `status: 504`,
lý do ghi log và đưa vào thông báo lỗi; gặp hạn mức 60 yêu cầu/phút thì **chờ và thử lại**
tới 65 giây thay vì lỗi; body có thể là Blob), `text(charset)`/`html(charset)` (mặc định
charset trong `Content-Type`, không có thì UTF-8; GBK, GB18030, Big5, Shift_JIS, EUC-KR,
windows-1258… giải mã trong engine bằng `kmedia.text.decode`), `Http.get/post(...).headers/queries/params/body/binary/timeout`
`.string(charset)/html(charset)/json()/blob()/response()`, `Html.parse` (kiểu Jsoup: `select`, `selectFirst`,
`text`, `html`, `outerHtml`, `attr("abs:href")`, `remove`, `first`, `last`, `get`,
`size`, `isEmpty`, `forEach`, `map`, `selectXpath`), `Response.success/error`,
`Engine.newBrowser()` (`launch`, `launchAsync`, `loadHtml`, `waitUrl` với regex,
`html`, `callJs`, `getVariable`, `putVariable`, `block`, `urls`, `setUserAgent`,
`close`; cần quyền `web.session`), `Graphics` (`createImage`, `createCanvas`,
`drawImage`, `capture` → JPEG base64), `localStorage`, `cacheStorage`, `localCookie`,
`localConfig.getItem`, `sleep`, `console`, `Log`, `UserAgent`, `Blob.fromBase64`,
`Script.execute`, `localDatabase` (đủ `list/search/get/count/upsert/upsertAll/delete/clear`,
lưu trong storage của plugin, chung hạn mức 5 MB), **`load('crypto.js')`** = crypto-js 4.2.0
nguyên bản (MIT, `crypto-js.js`, chỉ nạp khi extension dùng; ưu tiên hơn `crypto.js` của
extension như vBook), `localBook` (trả "không có sách" như script nội dung của vBook),
`Qt.translate` (trả nguyên văn; dịch bằng Dịch trong trình đọc).

## Extension dịch (từ 2.2.0)

Extension có `script.translate` được nhập thành `reader-extension` khai `translators`
(spec §6.4) thay vì nguồn truyện. `translate.js` chạy như vBook: `execute(text, from, to, apiKey)`
trả `Response.success(bản dịch)`; `data` có thể là chuỗi, object có `translateText`/`text`, hoặc
mảng dòng. `apiKey` lấy từ trường bí mật "API key" trong cài đặt plugin (để trống nếu dịch vụ
không cần). Mỗi lần gọi tối đa 3000 ký tự. Hàm khác của extension dịch (ví dụ `language`) được
báo trong `x-vbook-unsupported`. Hợp đồng này suy từ extension dịch công khai của vBook và cần
kiểm bằng một extension thật.

## Chưa hỗ trợ

- Script mã hóa (`metadata.encrypt: true`): từ chối khi nhập. vBook không công bố cách
  sinh khóa; tác giả mã hóa để giấu mã nên KMedia không dò ngược.
- `WebSocket`: ném lỗi "KMedia chưa hỗ trợ…" (cần API host mới).
- `CryptoJS.AES.encryptGcm/decryptGcm` (mở rộng riêng của vBook), `WordArray.random`
  (cần nguồn ngẫu nhiên gốc).
- Loại extension audio/video/news/forum/tts/ai, hàm `explore`, `track`, `filter`,
  `config` động, bình luận: báo trong `x-vbook-unsupported`, không có điểm mở rộng.
- `http.fetch` vẫn 60 yêu cầu/phút mỗi plugin: mục lục cần hơn ~110 trang trong một lần
  gọi (giới hạn 120 giây) vẫn hết giờ.

## Nguồn `http://`

Quyền `network:` chỉ cho https. Khi `source` hoặc script dùng `http://`, importer thêm
quyền **`network.http:<tên miền>`** (đúng tên miền đó và cặp www/không www), màn cài hiện
"Kết nối không mã hóa (http) tới …" ở mức cao.

## Nhập lại extension đã nhập bằng 1.0

Bản 1.0 đặt ID có hash (`vbook.<host>.<tên>_<8 hex>`). Cài bản nhập 2.x của cùng extension
sẽ **thay** plugin cũ đó (nó phụ thuộc `kmedia.compat.vbook` 1.x và chưa từng chạy được),
xóa dữ liệu plugin cũ, không để hai bản song song.

## Kiểm thử

Bộ test của app chạy extension tự viết theo kiểu vBook qua bộ nhập thật, trong QuickJS
với trang giả (GBK, crypto.js, localDatabase, chờ hạn mức, quyền `network.http:`), và qua
đường thật của app trên điện thoại (tải chương qua HTTPS cục bộ, lưu thành TXT). Chưa có
extension thật nào của các kho vBook công khai trong bộ test; gặp extension chạy sai, hãy
báo kèm link `plugin.zip`.
