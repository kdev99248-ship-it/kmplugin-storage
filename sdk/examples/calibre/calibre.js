// Calibre content server client: settings, digest / basic authentication,
// JSON requests, book metadata as LibraryItem (spec §6.1).
import { crypto, http, plugin, secrets } from "kmedia";

const FORMATS = ["epub", "txt"]; // what KMedia reads; others are not offered

/** What the settings form says, or null when no server is set. */
export async function settings() {
  const s = await plugin.settings();
  if (!s.server) return null;
  return {
    base: String(s.server).replace(/\/+$/, ""),
    lib: s.library ? "/" + encodeURIComponent(String(s.library).trim()) : "",
    user: s.user ? String(s.user) : "",
    password: s.user ? (await secrets.get("password")) ?? "" : "",
    progressColumn: normColumn(s.progressColumn),
    syncColumn: normColumn(s.syncColumn),
  };
}

function normColumn(c) {
  const t = String(c ?? "").trim();
  if (!t) return "";
  return t.startsWith("#") ? t : "#" + t;
}

// ---------- authentication ----------
// Calibre's default ("auto") is digest over http and basic over https; we
// learn which from the first 401 and keep the challenge for later requests.

let challenge = null; // {realm, nonce, qop, opaque, algorithm} once the server asked for digest
let basic = false;
let nc = 0;

function parseChallenge(h) {
  const out = {};
  for (const m of h.replace(/^\s*digest\s+/i, "").matchAll(/(\w+)=("([^"]*)"|[^,\s]*)/g)) out[m[1].toLowerCase()] = m[3] ?? m[2];
  return out;
}

const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

async function authorization(s, method, url) {
  if (!s.user) return null;
  if (basic) return "Basic " + btoa(String.fromCharCode(...new TextEncoder().encode(`${s.user}:${s.password}`)));
  if (!challenge) return null;
  const u = new URL(url);
  const uri = u.pathname + u.search;
  nc++;
  const ncHex = nc.toString(16).padStart(8, "0");
  const cnonce = hex(await crypto.randomBytes(8));
  const ha1 = await crypto.md5(`${s.user}:${challenge.realm}:${s.password}`);
  const ha2 = await crypto.md5(`${method}:${uri}`);
  const qop = challenge.qop ? "auth" : null;
  const response = qop
    ? await crypto.md5(`${ha1}:${challenge.nonce}:${ncHex}:${cnonce}:auth:${ha2}`)
    : await crypto.md5(`${ha1}:${challenge.nonce}:${ha2}`);
  let h = `Digest username="${s.user}", realm="${challenge.realm}", nonce="${challenge.nonce}", uri="${uri}", response="${response}"`;
  if (challenge.opaque) h += `, opaque="${challenge.opaque}"`;
  if (qop) h += `, qop=auth, nc=${ncHex}, cnonce="${cnonce}"`;
  if (challenge.algorithm) h += `, algorithm=${challenge.algorithm}`;
  return h;
}

function learn(res) {
  const h = res.headers["www-authenticate"] ?? "";
  if (/^\s*digest/i.test(h)) {
    challenge = parseChallenge(h);
    basic = false;
    nc = 0;
    return true;
  }
  if (/^\s*basic/i.test(h)) {
    basic = true;
    return true;
  }
  return false;
}

function httpError(status) {
  return Object.assign(new Error(`HTTP ${status}`), { code: "http", status });
}

/** A JSON request to the server; retries once with credentials after a 401. */
export async function request(s, path, { method = "GET", json } = {}) {
  const url = s.base + path;
  const send = async () => {
    const headers = { Accept: "application/json" };
    if (json !== undefined) headers["Content-Type"] = "application/json";
    const auth = await authorization(s, method, url);
    if (auth) headers.Authorization = auth;
    return http.fetch(url, { method, headers, body: json === undefined ? undefined : JSON.stringify(json), responseType: "text", cache: "no-store" });
  };
  let res = await send();
  if (res.status === 401 && s.user && learn(res)) res = await send();
  if (res.status >= 400) throw httpError(res.status);
  try {
    return JSON.parse(res.body);
  } catch {
    throw Object.assign(new Error("Máy chủ không trả về dữ liệu Calibre"), { code: "invalid" });
  }
}

/** Headers for a request the app makes itself (a download): credentials included. */
export async function headersFor(s, url) {
  if (s.user && !basic && !challenge) await request(s, "/ajax/library-info"); // learn the challenge first
  const auth = await authorization(s, "GET", url);
  return auth ? { Authorization: auth } : {};
}

// ---------- books ----------

/** A custom column's value in Calibre's metadata. */
export function column(b, name) {
  if (!name || !b) return undefined;
  const um = b.user_metadata?.[name];
  if (um && "#value#" in um) return um["#value#"];
  return b[name];
}

export function toItem(s, id, b) {
  if (!b) return null;
  const formats = (b.formats ?? [])
    .map((f) => String(f).toLowerCase())
    .filter((f) => FORMATS.includes(f))
    .map((format) => ({ format, size: b.format_metadata?.[format.toUpperCase()]?.size }));
  const progress = Number(column(b, s.progressColumn));
  return {
    id: String(id),
    title: b.title ?? "",
    authors: b.authors ?? [],
    // the app loads covers without our credentials: only offered when the server needs none
    cover: s.user ? undefined : `${s.base}/get/thumb/${id}${s.lib}?sz=300x400`,
    series: b.series ?? undefined,
    seriesIndex: b.series_index ?? undefined,
    tags: b.tags ?? [],
    formats,
    description: b.comments ?? undefined,
    updatedAt: b.last_modified ? Date.parse(b.last_modified) : undefined,
    progress: Number.isFinite(progress) && progress > 0 ? Math.min(1, progress / 100) : undefined,
  };
}

/** One page of a search; `sort`: Calibre field, `order`: "asc" / "desc". */
export async function search(s, { query = "", cursor = null, sort = "timestamp", order = "desc", num = 40 } = {}) {
  const offset = Number(cursor ?? 0);
  const q = new URLSearchParams({ query, num: String(num), offset: String(offset), sort, sort_order: order });
  const found = await request(s, `/ajax/search${s.lib}?${q}`);
  const ids = found.book_ids ?? [];
  if (ids.length === 0) return { items: [] };
  const books = await request(s, `/ajax/books${s.lib}?ids=${ids.join(",")}`);
  const items = ids.map((id) => toItem(s, id, books[id])).filter(Boolean);
  const next = offset + ids.length < (found.total_num ?? 0) ? String(offset + ids.length) : undefined;
  return { items, next };
}

export async function book(s, id) {
  const books = await request(s, `/ajax/books${s.lib}?ids=${encodeURIComponent(id)}`);
  return books[id] ?? null;
}

/** Writes fields of one book (needs write access on the server). */
export async function setFields(s, id, changes) {
  return request(s, `/cdb/set-fields/${encodeURIComponent(id)}${s.lib}`, { method: "POST", json: { changes, loaded_book_ids: [Number(id)] } });
}

/** "Tác giả - Tên.ext": KMedia reads title and author of a TXT book from its name in that order. */
export function fileName(item, format) {
  const author = item.authors?.[0];
  const name = (author ? `${author} - ${item.title}` : item.title).replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").slice(0, 150).trim() || "book";
  return `${name}.${format}`;
}
