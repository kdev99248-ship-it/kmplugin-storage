# Plugin dịch online (`translators`)

Plugin dịch cho KMedia dịch truyện qua một dịch vụ trên mạng, bên cạnh bộ dịch VietPhrase chạy trên máy. Nó là một `reader-extension` khai `contributes.translators` và export hàm `translate`. Mẫu chạy được: [`examples/libretranslate`](../examples/libretranslate/). Đặc tả: [spec §6.4](../spec.md).

> Cần KMedia **1.0.3** trở lên (bản có "Cách dịch chương" trong màn Từ điển). CLI `kmplug` 0.1.0 đi kèm kho chưa biết khoá `translators`, nên `kmplug check`/`pack` của bản đó báo manifest sai. Cần bản CLI mới hơn; trong lúc chờ, kiểm manifest bằng `python sdk/conformance/check.py` (xem [CLI](cli.md)).

## Người dùng thấy gì

1. Cài plugin như mọi plugin khác. Nếu dịch vụ cần máy chủ hoặc khoá, điền ở trang cài đặt của plugin.
2. Mở một truyện, vào **Dịch / song ngữ → Từ điển và cách dịch**. Thẻ **Cách dịch chương** liệt kê "VietPhrase trên máy" và từng bộ dịch online đã cài, kèm các tên miền mà plugin được phép gửi tới.
3. Khi chọn bộ dịch online, app **luôn** hỏi lại: chữ của chương sẽ được gửi tới đâu, chỉ áp dụng cho truyện này. Lựa chọn được lưu theo từng truyện. Phần "chung mọi sách" không bao giờ dịch online.
4. Từ đó, chế độ **Dịch** và **Song ngữ** khi đọc theo chương, cùng **Đọc to** ở chế độ Dịch, dùng plugin. Bản dịch từng chương được lưu trên máy, nên mở lại chương không gửi lại.

Tra nghĩa khi chạm cụm từ và bản dịch hiện ngay trong trang sách vẫn dùng VietPhrase. Hai tính năng này cần biết cụm Việt nào ứng với chữ Trung nào, điều mà dịch vụ online không trả về.

## Manifest

```json
{
  "kind": "reader-extension",
  "permissions": ["network:api.example.com"],
  "contributes": {
    "translators": [
      {"id": "main", "title": "Dịch vụ X", "from": ["zh"], "to": ["vi"], "maxChars": 3000}
    ],
    "settings": {"fields": [
      {"key": "apiKey", "type": "secret", "title": "API key"}
    ]}
  }
}
```

| Khoá | Bắt buộc | Ý nghĩa |
|---|---|---|
| `id` | có | Định danh trong plugin (chữ thường, số, `-`, `_`). Truyện lưu lựa chọn theo `<id plugin>/<id>`, nên đừng đổi sau khi phát hành. |
| `title` | có | Tên hiện trong thẻ Cách dịch chương, ≤ 40 ký tự. |
| `from`, `to` | không | Mã ngôn ngữ dịch được (`zh`, `vi`, `en`, `zh-CN`…). Bỏ trống nghĩa là không giới hạn. Hiện app luôn gửi `from: "zh"`, `to: "vi"`. |
| `maxChars` | không | Số ký tự tối đa của một lần gọi, 100–20000, mặc định 3000. Đặt theo giới hạn của dịch vụ. |

Một plugin khai tối đa 4 bộ dịch. Thiếu export `translate` thì gói bị từ chối lúc cài.

Quyền mạng xin như mọi plugin: `network:<tên miền>` cho dịch vụ cố định, `network:user-host` khi người dùng tự nhập máy chủ (cho cả `http` trong mạng nhà). Hộp hỏi ý người dùng liệt kê đúng các tên miền này, nên **xin ít nhất có thể**.

## Hàm `translate`

```js
import { http, secrets } from "kmedia";

export async function translate({ id, text, from, to }) {
  const key = await secrets.get("apiKey");
  const res = await http.fetch("https://api.example.com/v1/translate", {
    method: "POST",
    headers: key ? { Authorization: `Bearer ${key}` } : {},
    body: { text, source: from, target: to },
    responseType: "json",
    throwOnError: true,
  });
  return res.body.translation;
}
```

- **Đầu vào:** `text` là nhiều đoạn nối bằng `\n`, mỗi đoạn một dòng, tổng không quá `maxChars`. Đoạn dài hơn `maxChars` đã được app cắt ở cuối câu. `id` là `id` của bộ dịch, dùng khi một plugin có nhiều bộ.
- **Kết quả:** một chuỗi có **đúng số dòng** như `text`, hoặc một mảng chuỗi (mỗi phần tử một dòng). Sai số dòng không phải lỗi: app gửi lại từng đoạn một và ghép kết quả, chỉ chậm hơn và tốn lượt gọi hơn.
- **Lỗi:** ném `Error` với câu tiếng Việt người đọc hiểu được ("Chưa nhập API key…", "Dịch vụ đang giới hạn…"). App hiện câu đó dưới chương kèm nút **Dịch lại**. Đừng nuốt lỗi rồi trả chữ gốc: app sẽ lưu đó là bản dịch.
- **Giới hạn:** chạy như mọi lời gọi export (không có ngân sách CPU riêng như móc `transform`), nhưng `http.fetch` vẫn ≤ 60 yêu cầu mỗi phút mỗi plugin. Một chương thường tốn 2–5 lần gọi với `maxChars` 3000.
- **Không giữ trạng thái** trong biến toàn cục (engine có thể được giải phóng giữa hai lần gọi). Cache riêng, nếu cần, để trong `storage`.

## Quy tắc cho kho chính thức

Kho chính thức nhận plugin dịch khi:

- dịch vụ có API công khai và plugin dùng đúng điều khoản của nó (khoá của chính người dùng, máy chủ người dùng tự chạy như LibreTranslate, hoặc gói miễn phí có công bố);
- trang `homepage` nói rõ dịch vụ là gì, chữ được gửi tới đâu, dịch vụ có lưu chữ hay không (theo điều khoản của họ), và giới hạn miễn phí;
- plugin không gửi gì ngoài `text` cần dịch, không ghi log nội dung truyện.

Plugin gọi endpoint không chính thức (ví dụ trang web dịch miễn phí không có API công khai) có thể bị chặn bất cứ lúc nào và thường trái điều khoản dịch vụ. Những plugin đó thuộc kho cộng đồng, không vào kho chính thức.

## Extension dịch của vBook

Extension vBook loại dịch (`plugin.json` có `script.translate`) được KMedia nhập thành plugin dịch như trên: `translate.js` chạy nguyên trạng theo hợp đồng `execute(text, from, to, apiKey)`, khoá API (nếu có) lấy từ trường "API key" trong cài đặt plugin. Xem [Nhập extension vBook](vbook.md).
