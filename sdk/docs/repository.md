# Đưa plugin lên kho

## Kho là gì: danh sách + link, file ở chỗ bạn

Kho chỉ là **một file `index.json`** trên trang tĩnh: mô tả plugin kèm link tải và `sha256`. File `.kmplug` nằm ở chỗ bạn tự chọn (GitHub / Codeberg Releases, trang riêng). Kho không chứa file và không biết máy nào cài plugin gì: app chỉ tải nguyên `index.json` (khi người dùng mở "Kho plugin", bấm "Kiểm tra cập nhật", hoặc mỗi tuần nếu họ bật) và so phiên bản **trên máy**. Cài từ file trên máy luôn dùng được, có kho hay không. Schema: [`../schemas/index.schema.json`](../schemas/index.schema.json); mẫu: [`../examples/index/index.json`](../examples/index/index.json).

Khi tải một gói từ kho, app **từ chối** nếu: dung lượng hay SHA-256 khác bản ghi (chốt chặn chính: file bị đổi sau link, hoặc tài khoản lưu file bị chiếm); `id`, `version`, `kind`, `permissions`, `dependencies` trong gói khác bản ghi; hoặc chữ ký sai / khác khoá `key` của kho. Gói từ kho **phải ký**.

## Phát hành file `.kmplug` (GitHub / Codeberg Releases)

Xem [Ký và phát hành](signing.md): `kmplug pack … --key …`, đính file vào release, giữ link `https` cố định, không thay file sau khi đã đăng.

## Gửi PR vào kho chính thức

Kho chính thức là [kmplugin-storage](https://github.com/kdev99248-ship-it/kmplugin-storage); app đọc `https://kdev99248-ship-it.github.io/kmplugin-storage/index.json` cùng chữ ký `.sig`. Kho nhận **nguồn thư viện, mở rộng trình đọc và thư viện**; **không nhận nguồn nội dung** (truyện online). Gửi Pull Request thêm hoặc sửa **một** file `plugins/<id>.json`:

```json
{
  "id": "io.github.alice.tratu",
  "homepage": "https://github.com/alice/tratu",
  "versions": [
    {"url": "https://github.com/alice/tratu/releases/download/v1.1.0/tratu-1.1.0.kmplug", "released": "2026-12-01"},
    {"url": "https://github.com/alice/tratu/releases/download/v1.0.0/tratu-1.0.0.kmplug", "released": "2026-11-25"}
  ]
}
```

Chỉ ghi `id`, link và ngày (tuỳ chọn: `icon`, `homepage`, `languages`, `nsfw`). Tên, loại, tác giả, mô tả, khoá, quyền, phụ thuộc, `sha256`, `size` đều do công cụ dựng danh sách lấy từ chính gói. Trước khi gửi, thử trên máy:

```
kmplug index <thư mục kho> --official
```

(`<thư mục kho>` có `repo.json` và `plugins/*.json`; lệnh ghi `site/index.json`.) Bộ kiểm từ chối khi: không tải được gói; gói sai đặc tả hoặc chưa ký; `id` khác tên file; các phiên bản ký bằng khoá khác nhau; là nguồn nội dung; hoặc **file sau một link đã đăng bị thay** (giữ danh sách đã phát hành trong `site/index.json` trước khi dựng để kiểm hash đã ghim).

Kho đã có [workflow kiểm/ký/phát hành](../../docs/automation.md). PR được kiểm mà không có khóa bí mật. Sau merge, job main ký bằng khóa kho hiện có, kiểm Ed25519 rồi commit và deploy **cả `index.json` và `index.json.sig`** nếu cấu hình GitHub đầy đủ. Merge descriptor chưa bảo đảm app có danh sách mới khi job hoặc deployment thất bại; xem [quy trình kiểm sau phát hành](../../docs/maintaining.md).

## Lập kho riêng (nguồn nội dung)

Ai cũng lập được kho: tạo repo với `repo.json` (`{"name", "homepage"?}`) và `plugins/<id>.json` như trên, rồi:

```
kmplug keygen repo.key
kmplug index <thư mục> --key repo.key        # không có --official: nhận cả nguồn nội dung
```

Lệnh tải từng gói, kiểm như app, ghi `site/index.json` và `site/index.json.sig` (chữ ký kho). Đưa thư mục `site/` lên trang tĩnh `https` (GitHub Pages…). Người dùng thêm kho bằng URL `index.json` ở trang "Kho plugin"; app hiện tên kho, số plugin và lời cảnh báo rằng plugin trong kho đó do người khác duyệt, và nhớ khoá của kho: chữ ký sai về sau thì bản danh sách đó không được dùng. Cùng `id` ở hai kho: cùng khoá ký thì coi là một plugin (lấy bản cao hơn), khác khoá thì hiện cả hai để người dùng chọn.

## Cập nhật, thu hồi

**Cập nhật:** phát hành file mới với `version` cao hơn, ký **cùng khoá**, rồi thêm một mục `versions` (mới nhất trước) vào `plugins/<id>.json`. Người dùng thấy bản mới khi kiểm tra cập nhật.

**Thu hồi** (lỗi nghiêm trọng, lộ khoá…): thêm `"revoked": {"reason": "…"}` vào cả plugin hoặc vào một phiên bản. Lần tải danh sách sau, app **tắt** bản đã cài bị thu hồi, hiện lý do, cho người dùng gỡ hoặc cập nhật lên bản không bị thu hồi; bản bị thu hồi không cài được nữa. Thu hồi chỉ có hiệu lực với plugin cài từ kho đó.
