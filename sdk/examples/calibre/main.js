// Calibre content server as a library source (spec §6.1), with screens built
// by kmedia.ui.library. Books go into KMedia's library with a source label;
// reading progress syncs both ways through a Calibre custom column.
import { library } from "kmedia";
import { bookDetails, browseScreen, errorMessage, errorStatus, needsServer } from "kmedia.ui.library";
import * as calibre from "./calibre.js";

async function conn() {
  const s = await calibre.settings();
  if (!s) throw Object.assign(new Error("Chưa nhập địa chỉ máy chủ Calibre"), { code: "invalid" });
  return s;
}

const SORTS = { recent: ["timestamp", "desc"], title: ["sort", "asc"], reading: ["last_modified", "desc"] };

async function page({ query = "", filter = "recent", cursor = null }) {
  const s = await conn();
  const [sort, order] = SORTS[filter] ?? SORTS.recent;
  let q = query;
  if (filter === "reading" && s.progressColumn) q = `${s.progressColumn}:>0 and ${s.progressColumn}:<100` + (query ? ` and (${query})` : "");
  return calibre.search(s, { query: q, cursor, sort, order });
}

// ---------- library-source contract (spec §6.1) ----------

export const browse = ({ cursor, filter } = {}) => page({ cursor, filter: filter?.sort ?? "recent" });
export const search = ({ query, cursor } = {}) => page({ query, cursor });

export async function details({ id }) {
  const s = await conn();
  const item = calibre.toItem(s, id, await calibre.book(s, id));
  if (!item) throw Object.assign(new Error("Không thấy sách này trên máy chủ"), { code: "http", status: 404 });
  return item;
}

export async function download({ id, format }) {
  const s = await conn();
  const item = await details({ id });
  const url = `${s.base}/get/${String(format).toUpperCase()}/${encodeURIComponent(id)}${s.lib}`;
  return { url, headers: await calibre.headersFor(s, url), fileName: calibre.fileName(item, String(format).toLowerCase()) };
}

/** Writes "% read" (and the exact position, if a sync column is set) to the book on the server. */
export async function pushProgress({ id, bookId, progress, locator, updatedAt }) {
  const s = await conn();
  if (!s.progressColumn && !s.syncColumn) return;
  const changes = {};
  if (s.progressColumn) changes[s.progressColumn] = Math.round(progress * 100);
  if (s.syncColumn) changes[s.syncColumn] = JSON.stringify({ p: progress, at: updatedAt, book: bookId, loc: locator ?? null });
  await calibre.setFields(s, id, changes);
}

/** The position the server has: exact when this file's position is in the sync column, else "% read" at the book's last change. */
export async function pullProgress({ id, bookId }) {
  const s = await conn();
  const b = await calibre.book(s, id);
  if (!b) return null;
  let sync = null;
  try {
    sync = s.syncColumn ? JSON.parse(calibre.column(b, s.syncColumn) ?? "null") : null;
  } catch {
    sync = null;
  }
  if (sync && typeof sync.p === "number" && typeof sync.at === "number") {
    return { progress: sync.p, updatedAt: sync.at, locator: sync.book === bookId && sync.loc ? sync.loc : undefined };
  }
  const pct = Number(calibre.column(b, s.progressColumn));
  if (!Number.isFinite(pct)) return null;
  return { progress: Math.min(1, Math.max(0, pct / 100)), updatedAt: Date.parse(b.last_modified) || 0 };
}

// ---------- screens ----------

const browser = browseScreen({
  id: "calibre",
  load: ({ query, filter, cursor }) => page({ query, filter, cursor }),
  filters: [
    { id: "recent", title: "Mới thêm" },
    { id: "title", title: "Theo tên" },
    { id: "reading", title: "Đang đọc" },
  ],
  search: { label: "Tìm trong Calibre", placeholder: "Tên sách, tác giả, nhãn" },
  detailScreen: "book",
  emptyTitle: "Thư viện Calibre trống",
});

export async function render(args) {
  if (!(await calibre.settings())) return needsServer("Chưa kết nối Calibre", "Mở cài đặt của plugin và nhập địa chỉ máy chủ nội dung Calibre (Calibre → Kết nối/chia sẻ → Bật máy chủ nội dung).");
  if (args.screen === "book") {
    try {
      const item = await details({ id: args.params?.id });
      return bookDetails(item, { formatText: (f) => `Thêm bản ${f.toUpperCase()} vào Tủ sách` });
    } catch (e) {
      return errorStatus(e, { title: "Không mở được sách", retryId: null });
    }
  }
  return browser.render(args);
}

export async function onEvent(args) {
  const mine = await browser.onEvent(args);
  if (mine) return mine;
  const { screen, id, params } = args;
  if (screen === "book" && id.startsWith("download:")) {
    const format = id.slice("download:".length);
    try {
      const link = await download({ id: params.id, format });
      const s = await conn();
      await library.add({ url: link.url, headers: link.headers, fileName: link.fileName, source: { id: String(params.id), url: `${s.base}/#book_id=${params.id}` } });
      return { toast: "Đã thêm vào Tủ sách" };
    } catch (e) {
      return { toast: errorMessage(e) };
    }
  }
  return {};
}
