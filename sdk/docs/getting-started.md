# Bắt đầu

Tạo dự án, chạy thử trên điện thoại rồi đóng gói để chia sẻ. Cần KMedia trên Android và CLI `kmplug` trên máy tính; SDK không chạy độc lập như ứng dụng Node.js.

## Cài CLI `kmplug`

`kmplug` là một file chạy duy nhất. Nếu người giữ KMedia cung cấp gói `kmplug-<phiên bản>-windows-x64.zip`, giải nén và thêm thư mục chứa `kmplug.exe` vào `PATH`, rồi kiểm bằng `kmplug --version`. Bộ tài liệu này không kèm CLI và chưa công bố URL tải CLI công khai; nếu bạn chưa có CLI, liên hệ người giữ kho qua issue ở [kho chính thức](https://github.com/kdev99248-ship-it/kmplugin-storage/issues).

Nếu có quyền truy cập toàn bộ mã nguồn KMedia, chạy từ **thư mục `core/` của repo app** (cần Rust):

```
cargo build --release -p bigtext-plugin --features cli --bin kmplug
```

File ra ở `core/target/release/kmplug` (`kmplug.exe` trên Windows); đặt vào `PATH`. Clone kho tài liệu/plugin không chứa Rust workspace để tự build CLI. Các lệnh dưới đây viết ngắn là `kmplug …`; dùng `kmplug --help` hoặc `kmplug <lệnh> --help` để xem tùy chọn bản đang dùng.

| Lệnh | Việc |
|---|---|
| `init <thư mục> --kind <loại> --id <id> [--name <tên>] [--ts]` | tạo dự án mới |
| `check <gói hoặc thư mục>` | kiểm đúng như app kiểm lúc cài |
| `pack <thư mục> [-o <file>] [--key <khoá>] [--lib <đường dẫn>]... [--with-deps [--lib-key <khoá>] \| --inline]` | đóng gói |
| `sign <gói> --key <khoá> [-o <file>]` | ký (hoặc ký lại) một gói |
| `serve <thư mục> [--port 8787]` | phục vụ gói để cài thử trên điện thoại |
| `run <hàm> [thư mục] --device <địa chỉ> [--input <JSON\|@file>]` | chạy thử một hàm trên điện thoại |
| `keygen <file>` | tạo khoá ký |
| `index <thư mục kho>` | dựng `index.json` của một kho ([Đưa plugin lên kho](repository.md)) |

## `kmplug init` theo loại

```
kmplug init tratu --kind reader-extension --id io.github.alice.tratu --name "Tra từ"
```

`--kind` là một trong `reader-extension`, `library-source`, `content-source`, `library` (xem [Bốn loại plugin](kinds.md)); nguồn không cần code thì chép `examples/nocode-source` rồi sửa ([Nguồn không cần code](nocode.md)). `--id` là tên miền ngược, chữ thường (`io.github.<tên bạn>.<plugin>` là cách dễ nhất; tiền tố `kmedia.` dành cho plugin chính thức); **đổi `id` là thành plugin khác**, nên chọn kỹ.

`init` ghi `manifest.json` và `main.js`. File `main.js` sinh sẵn có đủ các hàm export mà manifest hứa (thân còn trống), nên `kmplug check tratu` qua ngay từ phút đầu. Viết hàm thật vào đó.

Muốn TypeScript, thêm `--ts`: `init` ghi `main.ts`, `types/kmedia.d.ts` (kiểu của module `"kmedia"`), `tsconfig.json` và `package.json`. Chạy `npx tsc` (hoặc `npm run build`) ghi `main.js` cạnh `main.ts`; `pack` chỉ lấy `.js`, bỏ `.ts`, `types/`, `node_modules/`, `package.json`.

## Bật chế độ nhà phát triển trong app

Tủ sách → ⋮ → **Plugin** → công tắc **Chế độ nhà phát triển**. Khi bật:
- cài được plugin **chưa ký** (mang nhãn "Chưa ký");
- nhận link gói `http://localhost`, `http://127.0.0.1`, `http://10.0.2.2` (chỉ bản debug của app mở `http`);
- trang mỗi plugin có **nhật ký** (`console.log` / `log.*` và lỗi) để xem.

Mở màn Plugin và giữ màn hình này khi chạy thử từ máy tính. KMedia chỉ mở máy chủ tạm thời khi chế độ nhà phát triển bật, hiển thị địa chỉ LAN cùng mã ghép cặp sáu chữ số. Máy tính và điện thoại phải cùng Wi-Fi; mã chỉ dùng được một lần. Máy chủ dừng khi rời màn Plugin, sau 10 phút không dùng, hoặc khi nhập sai mã 5 lần (bấm "Mở lại" để có mã mới). Gói được gửi thẳng tới điện thoại, chạy trong thư mục tạm rồi bị xoá; không cài hoặc lưu vào danh sách plugin. Với plugin đã cài cùng `id`, `kmplug run` dùng đúng quyền đã được cấp cho plugin đó; plugin mới vẫn chạy được hàm không cần API của app.

```powershell
kmplug run search --device http://192.168.1.23:49152 --input '{"query":"demo"}'
```

Địa chỉ ví dụ phải thay bằng địa chỉ và cổng đang hiện trong app. Lần đầu, nếu bỏ `--pairing-code`, CLI sẽ hỏi mã ở terminal. Mã ghép không bao giờ được gửi qua mạng: CLI chứng minh mình biết mã bằng HMAC, rồi hai bên cùng tính ra khoá phiên từ mã và hai số ngẫu nhiên; mỗi lần chạy được ký bằng khoá đó (kèm số thứ tự tăng dần và SHA-256 của gói), nên lệnh bị bắt lại trên Wi-Fi không gửi lại được và gói bị đổi giữa đường bị từ chối. Phiên được lưu trong thư mục cấu hình của tài khoản máy tính để các lệnh sau không cần mã; phiên chỉ có hiệu lực khi máy chủ trên màn Plugin còn mở, điện thoại từ chối thì CLI ghép lại. Giới hạn: ai ghi lại được lúc ghép cặp vẫn có thể dò 10⁶ mã ngoại tuyến, nên ghép trên mạng bạn tin. `--input` là một giá trị JSON, mặc định `{}`; dùng `--input @args.json` để đọc từ file. CLI đóng gói thư mục hiện tại mỗi lần chạy, hoặc có thể chỉ định thư mục ngay sau tên hàm. Gói chạy thử giới hạn 20 MB, dữ liệu đầu vào 64 KB. Kết quả, log plugin và stack trace (nếu lỗi) được in thành JSON.

## `kmplug serve`: cài thử từ máy tính

```
kmplug keygen dev.key                       # một lần
kmplug serve tratu --key dev.key
adb reverse tcp:8787 tcp:8787
```

`serve` dựng gói **mỗi lần có yêu cầu** từ thư mục dự án, nên sửa file xong không cần đóng gói lại. Nó phục vụ ở `http://localhost:8787`:

| Đường dẫn | Là |
|---|---|
| `/index.json` | kho một plugin (cần `--key`: gói trong kho phải ký) |
| `/<id>.kmplug` | chính gói, dựng mới |
| `/status` | hash của nguồn, để biết đã đổi chưa |

Nhanh nhất (đã bật chế độ nhà phát triển): **Plugin → Cài từ link** → `http://localhost:8787/<id>.kmplug`. Plugin cài kiểu này được **tự cài lại**: khi KMedia đang mở, app hỏi `/status` mỗi 2 giây, nguồn đổi là tải gói mới và cài đè, không qua màn xác nhận, không cần tăng `version` (dòng "Đã cài lại …" hiện ở màn Plugin). Bản mới xin thêm quyền thì app không tự cài mà báo để bạn cài lại bằng tay; gói lỗi thì app báo lý do và chờ lần sửa sau. Ngoài chế độ nhà phát triển, "Cài từ link" chỉ nhận `https` và gói phải ký.

Cách khác: **Kho plugin → thêm kho** → `http://localhost:8787/index.json`, rồi cài plugin từ đó. Sửa code, tăng `version` (hoặc cài lại cùng `version`) và bấm cập nhật; lỗi đóng gói in ra cửa sổ chạy `serve` và trả về điện thoại. Không muốn dùng kho: `kmplug pack` rồi `adb push` file vào điện thoại và mở bằng KMedia ("Cài từ file").

Dự án TypeScript: chạy `npx tsc --watch` ở cửa sổ khác để `main.js` luôn mới.

## Đóng gói và cài thử

```
kmplug keygen alice.key                       # một lần; giữ file này kỹ (xem "Ký và phát hành")
kmplug pack tratu --key alice.key -o tratu-1.0.0.kmplug
kmplug check tratu-1.0.0.kmplug
```

`pack` chạy đúng bộ kiểm của app (tên mục, đuôi file, giới hạn, manifest, chữ ký) và còn báo nếu `main.js` thiếu một hàm mà manifest khai báo. Chép file `.kmplug` vào điện thoại rồi mở bằng KMedia, hoặc "Cài từ file" ở trang Plugin. Gói đã ký cài được khi không bật chế độ nhà phát triển. Plugin dùng thư viện: xem [Phụ thuộc và đóng gói](dependencies.md).

Bước tiếp: đọc [Bốn loại plugin](kinds.md) rồi mở plugin mẫu cùng loại trong `../examples/`.
