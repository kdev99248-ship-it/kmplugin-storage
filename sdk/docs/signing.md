# Ký và phát hành

Gói đã ký cài được trên mọi máy; gói **chưa ký chỉ cài được ở chế độ nhà phát triển**, mang nhãn "Chưa ký". Gói đưa lên kho **phải** ký. Chữ ký Ed25519 nằm trong `signature.json` ở gốc gói.

## Tạo khoá

```
kmplug keygen alice.key
```

Ghi một khoá bí mật (32 byte, base64) vào `alice.key` và in **dấu vân tay** (16 ký tự hex đầu của SHA-256 khoá công khai), ví dụ `3f2a9c0d11e4b7a8`. Lệnh không ghi đè file có sẵn. Dùng **một khoá cho mọi plugin của bạn** cũng được, hay mỗi plugin một khoá: tuỳ bạn, nhưng mỗi plugin chỉ có một khoá hợp lệ (xem dưới).

## Ký gói

Ký ngay khi đóng gói:

```
kmplug pack tratu --key alice.key -o tratu-1.0.0.kmplug
```

hoặc ký (ký lại) gói có sẵn, giữ nguyên `deps/`:

```
kmplug sign tratu-1.0.0.kmplug --key alice.key
```

`kmplug check tratu-1.0.0.kmplug` in dấu vân tay của khoá đã ký. Chữ ký phủ **mọi file trong gói trừ `signature.json` và `deps/`** (bảng băm SHA-256 từng file, spec §9); sửa một byte của gói đã ký là chữ ký sai và app từ chối. Mỗi gói trong `deps/` mang chữ ký của tác giả thư viện, không phải của bạn.

## Giữ khoá: mất khoá là mất đường cập nhật

App **nhớ khoá lần đầu** cài mỗi `id`; bản sau phải ký bằng cùng khoá, khác khoá thì từ chối (người dùng phải gỡ plugin trước, kèm cảnh báo, và mất dữ liệu của plugin). Hệ quả:

- **Sao lưu khoá** ở chỗ an toàn (ví dụ trình quản lý mật khẩu). Mất khoá thì không phát hành được bản cập nhật cho người đang dùng.
- **Lộ khoá** thì người khác ký được "bản cập nhật" của bạn. Giữ file khoá ngoài repo (`init` đã ghi `*.key` vào `.gitignore`); trong CI, đặt khoá làm secret, đừng commit.
- Khoá của kho ([Đưa plugin lên kho](repository.md)) là khoá khác, của người giữ kho.

## Phát hành trên GitHub Releases / Codeberg

Kho chỉ lưu danh sách và link; **file `.kmplug` do bạn tự đăng**. Cách đơn giản:

1. Tăng `version` trong `manifest.json` (SemVer; app nhận bản mới hơn hoặc bằng, hỏi khi hạ).
2. `kmplug pack <thư mục> --key alice.key -o <id>-<version>.kmplug`.
3. Tạo release (tag `v<version>`) và đính file `.kmplug` vào, ví dụ `gh release create v1.1.0 tratu-1.1.0.kmplug`.
4. Link `https://github.com/<bạn>/<repo>/releases/download/v1.1.0/tratu-1.1.0.kmplug` là link **cố định** của phiên bản đó. **Đừng thay file sau khi đã đăng**: kho ghim mỗi link bằng SHA-256, thay file thì app và CI từ chối. Có sửa thì phát hành `version` mới.
5. Gửi link vào kho ([Đưa plugin lên kho](repository.md)), hoặc đưa trực tiếp file cho người dùng (cài từ file luôn dùng được).

Codeberg (hoặc trang riêng) làm tương tự; điều kiện duy nhất là link `https` tải được trực tiếp ra file.
