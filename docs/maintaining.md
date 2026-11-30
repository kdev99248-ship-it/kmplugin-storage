# Người giữ kho: kiểm tra, ký và phát hành

## Chọn đúng quy trình hiện có

Repo đã có workflow [Publish plugin index](../.github/workflows/publish-index.yml) và script [build_index.py](../.github/scripts/build_index.py). Chúng dùng CLI Windows được ghim hash trong repo, kiểm chữ ký Ed25519 độc lập và phát hành cặp index lên Pages. Xem [hướng dẫn thiết lập/tự động hóa](automation.md) để đặt secret và cấu hình Pages.

**Có file workflow chưa có nghĩa deployment đã thành công.** Sau mỗi lần phát hành, kiểm kết quả Actions, cặp file công khai và app. Trạng thái của cấu hình secret/Pages nằm trên GitHub, không suy ra chỉ từ việc clone source.

## Một PR plugin đi qua những bước nào?

1. Tác giả gửi `plugins/<id>.json` trỏ tới gói đã ký, URL cố định theo phiên bản.
2. Job PR tải và kiểm gói theo baseline tin cậy của nhánh đích; không nhận khóa ký và không phát hành. Fork PR có thể cần người giữ kho cho phép Actions chạy.
3. Người giữ kho xem loại plugin, quyền, nguồn gói, thông tin tác giả và phạm vi thay đổi. Kho chính thức không nhận `content-source`.
4. Sau merge, job main dựng danh sách, ký bằng khóa kho hiện có, kiểm lại chữ ký/dấu vân tay và commit **cả hai** `index.json`, `index.json.sig`.
5. Cùng kết quả đã kiểm được tải lên GitHub Pages. Chỉ sau deployment thành công và kiểm URL thật mới coi lần phát hành hoàn tất.

Workflow lọc đường dẫn: chỉ sửa Markdown không tự dựng index; thay đổi `tools/kmplug/**` có thể kích hoạt job. Khi thêm ZIP/hướng dẫn CLI lần đầu, kiểm job có chạy và cấu hình secret đã đúng. Nếu cần chạy lại, chọn Actions → Publish plugin index → Run workflow → `main`.

## Kiểm tra trước khi merge

- Descriptor có tên file khớp `id`, version mới đứng trước và không sửa file ở URL đã ghim.
- Khóa ký plugin nhất quán với bản cũ; thư viện kèm theo giữ chữ ký gốc.
- PR chỉ thay phạm vi cần thiết; không có `.key`, tài khoản, dữ liệu đọc hoặc gói nội dung không thuộc kho chính thức.
- Kiểm tự động đạt, và plugin mới đã được thử trên bản KMedia đích ở các luồng cần thiết. Kiểm schema không thay thế dùng thật.
- Khi nâng CLI: cập nhật hash ghim, EXE, ZIP, SHA256SUMS và bảng tương thích cùng nhau; chạy lại kiểm thư viện/khóa.

## Chạy kiểm tại máy

Từ gốc clone repo Windows, cần Python và dependency ghi trong repo:

```powershell
python -m pip install -r .github/requirements.txt
python -m unittest discover -s .github/tests -v
python .github/scripts/build_index.py
```

Lệnh cuối kiểm baseline và dựng vào `site/`, có tải các URL plugin. Nếu mạng lỗi thì không dùng kết quả đó để phát hành. Không gửi thư mục `site/` vào PR tác giả.

Nếu người giữ kho cần ký thủ công để kiểm, dùng **khóa kho hiện có** ngoài Git:

```powershell
python .github/scripts/build_index.py --sign --key-file "C:\thu-muc-bi-mat\kmedia-repo.key"
```

Khóa kho khác khóa plugin; dấu vân tay kho chính thức app ghim là `7d18370ac13dfd36`. Không tạo khóa mới để vượt lỗi cấu hình. Không sửa JSON sau khi ký, không trộn index của một lần dựng với chữ ký lần khác. Xem [chi tiết automation](automation.md) trước khi thao tác phát hành thủ công.

## Xác minh sau phát hành

Tải cả hai file:

```text
https://kdev99248-ship-it.github.io/kmplugin-storage/index.json
https://kdev99248-ship-it.github.io/kmplugin-storage/index.json.sig
```

Kiểm chữ ký của đúng byte JSON với khóa công khai trong envelope và dấu vân tay đã ghim; so với artifact cùng lần dựng. Xem danh sách có đúng plugin/version, hash, quyền và URL mong đợi. Mở Kho plugin trong KMedia, kiểm cập nhật rồi thử cài/cập nhật bản mục tiêu.

Nếu commit index thành công nhưng deploy lỗi, chưa coi app đã nhận bản mới. Sửa cấu hình Pages rồi chạy lại workflow. Nếu main thay đổi đồng thời và push bị từ chối, chạy lại trên main mới nhất; không force push, không rebase/chỉnh tay cặp file đã ký.

## Chỉ sửa tài liệu

Kiểm link Markdown và ví dụ lệnh, rồi commit những file tài liệu cần thiết. Giữ nguyên hai file index và chữ ký nếu không phát hành danh sách plugin. SDK/API có thể phát triển nhanh hơn binary CLI: tài liệu bắt đầu phải luôn ghi rõ lệnh nào bản CLI đi kèm thật sự có.
