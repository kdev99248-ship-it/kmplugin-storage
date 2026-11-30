// "Sách nói": plays audio files listed by the user's own server (media.play) and
// reads a text aloud with the app's voice (reader.speak). The app plays in a
// foreground media service, so it goes on with the screen off, and the stream can
// only reach the server the user typed (spec §4, §5.7).
import { http, media, plugin, reader, ui } from "kmedia";

async function books() {
  const { server } = await plugin.settings();
  if (!server) throw { code: "settings", message: "Chưa nhập địa chỉ máy chủ ở trang cài đặt của plugin." };
  const base = server.replace(/\/+$/, "");
  const res = await http.fetch(`${base}/audiobooks.json`, { responseType: "json", throwOnError: true, timeoutMs: 10000 });
  return (Array.isArray(res.body) ? res.body : []).map((b, i) => ({
    id: String(i),
    title: String(b.title ?? "Không tên"),
    author: b.author ? String(b.author) : undefined,
    url: new URL(String(b.url), base + "/").toString(),
  }));
}

function clock(ms) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export async function render({ screen, state }) {
  if (screen !== "home") return ui.status("error", "Không có màn này");
  const now = await media.state();
  const children = [];
  if (now.title) {
    children.push({
      type: "card",
      title: "Đang phát",
      children: [
        ui.text(now.title, { style: "title" }),
        ui.text(now.error ? "Lỗi: " + now.error : `${clock(now.positionMs)}${now.durationMs ? " / " + clock(now.durationMs) : ""}`, { style: "caption" }),
        ui.row([
          ui.button("toggle", now.playing ? "Tạm dừng" : "Tiếp tục", { variant: "filled" }),
          ui.button("stop", "Dừng", { variant: "outlined" }),
          ui.button("refresh", "Làm mới", { variant: "text" }),
        ], { gap: 8 }),
      ],
    });
  }
  let list;
  try {
    const items = await books();
    list = items.length
      ? { type: "list", id: "books", items: items.map((b) => ({ id: b.id, title: b.title, subtitle: b.author })) }
      : ui.status("empty", "Chưa có sách nói", "Máy chủ chưa liệt kê file nào trong audiobooks.json.");
  } catch (e) {
    list = ui.status("error", "Không lấy được danh sách", e.code === "settings" ? e.message : String(e.message ?? e));
  }
  children.push(list);
  children.push(ui.divider ? ui.divider() : { type: "divider" });
  children.push({
    type: "card",
    title: "Đọc to bằng giọng của app",
    children: [
      { type: "textField", id: "speakText", label: "Đoạn chữ", value: state?.speakText ?? "Xin chào, đây là giọng đọc của KMedia.", singleLine: false },
      ui.button("speak", "Đọc to", { variant: "outlined" }),
    ],
  });
  return ui.column(children, { gap: 12, padding: 16 });
}

export async function onEvent({ id, event, value, state }) {
  const next = { ...(state ?? {}) };
  // a list sends "tap" with the item's id (docs/ui.md)
  if (id === "books" && event === "tap") {
    const b = (await books()).find((x) => x.id === value?.itemId);
    if (b) await media.play({ url: b.url, title: b.title, artist: b.author });
    return { state: next };
  }
  if (id === "toggle") {
    const now = await media.state();
    if (now.playing) await media.pause(); else await media.resume();
  } else if (id === "stop") {
    await media.stop();
  } else if (id === "speakText" && event === "change") {
    next.speakText = String(value ?? "");
  } else if (id === "speak") {
    const text = String(next.speakText ?? "").trim();
    if (text) await reader.speak(text);
  }
  return { state: next };
}
