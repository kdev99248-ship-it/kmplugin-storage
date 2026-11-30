# kmplug dùng cho GitHub Actions

- Nền tảng: Windows x64; CLI 0.1.0.
- File: `kmplug.exe` (3.442.176 byte).
- SHA-256: `b453480c77b9e0d3652f32b28cbc0292a8975978ae3a16e7abd15b04a52e3a14`.
- Nguồn tại máy: bản CLI KMedia đã được dùng để kiểm gói và tạo index, sao chép nguyên byte.
- File này là công cụ CLI, không phải plugin và không chứa khóa ký.

Workflow kiểm hash trước khi gọi công cụ. Cập nhật binary và hash trong `.github/scripts/build_index.py` cùng một PR được người giữ kho xem xét.
