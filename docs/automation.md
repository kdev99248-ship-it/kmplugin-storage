# Tự động ký và phát hành danh sách plugin

Workflow: `.github/workflows/publish-index.yml`.

## Luồng chạy

- PR vào `main` có thay đổi descriptor, công cụ hoặc workflow: tải và kiểm gói, không nhận khóa ký và không phát hành.
- Push vào `main` sau merge: dựng danh sách, ký bằng khóa kho hiện có, kiểm lại Ed25519 và dấu vân tay app đã ghim, commit đồng thời hai file ở gốc rồi triển khai cùng cặp file lên Pages.
- Có thể chạy lại ở Actions → Publish plugin index → Run workflow, chọn `main`.

Luồng push cũng áp dụng khi người giữ kho sửa descriptor trực tiếp trên main. Sửa Markdown không tạo bản index mới.

## Thiết lập một lần

1. Push trọn bộ `.github/`, `tools/kmplug/`, `.gitattributes` và tài liệu này lên kho. `.gitattributes` giữ nguyên byte của hai file đã ký khi Git chạy trên Windows.
2. Settings → Secrets and variables → Actions → New repository secret:
   - Name: `KMPLUG_REPO_KEY`.
   - Value: nội dung file khóa kho hiện có `C:\Keys\KMedia\kmedia-repo.key` (chuỗi base64), không phải đường dẫn.
   - Dấu vân tay bắt buộc: `7d18370ac13dfd36`. Không tạo khóa mới.
3. Settings → Pages → Build and deployment → Source: **GitHub Actions**.
4. Nếu quy tắc nhánh đang chặn bot ghi vào `main`, cấp quyền phù hợp theo chính sách của kho. Workflow dùng `GITHUB_TOKEN` với quyền `contents: write`; không dùng PAT, không force push.
5. Chạy thủ công workflow một lần từ nhánh `main` để phát hành các descriptor đã merge trước khi có workflow.

Không ghi khóa ký vào Git, workflow YAML, log hoặc artifact. PR chỉ chạy job kiểm với `contents: read`; khóa chỉ được gắn vào bước ký ở job main. Không dùng sự kiện `pull_request_target`.

## CLI đi kèm

Runner Windows dùng `tools/kmplug/kmplug.exe` đã có sẵn trong kho; không cần URL tải CLI hay quyền đọc repo app private. Script kiểm SHA-256 của CLI trước khi chạy. Khi đổi CLI, người giữ kho cần kiểm bản mới rồi cập nhật hash trong `.github/scripts/build_index.py`.

Python 3.12 và `cryptography` được cài bằng workflow để xác minh Ed25519 độc lập với CLI. CLI vẫn chịu trách nhiệm kiểm gói, manifest, chữ ký plugin, loại plugin và hash của những URL đã có trong index trước.

## Kết quả

- `index.json` và `index.json.sig` ở gốc main được bot commit cùng nhau.
- `site/` là đầu ra tạm, không commit; Pages nhận đầu ra này từ workflow.
- Khóa tạm được đặt ngoài checkout và xóa sau bước ký, không nằm trong artifact.
- Commit của bot chỉ cập nhật cặp index; bộ lọc đường dẫn không chạy lại workflow vì thay đổi này.
- App tiếp tục đọc `https://kdev99248-ship-it.github.io/kmplugin-storage/index.json` và file `.sig` cạnh nó.

## Khi workflow báo lỗi

- Thiếu secret hoặc sai khóa: thêm đúng khóa kho hiện có, sau đó chạy lại.
- URL trả 404, gói chưa ký, hash URL cũ bị đổi hoặc metadata sai: sửa descriptor/gói và gửi bản mới, không bỏ qua kiểm tra.
- PR không có khóa bí mật vẫn kiểm bình thường; fork PR lần đầu có thể cần người giữ kho cho phép chạy Actions.
- Push bot bị từ chối vì main vừa thay đổi: không rebase cặp JSON/chữ ký. Để lần chạy mới nhất xử lý main, hoặc chạy lại workflow.
- Push bot bị chặn bởi quy tắc nhánh: điều chỉnh quyền của bot theo chính sách kho; workflow không tự vượt quy tắc.
- Commit thành công nhưng deploy lỗi: cặp file trên main vẫn hợp lệ; khắc phục cấu hình Pages rồi chạy lại workflow. Chưa coi là app đã nhận cho đến khi deploy thành công.

## Kiểm tra tại máy

```powershell
python -m pip install -r .github/requirements.txt
python .github/scripts/build_index.py
```

Kiểm và ký bằng khóa nằm ngoài Git:

```powershell
python .github/scripts/build_index.py --sign --key-file "C:\Keys\KMedia\kmedia-repo.key"
```

Kiểm tra tĩnh và thử ngoại tuyến không thay cho một lượt chạy Actions thật. Sau khi triển khai thành công, đối chiếu cả index lẫn chữ ký ở Pages rồi mở Kho plugin trong app.
