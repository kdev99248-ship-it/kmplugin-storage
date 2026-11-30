# Phụ thuộc và đóng gói

Plugin dùng chung mã qua **plugin thư viện** (`kind: "library"`). Chỉ được phụ thuộc vào thư viện, không phụ thuộc plugin loại khác.

## Khai báo `dependencies`

```json
"dependencies": {"kmedia.ui.library": "^1.0.0"}
```

Rồi `import { browseScreen } from "kmedia.ui.library"` (hoặc `"kmedia.ui.library/grid"` cho đường nhập con khai trong `exports` của thư viện). Khoảng version là tập con của npm:

| Viết | Nghĩa |
|---|---|
| `1.2.3` | đúng bản đó |
| `^1.2.3` | `>=1.2.3 <2.0.0` (với `^0.2.3`: `>=0.2.3 <0.3.0`) |
| `~1.2.3` | `>=1.2.3 <1.3.0` |
| `>=1.2.0 <1.5.0` | các so sánh cách nhau bằng dấu cách, phải thoả tất cả |

Không có `||`, `*`, `x`, `latest`. Khoảng trải hai khe (`>=1.0.0 <3.0.0`) bị từ chối.

## Khe và cài song song

**Khe** của một bản thư viện = `(id, MAJOR)` khi `MAJOR ≥ 1`, `(id, 0.MINOR)` khi `MAJOR = 0`. Mỗi khe chỉ cài **một** bản, dùng chung cho mọi plugin cần khe đó; hai khe khác nhau của cùng `id` cài song song (`kmedia.ui.library@1` và `@2`). Nhờ vậy cập nhật nhỏ (1.0 → 1.3) không cần plugin nào sửa, còn bản lớn (2.0) không làm vỡ plugin cũ. Dù chung một bản cài, mỗi plugin có **ngữ cảnh JS riêng**: thư viện được nạp vào ngữ cảnh của plugin dùng nó, không chia sẻ trạng thái, và chạy với quyền của plugin đó.

## Cách app giải phụ thuộc

Khi cài, app chọn cho mỗi khe bản **cao nhất** thoả mọi ràng buộc, lấy từ gói trong `deps/` của plugin hoặc từ các kho đang bật; bản đã cài thoả ràng buộc thì **giữ nguyên**. Kết quả là kế hoạch (cài mới / cập nhật / giữ) mà người dùng xác nhận, rồi cài tất cả hoặc không gì cả. Lỗi có thể gặp: `missing` (không đâu có thư viện), `conflict` (hai plugin đòi khoảng không giao nhau), `cycle`, `too_many` (> 8 bậc hoặc > 32 thư viện). Khi gỡ plugin, thư viện không còn ai dùng (không cài tay) bị gỡ theo. Luật đầy đủ: spec §7.3; bản tham chiếu `../conformance/resolve.py`.

## `deps/` và `kmplug pack --with-deps`

**Với CLI 0.1.0 kèm kho:** ưu tiên `--lib <file.kmplug đã ký>` để giữ chữ ký gốc. Tùy chọn `--lib-key` bên dưới thuộc công cụ mới hơn, chưa có trong usage của binary đi kèm; không dùng nó với bản này. Xem [bảng CLI](cli.md).

Để plugin cài được **không cần kho**, đóng kèm thư viện vào `deps/` của gói:

```
kmplug pack mylib-user --key alice.key --lib ../libraries --lib kmedia.ui.library-1.0.0.kmplug --with-deps
```

`--lib` (nhắc lại được) là file `.kmplug` hoặc thư mục chứa chúng / chứa dự án thư viện. Với mỗi phụ thuộc `pack` chọn bản cao nhất thoả khoảng, kèm cả thư viện bậc sâu, vào `deps/<id>-<version>.kmplug` (`deps/` **phẳng**: không lồng).

- Mỗi gói trong `deps/` là **nguyên gói đã ký của tác giả gốc**; chữ ký của bạn không phủ `deps/` (spec §9). Thư viện lấy từ **thư mục dự án** (chưa đóng) thì `pack` đóng và **ký bằng `--lib-key <khoá>`**, không có thì bằng `--key` (bạn là tác giả của thư viện đó). App nhớ khoá lần đầu cài mỗi `id`, nên hãy phát hành thư viện bằng **đúng khoá đó**; `pack` in dấu vân tay để bạn kiểm. Không có khoá nào thì thư viện đi kèm **không ký**: `pack` cảnh báo và app từ chối nó ngoài chế độ nhà phát triển.
- `deps/` ≤ 50 MB. App chỉ dùng gói trong `deps/` khi khe chưa có bản thoả, nên gói đi kèm cũ hơn bản đã cài thì bản đã cài thắng.

## `--inline` cho thư viện nhỏ

```
kmplug pack tratu --key alice.key --lib mylib --inline
```

`--inline` chép file thư viện vào `vendor/<id>/` **trong chính plugin** và sửa các dòng `import "<id>"` / `import "<id>/sub"` thành đường tương đối theo `exports` của thư viện, rồi bỏ mục `dependencies`. Plugin hoàn toàn tự đủ, không cần người dùng cài thêm gì, nhưng: mất cập nhật chung (mỗi plugin giữ một bản), thư viện nào cũng nạp lại trong từng plugin. Chỉ dùng cho thư viện **nhỏ và không phụ thuộc thư viện khác**; `pack` từ chối nếu thư viện có phụ thuộc hoặc cần hai bản chính. Thư viện lớn như `kmedia.ui.library` nên dùng `--with-deps`.

Bộ đọc của `--inline` chỉ hiểu chuỗi, template, chú thích và regex literal (`/["']/`, kể cả sau `return`); nó không phải trình phân tích JS đầy đủ. Gặp chỗ không đọc được (chuỗi không đóng, template lồng backtick trong `${…}`), `pack` **báo lỗi kèm file:dòng** thay vì đóng gói thiếu import; khi đó dùng `--with-deps`.

`--with-deps` và `--inline` loại trừ nhau.

## Viết một plugin thư viện

```
kmplug init mylib --kind library --id io.github.alice.mylib
```

Manifest không có `permissions` hay `contributes`, chỉ có `exports`:

```json
"kind": "library",
"exports": {".": "main.js", "./grid": "grid.js"}
```

Chỉ những đường trong `exports` mới `import` được từ ngoài; file khác trong gói là nội bộ. Thư viện **không thấy** `storage`, `secrets`, cài đặt của riêng nó (mọi lời gọi API là của plugin dùng nó) và không có quyền riêng: đừng viết thư viện cần quyền mà plugin dùng nó không xin. Hợp đồng công khai của thư viện chính là các hàm export; đổi kiểu của chúng theo [semver](versioning.md): thêm thì tăng MINOR, đổi hay bỏ thì tăng MAJOR (khe mới, cài song song). Thư viện có thể phụ thuộc thư viện khác qua `dependencies`.
