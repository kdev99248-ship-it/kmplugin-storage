# Giao diện

Plugin không vẽ giao diện bằng HTML. Màn và panel là **cây JSON** do hàm export `render` trả về; app vẽ bằng Compose theo theme và cỡ chữ của app. Plugin không đặt nền, phông hay mã màu, chỉ chọn `tone` (`primary`, `secondary`, `error`, `neutral`). Cây sai schema ([`../schemas/ui.schema.json`](../schemas/ui.schema.json)) thì app hiện trạng thái lỗi của màn, không crash.

## Màn, panel, cài đặt

Khai trong manifest:

```json
"contributes": {
  "screens": [{"id": "home", "title": "Truyện", "entry": true}, {"id": "book", "title": "Chi tiết"}],
  "panels":  [{"id": "meaning", "title": "Nghĩa"}],
  "settings": {"fields": [{"key": "server", "type": "server", "title": "Máy chủ"}]}
}
```

- `screens`: màn riêng của plugin. `entry: true` là lối vào từ mục "Plugin" của Tủ sách (tối đa một). Mở màn khác bằng `navigate` hoặc `plugin.openScreen(id, params)`.
- `panels`: bảng trượt từ dưới trên trang sách, màn tên `panel:<id>`; mở từ nút trên thanh công cụ hay menu chọn chữ.
- Tên dành riêng, không khai trong `screens`: `settings` (trang cài đặt do app vẽ) và `panel:<id>`.
- `settings.fields`: **không cần JS**; app tự vẽ form. Kiểu: `text`, `secret`, `server`, `switch`, `number` (`min`, `max`), `select` (`options`). Đọc bằng `plugin.settings()`.

## Component

| `type` | Thuộc tính chính | Sự kiện |
|---|---|---|
| `column`, `row` | `children`, `gap`, `padding`, `align` | — |
| `text` | `text`, `style` (`title`, `body`, `caption`, `label`), `tone`, `maxLines` | — |
| `image` | `url` (qua quyền mạng của plugin) hoặc `asset`, `aspect`, `description` | `tap` |
| `button` | `text`, `variant` (`filled`, `outlined`, `text`), `icon?`, `enabled` | `tap` |
| `textField` | `label`, `value`, `placeholder`, `secret`, `singleLine` | `change`, `submit` |
| `switch` | `label`, `checked` | `change` |
| `slider` | `label`, `value`, `min`, `max`, `step` | `change` |
| `list` | `items: [{id, title, subtitle?, image?, trailing?}]`, `more?`; lazy list | `tap`, `more` |
| `imageGrid` | `items: [{id, title, image, subtitle?, progress?}]`, `columns` (2–6), `adaptive?`, `minCellWidth?`, `more?`; lazy responsive grid | `tap`, `more` |
| `card` | `title?`, `children` | `tap` |
| `tabs` | `tabs`, `selected`, `children` | `select` |
| `progress` | `value?` (0–1; không có thì quay vòng), `label?` | — |
| `status` | `kind` (`empty`, `error`, `loading`), `title`, `text?`, `action?` | `tap` của `action` |
| `divider`, `spacer` | `size` | — |
| `section` | `title`, `subtitle?`, `children`, `action?` | action `tap` |
| `shelf` | `title?`, `items`, `itemWidth?`, `more?`; lazy horizontal row | item `tap`, `more` |
| `chip` | `label`, `kind` (`assist` or `filter`), `selected?`, `enabled?`, `icon?` | `tap` or `select` |
| `itemCard` | `item: {id, title, subtitle?, image?, trailing?, progress?}` | `tap` (`{itemId}`) |

Nút có sự kiện và ô nhập cần `id`. Hạn mức: cây ≤ 1 MB, sâu ≤ 24 tầng, ≤ 5 000 nút + mục danh sách.

## Sự kiện và trạng thái

```js
import { ui } from "kmedia";

export async function render({ screen, params, state }) {
  const s = state ?? { n: 0 };
  return ui.column({ gap: 12, padding: 16, children: [
    ui.text({ text: "Đã bấm " + s.n + " lần", style: "title" }),
    ui.button({ id: "inc", text: "Bấm" }),
  ]});
}

export async function onEvent({ screen, params, id, event, value, state }) {
  if (id === "inc" && event === "tap") return { state: { n: (state?.n ?? 0) + 1 } };
}
```

`onEvent` trả `{state?, navigate?: {screen, params}, back?: true, toast?: string}`; sau đó app gọi lại `render` với `state` mới. `state` là JSON ≤ 256 KB do app giữ qua xoay màn hình, nên **đừng cất trạng thái màn trong biến toàn cục**. `ui.column(...)`, `ui.text(...)` trong `kmedia.d.ts` chỉ là hàm tạo đối tượng tiện tay; trả thẳng đối tượng JSON cũng được. Việc chậm (mạng) cứ `await` trong `onEvent`; trong lúc đó nên trả trước `state` có `status: loading` hoặc làm trong một lần gọi và trả kết quả.

## Khuôn màn `kmedia.ui.library`

Màn duyệt có ô tìm, tab lọc, lưới bìa hoặc danh sách, "Tải thêm", màn chi tiết sách, trạng thái trống / lỗi và lời báo lỗi dễ hiểu đã được dựng sẵn trong thư viện chính thức [`kmedia.ui.library`](../libraries/kmedia.ui.library/README.md). Thêm `"dependencies": {"kmedia.ui.library": "^1.1.0"}` để dùng cả component native `section`, `shelf`, `chip`, `itemCard` và lưới thích ứng; cần bản KMedia hỗ trợ các node này. Tham khảo [mẫu Calibre](../examples/calibre/README.md) và [cách đóng gói phụ thuộc](dependencies.md).


Ảnh ghép (TV.3): `const {handle} = await image.compose(options)` rồi trả `{type:"image", handle, aspect:1}`. Handle riêng theo plugin, tạm 10 phút; gọi `files.release({handle})` khi không cần. Không phối hợp `handle` với `url` hay `asset`.
