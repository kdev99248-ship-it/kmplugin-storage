# `kmedia.ui.library`: khuôn màn dùng chung

Plugin thư viện chính thức của KMedia (MIT). Dựng sẵn những màn mà plugin nguồn thư viện / nguồn truyện nào cũng cần, chỉ bằng các component cơ bản của app (spec §8), nên luôn khớp giao diện của app:

- **màn duyệt** có ô tìm, tab lọc, lưới bìa thích ứng hoặc danh sách lazy dạng thẻ, "Tải thêm", trạng thái trống / lỗi có nút "Thử lại";
- **component native** `section`, `shelf`, `chip`, `itemCard`; lưới tự đổi số cột theo chiều rộng cửa sổ;
- **màn chi tiết sách**: bìa, tên, tác giả, bộ, nhãn, tiến độ, mô tả (bỏ thẻ HTML), nút tải theo định dạng;
- **trạng thái** và **lời báo lỗi dễ hiểu** theo mã lỗi của API (`network`, `http` 401…).

Thư viện không có quyền riêng: mọi lời gọi chạy với quyền của plugin dùng nó (spec §7.5).

## Dùng

```json
"dependencies": { "kmedia.ui.library": "^1.1.0" }
```

Đóng gói kèm thư viện vào `deps/` (`kmplug pack --with-deps`) hoặc để app lấy từ kho. [Khai báo kiểu TypeScript](../../types/kmedia.ui.library.d.ts). Các component native mới cần bản KMedia có hỗ trợ UI 1.1.

Với plugin của người khác, lấy **gói thư viện đã ký** theo URL trong kho chính thức, không tự ký lại thư viện bằng khóa của bạn:

```text
kmplug pack my-plugin --key author.key --lib kmedia.ui.library-1.1.0.kmplug --with-deps -o my-plugin-1.0.0.kmplug
kmplug check my-plugin-1.0.0.kmplug
```

`author.key` là khóa riêng của plugin bạn, giữ ngoài thư mục dự án. Gói thư viện trong `deps/` giữ nguyên chữ ký của tác giả thư viện. Chi tiết: [Phụ thuộc và đóng gói](../../docs/dependencies.md).

```js
import { browseScreen, bookDetails, needsServer } from "kmedia.ui.library";

const browser = browseScreen({
  id: "lib",                                   // tiền tố id nút và khoá trong state
  load: async ({ query, filter, cursor }) => {  // ném lỗi khi hỏng
    const page = await myServer.list(query, filter, cursor);
    return { items: page.books, next: page.nextCursor };  // không có next: trang cuối
  },
  filters: [{ id: "all", title: "Tất cả" }, { id: "new", title: "Mới" }],
  search: { label: "Tìm", placeholder: "Tên sách, tác giả" },
  detailScreen: "book",                        // bấm một mục: navigate("book", {id})
});

export async function render(args) {
  if (args.screen === "book") return bookDetails(await myServer.book(args.params.id));
  return browser.render(args);
}

export async function onEvent(args) {
  return (await browser.onEvent(args)) ?? myOwnEvents(args);  // null: không phải sự kiện của khuôn
}
```

Mục (`items`) có dạng `{id, title, authors?, subtitle?, cover?, trailing?, progress?}`. `id` là id của nguồn, giữ nguyên khi mở chi tiết; khuôn tự đặt id nút hợp lệ (`i0`, `i1`…), nên id có `/`, dấu cách hay dài hơn 64 ký tự vẫn được.

## Khuôn lo giúp gì

| Việc | Cách làm |
|---|---|
| Giới hạn của cây (spec §8) | cắt chữ đúng độ dài, bỏ ảnh không phải `http(s)`, ≤ 500 mục mỗi lưới, id nút hợp lệ |
| Mục không có bìa | lưới cần ảnh ở mọi mục, nên tự chuyển sang danh sách; có đủ bìa thì có nút đổi "lưới / danh sách" |
| Gõ chữ | giữ chữ đang gõ, chỉ tải khi bấm Xong trên bàn phím |
| Trang đầu | tải trong `render`, nhớ tạm trong ngữ cảnh để "Tải thêm" / bấm mục không tải lại |
| `state` ≤ 256 KB | giữ tối đa 300 mục (`KEEP`) và tối đa ~160 nghìn ký tự JSON (`KEEP_CHARS`, tên và URL bìa dài thì dừng "tải thêm" sớm hơn), chỉ giữ trường cần cho màn |
| Lỗi | `errorMessage(e)` ra câu tiếng Việt theo mã lỗi; màn lỗi có "Thử lại"; lỗi lúc "Tải thêm" thành thông báo ngắn |
| `state` của plugin | khuôn chỉ ghi vào `state[id]`, giữ nguyên các khoá khác |

## API

| Hàm | Trả về |
|---|---|
| `browseScreen(options)` | `{render, onEvent}` (xem trên) |
| `bookDetails(item, {actionPrefix = "download:", actions, formatText})` | cột chi tiết; nút định dạng có id `download:<định dạng>` |
| `coverGrid(items, {id, columns, adaptive, minCellWidth, more, tabs, selected, keys})`, `itemList(items, {id, more, keys})`, `allHaveCovers(items)` | lưới lazy thích ứng / danh sách lazy |
| `section(title, children, options)`, `shelf(items, options)`, `chip(id, label, options)`, `itemCard(item, options)` | các node native của app: section, kệ cuộn ngang, chip Material và thẻ mục |
| `errorMessage(e)`, `errorStatus(e, {title, retryId, retryText})`, `emptyStatus(title, text, action)`, `loadingStatus(title)` | lời báo, nút `status` |
| `needsServer(title, text)` + `commonEvent(args)` | màn "chưa có máy chủ"; nút "Mở cài đặt" (`open-settings`) mở trang plugin |
| `clip`, `safeId`, `imageUrl`, `joinAuthors`, `compact`, `stripTags` | tiện ích nhỏ |

Module con: `kmedia.ui.library/browse`, `/grid`, `/components`, `/details`, `/status`, `/text`.

## Kiểm

- Từ thư mục SDK công khai: `node --experimental-vm-modules --test --test-isolation=none libraries/kmedia.ui.library/test/ui.test.mjs` (Node hỗ trợ `--test-isolation`; chạy 4 ca UI không cần app);
- `cargo test -p bigtext-plugin --test ui_library`: chạy thư viện trong engine thật với `test/consumer`, so mỗi cây với `test/trees/*.json` (`KMEDIA_UPDATE_GOLDEN=1` để ghi lại);
- `python plugin-sdk/conformance/check.py`: kiểm manifest, import và mọi cây trong `test/trees/` theo `ui.schema.json`;
- trong app: `UiParserTest.officialLibraryTrees` (bộ đọc cây của app nhận mọi cây), `PluginUiLibraryTest` (cài từ `deps/`, dùng chung, gỡ mồ côi, trên máy Android).

## Phiên bản

Theo semver: thêm hàm / tuỳ chọn là bản phụ; đổi hay bỏ là bản chính mới (cài song song `kmedia.ui.library@2`, spec §7.2).
