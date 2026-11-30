// "Tra từ": a selection action that looks the selected word up in a MediaWiki
// dictionary wiki (Vietnamese Wiktionary by default) and shows the entry in a panel over the page
// (spec §6.4). The lookup runs in onSelection, so the panel opens with the
// answer; the panel only draws what was stored.
import { http, plugin, storage, ui } from "kmedia";

export async function onSelection({ id, text }) {
  if (id !== "lookup") return;
  const word = text.trim().split(/\s+/).slice(0, 4).join(" ").slice(0, 60);
  if (!word) return;
  await ui.toast("Đang tra “" + word + "”…");
  const { server, maxChars = 1200 } = await plugin.settings();
  let result;
  try {
    if (!server) throw { code: "settings", message: "Chưa nhập địa chỉ wiki ở trang cài đặt của plugin (ví dụ https://vi.wiktionary.org)." };
    result = await lookup(server, word, maxChars);
  } catch (e) {
    result = { error: e.code === "network" ? "Không có mạng." : e.code === "settings" ? e.message : "Không tra được: " + String(e.message) };
  }
  await storage.set("last", { word, ...result });
  await plugin.openScreen("panel:meaning", { word });
}

async function lookup(server, word, maxChars) {
  const url = `${server.replace(/\/+$/, "")}/w/api.php?action=query&prop=extracts&explaintext=1&exsectionformat=plain&redirects=1&format=json&titles=${encodeURIComponent(word)}`;
  const res = await http.fetch(url, { responseType: "json", throwOnError: true, timeoutMs: 10000 });
  const pages = Object.values(res.body?.query?.pages ?? {});
  const page = pages.find((p) => typeof p.extract === "string" && p.extract.trim());
  if (!page) return { missing: true };
  return { title: page.title, extract: tidy(page.extract, maxChars) };
}

/** Drops empty lines, cuts to [max] characters at a line end. */
function tidy(text, max) {
  const lines = text.split("\n").map((l) => l.trim()).filter((l) => l.length > 0);
  let out = "";
  for (const l of lines) {
    if (out.length + l.length > max) break;
    out += (out ? "\n" : "") + l;
  }
  return out || lines[0].slice(0, max);
}

export async function render({ screen, params }) {
  if (screen !== "panel:meaning") return ui.status("error", "Không có màn này");
  const last = await storage.get("last");
  if (!last || (params?.word && last.word !== params.word)) {
    return ui.status("empty", "Chưa chọn từ nào", "Chọn một từ trong sách rồi bấm Tra.");
  }
  if (last.error) return ui.status("error", "Không tra được", last.error);
  if (last.missing) return ui.status("empty", `Không thấy “${last.word}”`, "Từ điển Wiktionary tiếng Việt chưa có mục này.");
  return {
    type: "column",
    gap: 8,
    padding: 16,
    children: [
      ui.text(last.title ?? last.word, { style: "title" }),
      ...last.extract.split("\n").map((line) => ui.text(line, { style: "body" })),
      ui.text("Nguồn: Wiktionary tiếng Việt (CC BY-SA)", { style: "caption" }),
    ],
  };
}

export async function onEvent({ state }) {
  return { state };
}
