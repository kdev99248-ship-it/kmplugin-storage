// kmedia.compat.vbook 2.0: runs imported vBook extensions (TV.7/TV.8).
//
// The importer (core/bigtext-plugin/src/vbook.rs) stores the extension's
// script files as strings, with `load('x.js')` and static config already
// substituted, and generates a main.js that calls `createVbook(...)`. This
// library compiles each file in its own scope with the synchronous vBook API
// (./runtime.js) and maps vBook's script contract onto KMedia's content source
// (plugin-sdk/spec.md §6.2):
//
//   popular/latest  → the tabs home.js returns ({title, input, script}); the
//                     tab's script runs as execute(input, pageToken)
//   search          → search.js execute(query, pageToken)
//   details         → detail.js execute(url)
//   chapters        → page.js execute(url) gives TOC page URLs, toc.js runs on
//                     each; without page.js toc.js runs on the book URL
//   chapter         → chap.js execute(url): HTML for novels, image list for comics
//
// vBook pages are opaque tokens (`data2`, "" = last page) while KMedia asks
// for page numbers, so the tokens of each list are remembered per context and
// earlier pages are walked again when a context lost them.
import * as kmedia from "kmedia";
import { compile, createGlobals, GLOBAL_NAMES } from "./runtime.js";
import { Html } from "./html.js";

export { Html } from "./html.js";
export { createGlobals, compile, GLOBAL_NAMES } from "./runtime.js";
export const VERSION = "2.2.0";

const { KMediaError } = kmedia;
const MAX_PAGE_WALK = 30;
const MAX_TOC_PAGES = 500;

function trimUrl(value) {
  const text = String(value ?? "").trim();
  return /^https?:\/\//i.test(text) ? text.replace(/\/+$/, "") : text;
}

/** Joins a relative link to the item's host, else the extension's source. */
function absolute(link, host, source) {
  const text = String(link ?? "").trim();
  if (!text) return "";
  if (/^https?:\/\//i.test(text)) return text;
  if (text.startsWith("//")) return `https:${text}`;
  for (const base of [host, source]) {
    if (!base) continue;
    try { return new URL(text, /^https?:\/\//i.test(base) ? base : `https://${base}`).toString(); } catch (_) { /* next base */ }
  }
  return text;
}

function plainText(markup) {
  const text = String(markup ?? "");
  if (!/[<&]/.test(text)) return text.trim();
  const marked = text.replace(/<br\s*\/?>/gi, "").replace(/<\/?(?:p|div|li|h[1-6]|blockquote|section|article|pre|tr)\b[^>]*>/gi, "");
  return Html.parse(marked).text().split("").map((x) => x.trim()).filter(Boolean).join("\n");
}

function paragraphsOf(markup) {
  return plainText(markup).split("\n").map((x) => x.trim()).filter(Boolean);
}

function hasNext(token) {
  return token != null && token !== false && String(token) !== "";
}

/**
 * `scripts`: file name (as in plugin.json, e.g. "home.js") → source.
 * `mapping`: vBook function (home, search, detail, page, toc, chap, genre, translate) → file.
 * `source`: the extension's base URL; `type`: "novel" | "comic".
 */
export function createVbook({ scripts, mapping, source = "", type = "novel", config = {}, name = "vBook", crypto }) {
  const files = new Map(Object.entries(scripts ?? {}));
  const compiled = new Map();
  const runtime = createGlobals({ config, name, crypto });
  const args = GLOBAL_NAMES.map((n) => runtime.globals[n]);
  const tokens = new Map();
  let tabsCache = null;

  function fileOf(script) {
    const raw = String(script ?? "").replace(/^\.?\/?(?:src\/)?/, "");
    if (files.has(raw)) return raw;
    if (files.has(`${raw}.js`)) return `${raw}.js`;
    throw new KMediaError("invalid", `Extension không có script ${script}`);
  }

  function executeOf(file) {
    if (!compiled.has(file)) {
      let factory;
      try { factory = compile(files.get(file), file); } catch (e) { throw new KMediaError("invalid", `${file}: ${e?.message ?? e}`); }
      compiled.set(file, factory(...args));
    }
    const execute = compiled.get(file);
    if (typeof execute !== "function") throw new KMediaError("invalid", `${file} không có hàm execute`);
    return execute;
  }

  /** Runs `script` (a file name or a plugin.json function name) and returns the success envelope. */
  function run(script, ...input) {
    const file = mapping?.[script] ? fileOf(mapping[script]) : fileOf(script);
    runtime.state.lastError = null;
    // vBook passes every argument as a string
    const raw = executeOf(file)(...input.map((x) => (x == null ? "" : String(x))));
    const result = typeof raw === "string" ? safeJson(raw) : raw;
    if (result && Number(result.code) === 0) return result;
    const why = result && result.code != null ? String(result.data ?? "lỗi không rõ") : "script trả về null";
    const network = runtime.state.lastError ? ` (mạng: ${runtime.state.lastError})` : "";
    throw new KMediaError(runtime.state.lastError ? "network" : "invalid", `${file}: ${why}${network}`);
  }

  function runClean(script, ...input) {
    try { return run(script, ...input); } finally { runtime.cleanup(); }
  }

  function safeJson(text) {
    try { return JSON.parse(text); } catch (_) { return { code: 0, data: text }; }
  }

  function storyItems(data) {
    const seen = new Set();
    const items = [];
    for (const x of Array.isArray(data) ? data : []) {
      if (!x || typeof x !== "object") continue;
      const id = trimUrl(absolute(x.link ?? x.url, x.host, source));
      const title = String(x.name ?? x.title ?? "").trim();
      if (!id || !title || seen.has(id)) continue;
      seen.add(id);
      const item = { id, title };
      const cover = absolute(x.cover, x.host, source);
      if (/^https?:\/\//.test(cover)) item.cover = cover;
      if (x.description) item.description = plainText(x.description).slice(0, 500);
      if (x.author) item.author = String(x.author);
      items.push(item);
    }
    return items;
  }

  /** Page `page` (1-based) of a token-paged list; `call(token)` runs the script. */
  function paged(key, page, call) {
    const known = tokens.get(key) ?? [""];
    tokens.set(key, known);
    const wanted = Math.max(1, Math.trunc(Number(page) || 1));
    if (wanted - 1 >= known.length) {
      // the context lost later tokens: walk from the last one known
      if (wanted - known.length > MAX_PAGE_WALK) throw new KMediaError("invalid", "Trang quá xa; hãy tải lại từ trang 1");
      while (known.length < wanted) {
        const index = known.length - 1;
        const step = call(known[index]);
        if (!hasNext(step.data2)) return { items: [], hasMore: false };
        known.push(String(step.data2));
      }
    }
    const result = call(known[wanted - 1]);
    const more = hasNext(result.data2);
    if (more) known[wanted] = String(result.data2);
    return { items: storyItems(result.data), hasMore: more };
  }

  function tabs() {
    if (tabsCache) return tabsCache;
    const list = [];
    for (const fn of ["home", "genre"]) {
      if (!mapping?.[fn]) continue;
      const value = runClean(fn);
      for (const tab of Array.isArray(value.data) ? value.data : []) {
        if (!tab || !tab.script || tab.type === "explore") continue;
        list.push({ title: String(tab.title ?? ""), input: tab.input ?? "", script: String(tab.script) });
      }
      if (list.length) break;
    }
    tabsCache = list;
    return list;
  }

  function browse(tabIndex, page) {
    const all = tabs();
    if (!all.length) {
      if (mapping?.search) return search({ query: "", page });
      throw new KMediaError("unavailable", "Extension không có trang chủ (home.js) dùng được");
    }
    const tab = all[Math.min(tabIndex, all.length - 1)];
    const input = trimUrl(tab.input);
    return paged(`tab|${tab.script}|${input}`, page, (token) => runClean(tab.script, input, token));
  }

  function popular({ page } = {}) { return browse(0, page); }
  function latest({ page } = {}) { return browse(1, page); }

  function search({ query = "", page } = {}) {
    if (!mapping?.search) throw new KMediaError("unavailable", "Extension không có search.js");
    const q = String(query);
    return paged(`search|${q}`, page, (token) => runClean("search", q, token));
  }

  function details({ id } = {}) {
    const url = trimUrl(id);
    const value = runClean("detail", url);
    const x = value.data && typeof value.data === "object" ? value.data : {};
    const story = { id: url, title: String(x.name ?? x.title ?? url) };
    if (x.author) story.author = String(x.author);
    const cover = absolute(x.cover, x.host, source);
    if (/^https?:\/\//.test(cover)) story.cover = cover;
    const description = [x.description, x.detail].filter(Boolean).map(plainText).filter(Boolean).join("\n\n");
    if (description) story.description = description;
    const ongoing = x.ongoing === true || x.ongoing === "true" ? "ongoing" : x.ongoing === false || x.ongoing === "false" ? "completed" : "unknown";
    story.status = ongoing;
    if (Array.isArray(x.genres)) story.genres = x.genres.map((g) => String(g?.title ?? g ?? "")).filter(Boolean).slice(0, 30);
    return story;
  }

  function tocEntries(url) {
    const value = runClean("toc", url);
    return Array.isArray(value.data) ? value.data : [];
  }

  function chapters({ id } = {}) {
    const url = trimUrl(id);
    let raw = [];
    if (mapping?.page) {
      const pages = runClean("page", url).data;
      const list = (Array.isArray(pages) ? pages : []).map((p) => trimUrl(absolute(p, null, source))).filter(Boolean);
      if (!list.length) throw new KMediaError("invalid", "page.js không trả trang mục lục nào");
      if (list.length > MAX_TOC_PAGES) throw new KMediaError("quota", `Mục lục có quá nhiều trang (${list.length})`);
      for (const pageUrl of list) {
        const part = tocEntries(pageUrl);
        if (!part.length) throw new KMediaError("invalid", `toc.js không có chương ở ${pageUrl}`);
        raw.push(...part);
      }
    } else {
      raw = tocEntries(url);
    }
    const seen = new Set();
    const out = [];
    for (const x of raw) {
      if (!x || typeof x !== "object" || x.type === "section") continue;
      const chapterId = trimUrl(absolute(x.url ?? x.link, x.host, source));
      if (!chapterId || seen.has(chapterId)) continue;
      seen.add(chapterId);
      out.push({ id: chapterId, title: String(x.name ?? x.title ?? `Chương ${out.length + 1}`), number: out.length + 1 });
    }
    return out;
  }

  function chapter({ chapterId, id } = {}) {
    const url = trimUrl(chapterId ?? id);
    const value = runClean("chap", url);
    const title = typeof value.data2 === "string" ? value.data2.trim() : "";
    if (type === "comic") {
      const list = Array.isArray(value.data) ? value.data : [];
      const images = [];
      for (const x of list) {
        const link = absolute(typeof x === "string" ? x : x?.link ?? x?.url, null, source);
        if (!/^https?:\/\//.test(link)) continue;
        const image = { url: link };
        if (!(x && typeof x === "object" && x.referrerpolicy === "no-referrer") && source) image.headers = { Referer: `${trimUrl(source)}/` };
        images.push(image);
      }
      if (!images.length) throw new KMediaError("invalid", "chap.js không trả ảnh nào");
      return { title, images };
    }
    const markup = typeof value.data === "string" ? value.data : value.data?.content ?? value.data?.html ?? "";
    const paragraphs = paragraphsOf(markup);
    if (!paragraphs.length) throw new KMediaError("invalid", "chap.js trả chương rỗng");
    return { title, paragraphs };
  }

  /**
   * A vBook translate extension: `execute(text, from, to, apiKey)` returns
   * `Response.success(translated)`. The data may be the text, an object with
   * `translateText`/`text`, or a list of lines; KMedia wants one string with the
   * same lines as `text`, which the app checks.
   */
  function translate({ text = "", from = "zh", to = "vi", apiKey = "" } = {}) {
    const value = runClean("translate", String(text), String(from), String(to), String(apiKey ?? ""));
    const piece = (x) => (typeof x === "string" ? x : String(x?.translateText ?? x?.trans ?? x?.text ?? ""));
    const data = value.data;
    if (typeof data === "string") return data;
    if (Array.isArray(data)) return data.map(piece).join("\n");
    if (data && typeof data === "object") return piece(data);
    throw new KMediaError("invalid", "translate.js không trả bản dịch");
  }

  return Object.freeze({ run: runClean, tabs, popular, latest, search, details, chapters, chapter, translate });
}
