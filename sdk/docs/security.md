# Bảo mật và hiệu năng

## Hộp cát: những gì plugin không làm được

Plugin là JavaScript (và WASM) trong một máy ảo QuickJS riêng. Nó **không** thể:
- chạy code native, tải code từ ngoài gói (`.so`, `.dex`, `.apk`, `.jar`, `.html`, `.svg` bị từ chối khi cài);
- truy cập mạng ngoài tên miền đã khai và được duyệt (chuyển hướng ra ngoài cũng bị chặn), hay đặt header `Host` / `Cookie` của plugin khác;
- đọc hay ghi file tuỳ ý: chỉ file người dùng **vừa chọn** bằng bộ chọn của hệ thống;
- đọc chữ của sách khi thiếu `reader.text`, hay thấy dữ liệu của plugin khác (`storage`, `secrets`, cookie đều riêng từng plugin);
- tự xin thêm quyền Android;
- làm treo hay crash app: mọi lời gọi chạy ngoài luồng chính, có giới hạn, lỗi được bắt.

App **không bao giờ tự gửi dữ liệu đọc, thư viện, ghi chú ra ngoài**; plugin chỉ thấy những gì quyền cho phép. Gói cài từ kho còn phải khớp SHA-256 và chữ ký ([Đưa plugin lên kho](repository.md)). Không cài plugin nào thì engine không khởi tạo.

## Ngân sách CPU, bộ nhớ, mạng

| Thứ | Giới hạn | Vượt thì |
|---|---|---|
| CPU mỗi lần gọi hàm export (không tính lúc chờ API) | 2 s; `highlight` 4 ms/trang | ngắt, `timeout` |
| Bộ nhớ mỗi ngữ cảnh | 32 MB JS + 64 MB WASM | ngắt, `quota` |
| Tổng thời gian mỗi lần gọi (kể cả chờ mạng) | 2 phút; lúc người dùng ở bộ chọn file / `ui.confirm` không tính (tối đa 15 phút) | ngắt, `timeout` |
| Mỗi lần `runJob` | 60 s CPU, 5 phút tổng | ngắt |
| `storage` | 5 MB | `quota` |
| Mạng | 60 yêu cầu/phút, 4 cùng lúc, thân ≤ 20 MB | `quota` |
| Thông báo | 10/giờ | `quota` |
| Gói | giải nén ≤ 50 MB (+ `deps/` ≤ 50 MB), ≤ 2 000 mục, tỉ lệ nén ≤ 100 lần | từ chối cài |

Gợi ý để nằm trong ngân sách: phân trang thay vì tải cả danh sách; lưu kết quả đắt vào `storage` (nhớ mất khi gỡ); với `highlight`, dùng thuật toán một lượt trên chuỗi thay vì lặp biểu thức chính quy lồng nhau.

## Móc chạy thường xuyên: dùng WASM

`highlight` chạy mỗi lần trang mới hiện, với ngân sách **4 ms CPU**; `transform` chạy một lần cho mỗi đoạn sách khoảng 16 KB, **20 ms CPU** (đo cả JS và WASM). Việc nặng (so khớp từ điển lớn, tách câu) nên viết thành module WASM (Rust, C, Zig… biên dịch ra `wasm32`, không WASI) và khai `highlighters[].wasm` / `transforms[].wasm`: app nạp sẵn module ngoài ngân sách, trong móc `await kmedia.wasm.load(...)` trả ngay module đó; hàm WASM nhận và trả số, đọc/ghi chữ qua `memory.read/write`. v1 chưa nhận module có import, nên module phải tự đủ. Đo trên máy thật: máy yếu chậm hơn máy phát triển nhiều lần.

## Tự tắt khi lỗi lặp lại

- Hàm export ném lỗi 5 lần liên tiếp: plugin bị tạm tắt, người dùng được báo, bật lại ở trang plugin.
- Móc `highlight` / `transform` vượt ngân sách hoặc lỗi **3 lần trong 1 phút**: móc đó tự tắt kèm lý do ở "Móc của plugin" trong "Chữ & trang"; người dùng bật lại ở đó.
- `runJob` lỗi 3 lần liền: việc đó **tạm dừng** và chỉ người dùng cho chạy tiếp (gọi `jobs.schedule` lại không gỡ tạm dừng).
- Plugin bị **thu hồi** trong kho bị tắt ở lần cập nhật danh sách sau.

Khi bật chế độ nhà phát triển, trang plugin có nhật ký lỗi để biết vì sao.

## Bản quyền và nội dung

App không kèm sẵn nguồn truyện nào. Người dùng tự cài plugin nguồn và tự chịu trách nhiệm về bản quyền của trang họ dùng; nguồn có nội dung người lớn nên khai `"nsfw": true` (app ẩn sau một công tắc).
