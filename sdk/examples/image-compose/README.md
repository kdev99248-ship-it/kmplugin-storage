# Ghép ảnh mẫu

Ví dụ MIT tự tạo, không chứa nguồn truyện. Chương trả bốn ô màu bị xáo được ghép lại thành ảnh WebP lossless 256×256. Không cần mạng.

`kmplug check plugin-sdk/examples/image-compose` rồi `kmplug pack plugin-sdk/examples/image-compose -o <tệp.kmplug>` (thêm `--key <khóa>` để ký).

Trong nguồn thật, thay `src` bằng URL HTTPS trong quyền `network:` đã khai báo, hoặc bytes từ `http.fetch`. Dùng `{handle}` trong `chapter.images` hoặc `{type:"image",handle}` trong cây UI.
