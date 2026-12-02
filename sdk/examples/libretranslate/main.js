// "Dịch bằng LibreTranslate": an online translator (contributes.translators, spec §6.4).
//
// The app calls translate({id, text, from, to}) with several paragraphs joined by "\n"
// (at most maxChars characters) and needs back the same number of lines. LibreTranslate
// keeps line breaks, so one request per call is enough; if a server ever merges lines,
// the app notices and asks again paragraph by paragraph.
//
// The server is the one the user typed in the settings (permission network:user-host),
// so nothing is sent anywhere else. The app only calls this for a story the user switched
// to this translator, after telling them where the text goes.
import { http, plugin, secrets } from "kmedia";

export async function translate({ text, from, to }) {
  const { server } = await plugin.settings();
  if (!server) {
    throw new Error("Chưa nhập máy chủ LibreTranslate ở trang cài đặt của plugin.");
  }
  const apiKey = await secrets.get("apiKey");
  const body = { q: text, source: code(from), target: code(to), format: "text" };
  if (apiKey) body.api_key = apiKey;
  const res = await http.fetch(`${server.replace(/\/+$/, "")}/translate`, {
    method: "POST",
    body,
    responseType: "json",
    timeoutMs: 60000,
  });
  if (res.status === 429) throw new Error("Máy chủ dịch đang giới hạn số lần gọi, thử lại sau.");
  if (res.status === 403) throw new Error("Máy chủ từ chối: kiểm tra API key.");
  if (res.status >= 400) throw new Error(`Máy chủ dịch trả lỗi ${res.status}.`);
  const translated = res.body?.translatedText;
  if (typeof translated !== "string") throw new Error("Máy chủ không trả bản dịch.");
  return translated;
}

/** KMedia sends short codes (zh, vi); a region variant (zh-CN) becomes the base code LibreTranslate knows. */
function code(lang) {
  return String(lang || "").split("-")[0] || "auto";
}
