// Status panels and plain-language error messages (spec §5.2 codes).
import { clip } from "./text.js";

/** The message to show for an error a plugin caught (a KMediaError or any Error). */
export function errorMessage(e) {
  switch (e?.code) {
    case "network":
      return "Không kết nối được máy chủ. Kiểm tra mạng và địa chỉ máy chủ.";
    case "timeout":
      return "Máy chủ trả lời quá chậm. Thử lại sau.";
    case "host_not_allowed":
      return "Plugin không được phép kết nối tới địa chỉ này.";
    case "permission_denied":
      return "Plugin chưa có quyền làm việc này. Bật lại quyền ở trang plugin.";
    case "quota":
      return "Plugin gửi quá nhiều yêu cầu. Đợi một phút rồi thử lại.";
    case "cancelled":
      return "Đã huỷ.";
    case "http":
      if (e.status === 401 || e.status === 403) return "Máy chủ từ chối: kiểm tra tên đăng nhập và mật khẩu.";
      if (e.status === 404) return "Máy chủ không có nội dung này (404).";
      if (e.status >= 500) return `Máy chủ đang lỗi (${e.status}). Thử lại sau.`;
      return `Máy chủ trả lỗi ${e.status ?? ""}.`.trim();
    default:
      return clip(e?.message || String(e ?? "Lỗi không rõ"), 300);
  }
}

/** An error panel with a retry button (event `tap` on `retryId`). */
export function errorStatus(e, { title = "Có lỗi", retryId = "retry", retryText = "Thử lại" } = {}) {
  const node = { type: "status", kind: "error", title: clip(title, 100), text: clip(errorMessage(e), 500) };
  if (retryId) node.action = { id: retryId, text: clip(retryText, 40) };
  return node;
}

/** An empty panel; `action` is an optional `{id, text}`. */
export function emptyStatus(title = "Chưa có gì", text, action) {
  const node = { type: "status", kind: "empty", title: clip(title, 100) };
  if (text) node.text = clip(text, 500);
  if (action) node.action = { id: action.id, text: clip(action.text, 40) };
  return node;
}

export function loadingStatus(title = "Đang tải…") {
  return { type: "status", kind: "loading", title: clip(title, 100) };
}

/**
 * Shown while the server is not set in the plugin's settings form. Its action
 * (`open-settings`) is answered by [commonEvent], which opens the plugin page.
 */
export function needsServer(title = "Chưa có máy chủ", text = "Mở cài đặt của plugin, nhập địa chỉ máy chủ và tài khoản.") {
  return emptyStatus(title, text, { id: "open-settings", text: "Mở cài đặt" });
}

/** Answers the events of this library's panels that need no plugin code; `null` for others. */
export function commonEvent({ id }) {
  if (id === "open-settings") return { navigate: { screen: "settings" } };
  return null;
}
