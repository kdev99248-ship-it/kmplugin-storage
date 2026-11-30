# Nhận link truyện

`manifest.json` khai báo URL mà plugin có thể nhận bằng `contentSource.urlPatterns`. `resolveUrl` là export tuỳ chọn của `main.js` (không phải API gọi sang app): nó ánh xạ URL sang truyện hoặc chương. Trả `null` nếu URL chưa thể phân loại; nếu export không có hoặc trả `null`, app dùng cả URL làm `id` cho `details`.

Mẫu hỗ trợ ở đây là đường dẫn truyện và `/chuong-N` cho chương. Ví dụ không truy cập mạng; host mẫu và quyền mạng chỉ minh hoạ định dạng manifest.
