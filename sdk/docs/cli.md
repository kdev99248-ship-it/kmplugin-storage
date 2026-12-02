# Tham chiếu CLI kmplug 0.1.0 đi kèm kho

Trang này mô tả binary ở `tools/kmplug/kmplug.exe`, không giả định mọi tính năng trong source app mới nhất đều đã có trong binary này. [Cài CLI](../../tools/kmplug/README.md) trước khi chạy. Ví dụ PowerShell dùng biến đường dẫn tuyệt đối:

```powershell
$kmplug = (Resolve-Path .\tools\kmplug\kmplug.exe).Path
& $kmplug --version
```

Sau đó có thể đổi thư mục làm việc; các đường dẫn tương đối của lệnh được tính từ thư mục hiện tại, không phải thư mục chứa EXE. Khi đã thêm CLI vào PATH, thay `& $kmplug` bằng `kmplug`.

## Tạo dự án: `init`

```powershell
& $kmplug init my-plugin --kind reader-extension --id io.github.alice.myplugin --name "Plugin của tôi"
```

| Tham số | Ý nghĩa |
|---|---|
| `my-plugin` | Thư mục dự án mới; tránh dùng thư mục có file sẵn |
| `--kind` | `reader-extension`, `library-source`, `content-source` hoặc `library` |
| `--id` | ID tên miền ngược viết thường; giữ ổn định qua cập nhật |
| `--name` | Tên hiển thị; dùng dấu nháy khi có dấu cách |
| `--ts` | Sinh khung TypeScript thay vì chỉ JavaScript |

Đọc code khung và triển khai các export mà manifest đăng ký. Tạo khung thành công chưa có nghĩa nguồn sách hoặc tính năng đã hoạt động.

## TypeScript

```powershell
& $kmplug init ts-plugin --kind reader-extension --id io.github.alice.tsplugin --ts
Set-Location .\ts-plugin
npm install
npm run build
& $kmplug check .
```

Cần Node.js/npm riêng cho bước biên dịch TypeScript. Đọc `package.json` được sinh để biết script/dependency; nếu không có script `build`, dùng `npx tsc`. Không dùng Node để thực thi plugin. `main.ts` và `types/` phục vụ soạn thảo; gói dùng `main.js` đã biên dịch. Trước mỗi pack, build lại TypeScript để tránh đóng JS cũ. Khi phát triển có thể mở terminal riêng chạy `npx tsc --watch`.

## Kiểm tra: `check`

```powershell
& $kmplug check .\my-plugin
& $kmplug check .\out\my-plugin-1.0.0.kmplug
if ($LASTEXITCODE -ne 0) { throw "Kiểm plugin thất bại" }
```

Nhận một thư mục source hoặc một gói. Kiểm cấu trúc, manifest, các file cần thiết, khai báo export và chữ ký khi có. Gói chưa ký có thể hợp lệ để thử trong chế độ nhà phát triển; đó không phải xác nhận đủ điều kiện phát hành. Công cụ không tự kiểm mạng thật, tài khoản máy chủ, hành vi UI hay mọi lỗi logic JS.

## Đóng gói: `pack`

```powershell
& $kmplug pack .\my-plugin -o .\out\my-plugin-dev.kmplug
& $kmplug pack .\my-plugin --key .\keys\author.key -o .\out\my-plugin-1.0.0.kmplug
```

Nên luôn chỉ định `-o` để biết chính xác gói được tạo ở đâu. Thư mục output phải tồn tại. Để output và khóa **ngoài source plugin**. Chạy `check` trên file đầu ra sau pack. Đừng sửa nội dung gói đã ký bằng phần mềm ZIP.

### Phụ thuộc đã ký: `--lib` và `--with-deps`

```powershell
& $kmplug pack .\my-plugin --key .\keys\author.key --lib .\downloads\kmedia.ui.library-1.1.0.kmplug --with-deps -o .\out\my-plugin-1.0.0.kmplug
```

Manifest phải có `dependencies` với khoảng phiên bản phù hợp. `--lib` có thể nhắc lại để đưa các đường dẫn tìm thư viện vào bộ giải. Dùng file `.kmplug` đã ký của tác giả để giữ nguyên danh tính thư viện; không tự đóng và ký lại thư viện chính thức bằng khóa plugin bạn. `--with-deps` đưa các gói đã chọn vào `deps/`, giúp cài mà không phải tìm thư viện từ kho. Đọc [luật giải phụ thuộc](dependencies.md) khi có xung đột.

### Nhúng mã: `--inline`

```powershell
& $kmplug pack .\my-plugin --key .\keys\author.key --lib .\downloads\small-library.kmplug --inline -o .\out\my-plugin-1.0.0.kmplug
```

Nhúng mã thư viện vào plugin và viết lại import thay vì kèm gói phụ thuộc. Chỉ phù hợp thư viện nhỏ, không có phụ thuộc bậc sâu; dùng `--with-deps` nếu công cụ không viết lại được import. Hai lựa chọn loại trừ nhau. Bản CLI đi kèm chưa có `--lib-key` trong usage; không đưa tùy chọn đó vào lệnh dùng binary này.

## Tạo khóa: `keygen`

```powershell
& $kmplug keygen .\keys\author.key
```

Tạo khóa Ed25519 bí mật và in dấu vân tay công khai. Thư mục cha phải có sẵn; file đích chưa tồn tại. Tạo một lần, sao lưu, dùng lại qua mọi bản cập nhật cùng plugin. Không dùng khóa ký kho cho plugin của bạn. [Chi tiết chữ ký](signing.md).

## Ký gói đã có: `sign`

```powershell
& $kmplug sign .\out\my-plugin-dev.kmplug --key .\keys\author.key -o .\out\my-plugin-1.0.0.kmplug
& $kmplug check .\out\my-plugin-1.0.0.kmplug
```

Dùng `-o` để giữ bản đầu vào. Nếu bỏ `-o`, lệnh ký vào gói đầu vào; không dùng cách này với file đã phát hành. Ký lại bằng khóa khác không tạo được cập nhật được app tin cậy cho plugin đã cài.

## Phục vụ gói để cài thử: `serve`

```powershell
& $kmplug serve .\my-plugin --port 8787 --key .\keys\author.key
```

Giữ terminal mở; **Ctrl+C** để dừng. Sửa source rồi app yêu cầu lại sẽ dựng gói mới. Với TypeScript, biên dịch JS trước. `--key` giúp gói thử có chữ ký; bỏ tùy chọn này chỉ phù hợp cài trực tiếp trong chế độ nhà phát triển.

| URL | Chức năng |
|---|---|
| `http://localhost:8787/<id>.kmplug` | Gói plugin, thay `<id>` bằng ID thật |
| `http://localhost:8787/index.json` | Kho thử một plugin; cần `--key` để gói trong kho được ký |
| `http://localhost:8787/status` | Thông tin thay đổi source cho vòng tự cài lại của app |

Nếu dùng điện thoại USB, chạy `adb reverse tcp:8787 tcp:8787` trước rồi cài URL ở app. Bản app đích phải cho phép HTTP localhost ở chế độ nhà phát triển; bản release có thể chặn HTTP. Không cần mở cổng router; cách cài file luôn là lựa chọn khi môi trường không hỗ trợ `serve`.

## Dựng danh sách kho: `index`

```powershell
& $kmplug index .\my-repository --official
& $kmplug index .\my-repository --official --key .\keys\repository.key
```

Thư mục kho có `repo.json` và `plugins/*.json`. Công cụ tải gói, kiểm metadata/chữ ký/hash rồi ghi `site/index.json`; có khóa thì ghi thêm `.sig`. `--official` từ chối nguồn nội dung. Đây là thao tác cho người giữ kho; tác giả plugin gửi descriptor, không tự ký index của kho chính thức.

| Tùy chọn | Dùng khi |
|---|---|
| `--local <dir>` | Tìm gói trong thư mục local thay cho việc tải; vẫn phải kiểm gói/hash và đối chiếu URL thực trước phát hành |
| `--today YYYY-MM-DD` | Chọn ngày cho việc dựng/kiểm; dùng khi cần tái hiện, không dùng để khai sai ngày phát hành |
| `--key <file>` | Khóa của kho đó; kho chính thức phải giữ đúng khóa app đã ghim |

Giữ danh sách đã phát hành tại `site/index.json` trước khi dựng để phát hiện URL cũ đổi hash. Với kho chính thức này, ưu tiên [script và workflow có kiểm chữ ký độc lập](../../docs/automation.md), không tự sửa JSON đã ký.

## Tương thích với SDK mới

CLI 0.1.0 được dựng trước một số thay đổi của đặc tả. Với các khoá dưới đây, `check` và `pack` của bản này báo manifest sai dù app mới chấp nhận:

| Khoá / quyền | Có từ | Thay thế khi chỉ có CLI 0.1.0 |
|---|---|---|
| `contributes.translators` ([Plugin dịch online](translators.md)) | KMedia 1.0.3 | Kiểm manifest bằng `python sdk/conformance/check.py`; chờ CLI mới để đóng gói và ký |
| `network.http:<tên miền>` | KMedia 1.0.3 | Dùng `network:` (https). Quyền http chủ yếu do bộ nhập vBook tự thêm |

Khi kho có CLI mới, bảng này sẽ được cập nhật.

## Lỗi và tính năng chưa có

Khi lệnh thất bại, đọc toàn bộ stderr và kiểm `$LASTEXITCODE` ngay sau lệnh. Kiểm đường dẫn, file khóa, định dạng manifest và quyền ghi thư mục output. Nếu CLI in usage, so lệnh với cú pháp của **binary đang chạy**; `--help` bản này có thể trả mã lỗi.

`kmplug run --device` chưa có trong bản đi kèm. Các trang mô tả API host mới không bảo đảm CLI này đã có mọi lệnh thử từ xa. Khi báo lỗi, gửi `--version`, lệnh đã che thông tin riêng và đoạn lỗi; xem [Gỡ lỗi](debugging.md).
