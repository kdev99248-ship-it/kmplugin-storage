# Nguồn không cần code

Nguồn truyện đơn giản (một trang web liệt kê truyện và chương bằng HTML thường) khai bằng **URL mẫu + CSS selector** trong `source.json`, không có `main.js`; lõi Rust của app tự tải trang và lấy dữ liệu. Schema: [`../schemas/source.schema.json`](../schemas/source.schema.json). Mẫu đầy đủ: [`../examples/nocode-source`](../examples/nocode-source) (truyện chữ), [`../examples/nocode-comic`](../examples/nocode-comic) (truyện tranh).

Manifest: `kind: "content-source"`, `"source": "source.json"` (không có `main`), `contributes.contentSource` (`type`, `title`, `baseUrl`; tuỳ chọn `downloadDelayMs`, `downloadConnections`, `downloadUserAgent`), và `permissions: ["network:<tên miền>"]` cho trang (và cho máy chủ ảnh/CDN nếu khác). Ba tuỳ chọn tải cũng xuất hiện trong cài đặt nguồn để người dùng thay đổi; xem [`spec.md` mục 6.2](../spec.md#62-content-source).

## URL mẫu và biến

Mỗi bước (`popular`, `latest`, `search`, `details`, `chapters`, `chapter`) có một `url`; app thay biến:

| Biến | Là |
|---|---|
| `{page}` | số trang, từ 1 |
| `{query}` | từ khoá tìm, đã mã hoá URL |
| `{id}` | `id` của truyện |
| `{chapterId}` | `id` của chương |

URL tương đối được nối với `baseUrl`. `id` của truyện / chương là **đường dẫn tương đối của link**, ví dụ `/truyen/abc`, nên `"url": "{id}"` mở lại đúng trang.

## Selector và `@attr`

Danh sách là `{url, list, fields}`: `list` là selector của **từng mục** (mỗi hàng truyện), `fields` ánh xạ trường → selector chạy bên trong mục đó:

```json
"popular": {
  "url": "/hot?page={page}",
  "list": ".list .row",
  "fields": {"id": "h3 a@href", "title": "h3 a", "cover": "img@src", "author": ".author"},
  "hasMore": ".pagination li.next a"
}
```

Đuôi của selector chọn **cái lấy ra**: mặc định `@text` (chữ), hoặc `@html`, hoặc `@<thuộc tính>` như `a@href`, `img@data-src` (trang tải lười). URL tương đối được đổi thành tuyệt đối theo trang. `details.statusMap` dịch chữ trạng thái của trang ("Full", "Đang ra") sang `completed` / `ongoing`.

`hasMore` là selector của nút "trang sau": có phần tử khớp thì còn trang. **Không khai `hasMore` thì coi như hết trang**, nên nguồn có phân trang phải khai nó.

`chapter` có `title` và `content` (selector của khung nội dung; mỗi đoạn là một đoạn văn) và `remove`: danh sách selector cần loại bỏ trước khi lấy chữ (quảng cáo, script).

**Truyện tranh** (`"type": "comic"`): `chapter` khai `images` (selector các ảnh trang, thêm `@attr`, mặc định `src`) thay cho `content`. `imageHeaders` (tuỳ chọn) là header khi tải ảnh; mặc định `Referer: <baseUrl>/` vì nhiều trang chặn ảnh không có Referer. Tên miền CDN ảnh phải có trong `permissions`.

## Chương nhiều trang

Chương dài chia nhiều trang khai `chapter.next`: selector (kèm `@href`) của link trang kế. App đi theo **chỉ khi link vẫn thuộc chương đó** (cùng đường dẫn khác query, hoặc đường dẫn nối tiếp như `/chuong-1/2`), nên link "chương sau" không bị nối nhầm vào. Tương tự, `chapters.next` phân trang danh sách chương, và `chapters.reverse: true` đảo thứ tự khi trang liệt kê chương mới nhất trước.

## Khi nào cần chuyển sang JS

Chuyển sang `content-source` có `main.js` ([Bốn loại plugin](kinds.md)) khi:
- trang trả **JSON hoặc API** thay vì HTML (dùng `http.fetch` với `responseType: "json"`);
- cần **đăng nhập**, token, chữ ký yêu cầu, hay giải mã nội dung;
- nội dung nằm trong **JavaScript của trang** (không có trong HTML tải về; app không chạy JS của trang);
- cần xử lý chữ phức tạp hơn `remove` và `@attr` làm được.

Bắt đầu bằng `source.json` rồi chuyển sang JS khi vướng: manifest và các hàm `popular`/`chapters`/`chapter` có cùng hình dạng dữ liệu, nên chuyển không đổi gì phía người dùng. Nguồn nội dung không vào kho chính thức; hãy phát hành ở kho riêng ([Đưa plugin lên kho](repository.md)).
