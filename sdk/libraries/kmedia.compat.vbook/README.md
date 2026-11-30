# `kmedia.compat.vbook`

Thư viện chuyển các API vBook thường dùng sang API có quyền của KMedia, viết lại
theo hợp đồng API của [SDK KMedia](../../docs/api.md).
Thư viện không có quyền riêng; mọi yêu cầu chạy bằng danh tính, quyền, cookie,
kho lưu trữ và hạn mức của **plugin đang dùng nó**.

Thêm vào manifest của plugin gọi:

```json
"dependencies": { "kmedia.compat.vbook": "^1.0.0" },
"permissions": ["network:reader.example", "web.session:reader.example"]
```

Chỉ cần quyền `web.session` khi dùng Browser. Thư viện có manifest loại `library`,
không cần quyền. Khai báo kiểu: [kmedia.compat.vbook.d.ts](../../types/kmedia.compat.vbook.d.ts).

## HTTP và HTML

```js
import { fetch, Http, Html, Response } from "kmedia.compat.vbook";

export async function execute(query) {
  const doc = await Http.get("https://reader.example/search")
    .queries({ q: query }).headers({ Accept: "text/html" }).html();
  doc.select(".advertisement").remove();
  const items = doc.selectXpath("//main/a[@class='book']").map((link) => ({
    name: link.text(), link: link.attr("abs:href"),
  }));
  return Response.success(items, "next-page");
}
```

- `await fetch(url, options)` trả `{status, ok, headers, url, body}` và các hàm
  đồng bộ `text()`, `json()`, `html()`, `blob()`, `base64()`, `bytes()`.
  `blob()` là chuỗi base64 theo vBook; dữ liệu nhị phân được giữ nguyên.
  `text()` giải mã UTF-8; nguồn dùng mã chữ khác cần bước chuyển mã riêng.
- `Http.get/post(url)` có các bước nối `headers`, `queries`, `body`, `timeout`;
  kết thúc bằng `await response()/string()/html()/json()`. Các bước cấu hình
  đồng bộ. `queries` nhận cả mảng; `null`/`undefined` bị bỏ. Object trong `body`
  thành form URL-encoded, hoặc JSON nếu đặt `Content-Type: application/json`.
- Cookie, chuyển hướng, quyền miền, timeout và giới hạn tải giữ theo HTTP host
  của KMedia. `html()` lấy URL cuối sau chuyển hướng làm URL gốc.
- `Html.parse(source, baseUrl?)` và `select` đồng bộ. Phần tử có các **hàm**
  `text()`, `html()` (HTML bên trong), `outerHtml()`, `tagName()`, `attr()`,
  `select()`, `selectXpath()`, `remove()`. `attr("abs:href")` đổi URL tương đối;
  thuộc tính thiếu trả `""`. `remove()` sửa chính cây đang giữ.
- Kết quả chọn là mảng có thêm `get`, `first`, `last`, `size`, `text`, `html`,
  `attr`, `select`, `selectXpath`, `remove`; lấy phần tử thiếu trả `null`.
- XPath dùng cú pháp XPath 1.0, chỉ trả tập **phần tử**, hỗ trợ đường dẫn tương
  đối, thuộc tính, vị trí và hàm chuỗi. Không nhận kết quả số/chuỗi, nút thuộc
  tính/chữ, đường dẫn bên trong predicate hoặc predicate lồng nhau. Giới hạn:
  biểu thức 512 byte, 32 dấu `/`, 8 tầng ngoặc; cây 4.096 nút, sâu 128,
  dữ liệu chữ/thuộc tính 1 MiB. Cây HTML thông thường vẫn dùng hạn mức 10 MiB
  đầu vào và 64 MiB tài liệu còn giữ của engine. Lỗi cú pháp trả `invalid`,
  vượt hạn mức trả `quota`.

## Browser

```js
import { Browser } from "kmedia.compat.vbook";

const title = await Browser.withSession("https://reader.example/book", async (page) => {
  await page.waitElement("h1", 10000);
  return (await page.document()).select("h1").text();
}); // đóng cả khi callback lỗi
```

`launch` và `launchAsync` đều phải `await`; `loadHtml(html, baseUrl, timeout?)`
mở tài liệu cục bộ có URL gốc được cấp quyền. Sau khi mở, có `waitUrl` (glob
với `*`), `waitElement`, `callJs`, `getVariable` (đường dẫn biến như `state.token`),
`click`, `block`, `urls`, `setUserAgent`, `overrideCookie(url, setCookie)`,
`cookies(url)`, `html`, `document`, `sleep`, `close`. JS trong trang trả giá trị
JSON đồng bộ; Promise của trang không được tự chờ. Dùng `try/finally` hoặc
`withSession` để đóng; mở lại tự đóng phiên cũ, các lần mở/đóng đồng thời được
xếp hàng. Các thao tác khác nên gọi tuần tự.

Host Android tạo WebView khi cần, dùng profile riêng từng plugin và yêu cầu
WebView hỗ trợ `MULTI_PROFILE`; thiếu hỗ trợ trả `unavailable`. Một phiên/plugin,
tự đóng sau 120 giây; mỗi lần chờ tối đa 30 giây. Cookie được đồng bộ với HTTP
của chính plugin khi tải trang, chạy JS và đóng phiên; xoá dữ liệu/gỡ plugin
cũng xoá cookie profile. Trang và tài nguyên phải có **cả** `web.session:<miền>`
và `network:<miền>`; chuyển hướng cũng kiểm. Mọi tải đi qua HTTP host có hạn mức.
Phiên hiện hỗ trợ GET; POST dùng `fetch`/`Http.post`. Không cho file/content URL,
worker, frame, socket hoặc cửa sổ phụ. HTML/giá trị trả về tối đa hai triệu ký tự,
script tối đa 100.000 ký tự, danh sách URL tối đa 500 mục.

Đồng bộ cookie nhận cả thao tác xoá; cookie đã biết giữ nguyên phạm vi và các
thuộc tính, còn thay đổi HTTP mới hơn snapshot được ưu tiên. `CookieManager`
chỉ trả tên/giá trị: khi một tên có nhiều domain/path cùng khớp URL, host giữ
nguyên các cookie HTTP thay vì suy đoán cookie nào được JS sửa hoặc xoá. Dùng
`overrideCookie(url, setCookie)` với `Domain`/`Path` cụ thể cho trường hợp này.

Màn cho người dùng tự giải captcha thuộc TV.1; phần đó chưa được triển khai trong
TV.7. Browser không bảo đảm mọi trang chống bot hoạt động.

## Graphics

```js
import { fetch, Graphics } from "kmedia.compat.vbook";

const response = await fetch("https://reader.example/page.png", { responseType: "bytes" });
const source = await Graphics.createImage(response.blob());
const canvas = Graphics.createCanvas(source.width, source.height);
canvas.drawImage(source, 0, 0);
const jpegBase64 = await canvas.capture();
```

`createImage` nhận base64 hoặc data URI của PNG/JPEG/WebP và trả `{width,height}`.
`createCanvas` đồng bộ; `drawImage` có 3/5/9 tham số như Canvas web (ảnh, đích;
ảnh, đích và kích thước; hoặc ảnh, vùng nguồn, vùng đích). `clear()` xoá các lệnh
vẽ. `capture()` bất đồng bộ, trả JPEG base64 không kèm tiền tố; nền trắng, vùng
ra ngoài canvas bị cắt. Lõi Rust giải mã/vẽ trên luồng plugin, không chạy trên
Android main thread. API nền `kmedia.image.compose` còn nhận xoay 0/90/180/270 độ
và trả data URI.

Giới hạn: cạnh 8.192 pixel; canvas và ảnh nguồn đang giải mã cộng lại tối đa
16 triệu pixel; mỗi ảnh 20 MiB; tối đa 1.024 lệnh vẽ. Ảnh nguồn lặp lại chỉ gửi
một lần trong mỗi yêu cầu. Việc nhận data URI trong `chapter.images` thuộc phần
tích hợp nguồn truyện tranh của TV.3, chưa thay đổi trong TV.7.

## Kết quả, lưu trữ và cách chuyển script

`Response.success(data, data2?)` và `Response.error(message)` trả **chuỗi JSON**
`{code:0,data,data2}` / `{code:1,data}`. Adapter gọi điểm mở rộng KMedia cần
`JSON.parse` chuỗi và đổi sang hợp đồng nguồn nội dung tương ứng.
`localStorage.getItem/setItem/removeItem/clear` đều cần `await`; giá trị là
chuỗi, khoá có tiền tố riêng `vbook:`. `clear()` giữ các khoá khác của adapter.
`console.log/info/debug/warn/error` ghi log plugin; `await sleep(ms)` tối đa 30 giây.

Đổi hàm gọi API app thành `async`, thêm `await` cả ở nơi gọi chúng. Không tự cài
global vBook, không hỗ trợ `load()`/`Script.execute` hay tự nhập ZIP: bước nhập
extension là TV.8. Thư viện chuyển API, không làm script bất kỳ chạy nguyên trạng.

Consumer trong `test/consumer` và `core/bigtext-plugin/tests/vbook_compat.rs`
đã có các ca hợp đồng HTTP, HTML/XPath, Response, storage, Browser và ảnh JPEG
thật. Transport trong test engine là host giả; kiểm WebView thật nằm ở Android.
Các test engine/Android cần mã nguồn app và môi trường tương ứng; kho SDK
công khai không kèm bộ chạy Android. Khi chuyển script, kiểm tra từng luồng
trên bản KMedia đích trước khi phát hành.
