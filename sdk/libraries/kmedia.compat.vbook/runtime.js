// The synchronous vBook script API (extension-api.md of darkrai9x/vbook-extensions)
// on KMedia's permission-checked host calls. vBook scripts are plain Rhino
// scripts: `let r = fetch(url); if (r.ok) { let doc = r.html(); ... }`, so every
// host call here blocks through `kmedia.sync` instead of returning a promise.
// Each script file runs in its own function scope, in sloppy mode, like Rhino.
import * as kmedia from "kmedia";
import { Elements, Html } from "./html.js";

const { KMediaError } = kmedia;
const sync = kmedia.sync;

/** Names a script sees as globals, in the order they are passed to its function. */
export const GLOBAL_NAMES = [
  "fetch", "Http", "Html", "Response", "Engine", "Graphics", "localStorage", "cacheStorage",
  "localCookie", "localConfig", "console", "Log", "sleep", "UserAgent", "Blob", "Script", "load",
  "Qt", "WebSocket", "localDatabase", "localBook", "Elements", "CryptoJS",
];

function utf8(bytes) {
  if (typeof bytes === "string") return bytes;
  return new TextDecoder().decode(bytes ?? new Uint8Array(0));
}

/** The charset of a Content-Type header, lower-cased, or null. */
function charsetOf(type) {
  const match = /;\s*charset\s*=\s*"?([^";\s]+)/i.exec(String(type ?? ""));
  return match ? match[1].toLowerCase() : null;
}

/** Body text in `charset` (vBook's `text("gbk")`), else the header's, else UTF-8. */
function decodeText(bytes, charset, contentType) {
  const label = String(charset ?? charsetOf(contentType) ?? "utf-8").trim().toLowerCase();
  if (label === "utf-8" || label === "utf8") return utf8(bytes);
  try {
    return kmedia.text.decode(bytes, label);
  } catch (e) {
    // an unknown label: vBook falls back to UTF-8 as well
    return utf8(bytes);
  }
}

function base64(bytes) {
  let text = "";
  for (let i = 0; i < bytes.length; i += 4096) text += String.fromCharCode(...bytes.subarray(i, i + 4096));
  return btoa(text);
}

function headerOf(headers, name) {
  const wanted = String(name).toLowerCase();
  for (const [key, value] of Object.entries(headers ?? {})) if (key.toLowerCase() === wanted) return Array.isArray(value) ? value.join(", ") : String(value);
  return null;
}

function withQueries(input, queries) {
  if (!queries || typeof queries !== "object") return String(input);
  const url = new URL(String(input));
  for (const [name, value] of Object.entries(queries)) {
    url.searchParams.delete(name);
    for (const item of Array.isArray(value) ? value : [value]) if (item != null) url.searchParams.append(name, String(item));
  }
  return url.toString();
}

function requestBody(body, headers) {
  if (body == null || typeof body === "string" || body instanceof Uint8Array) return body ?? undefined;
  if (typeof body.bytes === "function" && typeof body.base64 === "function") {
    // a vBook Blob: raw bytes, its type as Content-Type unless one is set
    if (body.type && headerOf(headers, "content-type") == null) headers["Content-Type"] = body.type;
    return body.bytes();
  }
  const type = String(headerOf(headers, "content-type") ?? "").toLowerCase();
  if (type.includes("json")) return JSON.stringify(body);
  if (!type) headers["Content-Type"] = "application/x-www-form-urlencoded;charset=UTF-8";
  return new URLSearchParams(Object.entries(body).map(([k, v]) => [k, v == null ? "" : String(v)])).toString();
}

function response(raw, requestUrl, error) {
  const bytes = raw?.body instanceof Uint8Array ? raw.body : new Uint8Array(0);
  const status = raw?.status ?? 504;
  const url = raw?.url ?? requestUrl;
  const type = headerOf(raw?.headers, "content-type");
  const decoded = new Map();
  const body = (charset) => {
    const key = charset == null ? "" : String(charset).toLowerCase();
    if (!decoded.has(key)) decoded.set(key, decodeText(bytes, charset, type));
    return decoded.get(key);
  };
  return Object.freeze({
    status, ok: status >= 200 && status < 300, url, headers: raw?.headers ?? {},
    error: error ? `${error.code ?? "error"}: ${error.message ?? error}` : undefined,
    header: (name) => headerOf(raw?.headers, name),
    text: (charset) => body(charset),
    string: (charset) => body(charset),
    json: () => JSON.parse(body()),
    html: (charset) => Html.parse(body(charset), url),
    base64: () => base64(bytes),
    blob: () => makeBlob(bytes, headerOf(raw?.headers, "content-type") ?? ""),
    bytes: () => bytes,
    readLine: () => body().split(/\r?\n/),
  });
}

function makeBlob(bytes, type) {
  return Object.freeze({ type, size: bytes.length, base64: () => base64(bytes), bytes: () => bytes, text: () => utf8(bytes) });
}

/** How long one `fetch` waits for KMedia's per-minute request quota, and how often it retries. */
const RATE_WAIT_MS = 65000;
const RATE_RETRY_MS = 2000;

const AGENTS = Object.freeze({
  chrome: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  android: "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  ios: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
});

function unsupported(name) {
  return new Proxy(function () {}, {
    get(_, key) { if (key === Symbol.toPrimitive || key === "toString") return () => `[${name}]`; throw new KMediaError("unavailable", `KMedia chưa hỗ trợ ${name} của vBook`); },
    apply() { throw new KMediaError("unavailable", `KMedia chưa hỗ trợ ${name} của vBook`); },
    construct() { throw new KMediaError("unavailable", `KMedia chưa hỗ trợ ${name} của vBook`); },
  });
}

function store(prefix) {
  const key = (name) => prefix + String(name);
  return Object.freeze({
    getItem(name) { const value = sync.storage.get(key(name)); return value == null ? null : String(value); },
    setItem(name, value) { sync.storage.set(key(name), String(value)); },
    removeItem(name) { sync.storage.remove(key(name)); },
    clear() { for (const name of sync.storage.keys()) if (name.startsWith(prefix)) sync.storage.remove(name); },
  });
}

/** A short stable hash (FNV-1a, 32 bits, hex) for storage keys that would be too long. */
function shortHash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
}

/**
 * vBook's `localDatabase` ((bookId, table, key) -> string rows, ordered by
 * creation) on plugin storage: one storage entry per book and table. Shares the
 * plugin's 5 MB storage quota.
 */
function createDatabase() {
  const slot = (bookId, table) => {
    const raw = `vbook-db:${JSON.stringify([String(bookId ?? ""), String(table)])}`;
    return raw.length <= 200 ? raw : `vbook-db#${shortHash(raw)}:${raw.slice(0, 180)}`;
  };
  const valid = (table, key) => table != null && String(table) !== "" && (key === undefined || (key != null && String(key) !== ""));
  const read = (bookId, table) => {
    const rows = sync.storage.get(slot(bookId, table));
    return Array.isArray(rows) ? rows : [];
  };
  const write = (bookId, table, rows) => {
    if (rows.length) sync.storage.set(slot(bookId, table), rows);
    else sync.storage.remove(slot(bookId, table));
  };
  const page = (rows, offset, limit) => {
    const from = Math.max(0, Math.trunc(Number(offset) || 0));
    const count = limit == null ? rows.length : Math.max(0, Math.trunc(Number(limit) || 0));
    return rows.slice(from, from + count).map((r) => ({ ...r }));
  };
  const matches = (query) => {
    const q = String(query ?? "").toLowerCase();
    return (row) => row.value.toLowerCase().includes(q);
  };
  const upsertRows = (bookId, table, entries) => {
    const rows = read(bookId, table);
    const now = Date.now();
    let written = 0;
    for (const [key, value] of entries) {
      if (key == null || String(key) === "") continue;
      const existing = rows.find((r) => r.key === String(key));
      if (existing) { existing.value = String(value ?? ""); existing.updateAt = now; }
      else rows.push({ key: String(key), value: String(value ?? ""), createAt: now, updateAt: now });
      written++;
    }
    if (written) write(bookId, table, rows);
    return written;
  };
  return Object.freeze({
    list: (bookId, table, offset, limit) => (valid(table) ? page(read(bookId, table), offset, limit) : []),
    search: (bookId, table, query, offset, limit) => (valid(table) ? page(read(bookId, table).filter(matches(query)), offset, limit) : []),
    get: (bookId, table, key) => (valid(table, key) ? read(bookId, table).find((r) => r.key === String(key))?.value ?? null : null),
    count: (bookId, table, query) => {
      if (!valid(table)) return 0;
      const rows = read(bookId, table);
      return query == null ? rows.length : rows.filter(matches(query)).length;
    },
    upsert: (bookId, table, key, value) => (valid(table, key) ? upsertRows(bookId, table, [[key, value]]) === 1 : false),
    upsertAll: (bookId, table, data) => {
      if (!valid(table) || data == null) return 0;
      const entries = Array.isArray(data) ? data.map((r) => [r?.key, r?.value]) : Object.entries(data);
      return upsertRows(bookId, table, entries);
    },
    delete: (bookId, table, key) => {
      if (!valid(table, key)) return false;
      const rows = read(bookId, table);
      const left = rows.filter((r) => r.key !== String(key));
      if (left.length === rows.length) return false;
      write(bookId, table, left);
      return true;
    },
    clear: (bookId, table) => { if (valid(table)) write(bookId, table, []); },
  });
}

/**
 * vBook's `localBook` only has a book in translate/AI/action scripts; KMedia
 * calls content scripts without one, so this is vBook's "no book" answer.
 */
const NO_BOOK = Object.freeze({
  getInfo: () => null,
  getTableOfContent: () => [],
  getChapterContent: () => null,
  getNames: () => ({}),
  addName: () => false,
  getQtNames: () => ({}),
  addQtName: () => false,
  getQtVietPhrases: () => ({}),
  addQtVietPhrase: () => false,
});

/**
 * vBook's `Qt` translates with its built-in Chinese→Vietnamese dictionaries.
 * KMedia's VietPhrase uses the user's own dictionaries per story, which a
 * source script cannot reach, so the text comes back untranslated (the
 * reader's translation can still be turned on for the saved story).
 */
function createQt(log) {
  let warned = false;
  return Object.freeze({
    translate(text) {
      if (!warned) { warned = true; log("Qt.translate: KMedia trả nguyên văn, dùng Dịch trong trình đọc để dịch"); }
      const source = String(text ?? "");
      return source ? { translateText: source, segments: [] } : { translateText: "" };
    },
  });
}

/** A regex string (vBook) or a list of them, matched against a full URL. */
function matcher(patterns) {
  const list = (Array.isArray(patterns) ? patterns : [patterns]).map((p) => new RegExp(String(p)));
  return (url) => list.some((re) => re.test(url));
}

function newBrowser(state) {
  let session = null;
  const current = () => { if (!session) throw new KMediaError("invalid", "Browser chưa launch"); return session; };
  const timeout = (value, fallback) => Math.max(1, Math.min(30000, Number(value) || fallback));
  const close = () => { const s = session; session = null; if (s) try { s.close(); } catch (_) { /* already closed */ } };
  const document = () => {
    const s = current();
    return Html.parse(s.html(), s.eval("location.href"));
  };
  const browser = {
    launch(url, ms) {
      close();
      session = sync.web.open(String(url), { timeout: timeout(ms, 30000) });
      state.browsers.add(browser);
      return document();
    },
    launchAsync(url) {
      close();
      session = sync.web.open(String(url), { timeout: 30000 });
      state.browsers.add(browser);
    },
    loadHtml(baseUrl, source) {
      close();
      session = sync.web.loadHtml(String(source), { baseUrl: String(baseUrl), timeout: 30000 });
      state.browsers.add(browser);
      return document();
    },
    waitUrl(patterns, ms) {
      const s = current();
      const matches = matcher(patterns);
      const end = Date.now() + timeout(ms, 15000);
      for (;;) {
        const found = s.urls().find((u) => matches(u)) ?? (matches(s.eval("location.href")) ? s.eval("location.href") : null);
        if (found) return found;
        if (Date.now() >= end) return null;
        sync.sleep(100);
      }
    },
    html(ms) { if (ms) sync.sleep(Math.min(Number(ms) || 0, 30000)); return document(); },
    callJs(code, ms) {
      const s = current();
      s.eval(String(code));
      if (ms) sync.sleep(Math.min(Number(ms) || 0, 30000));
      return document();
    },
    getVariable(name) {
      const path = String(name).split(".");
      if (path.some((part) => !/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(part))) throw new KMediaError("invalid", "Expected a JavaScript variable path");
      return current().eval(`globalThis${path.map((part) => `[${JSON.stringify(part)}]`).join("")}`);
    },
    putVariable(name, value) {
      if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(String(name))) throw new KMediaError("invalid", "Expected a JavaScript variable name");
      current().eval(`globalThis[${JSON.stringify(String(name))}] = ${JSON.stringify(value ?? null)}`);
    },
    block(patterns) { current().block((Array.isArray(patterns) ? patterns : [patterns]).map(String)); },
    urls() { return current().urls(); },
    setUserAgent(value) { current().setUserAgent(String(value)); },
    close() { close(); state.browsers.delete(browser); },
  };
  return Object.freeze(browser);
}

function createGraphics() {
  const images = new WeakMap();
  return Object.freeze({
    createImage(data) {
      const text = String(data);
      const src = text.startsWith("data:") ? text : `data:image/jpeg;base64,${text}`;
      const info = sync.image.info(src);
      const image = Object.freeze({ width: info.width, height: info.height });
      images.set(image, src);
      return image;
    },
    createCanvas(width, height) {
      width = Math.trunc(Number(width)); height = Math.trunc(Number(height));
      if (!(width >= 1 && width <= 8192 && height >= 1 && height <= 8192)) throw new KMediaError("invalid", "Canvas dimensions must be 1..8192");
      if (width * height > 16000000) throw new KMediaError("quota", "Canvas exceeds 16 million pixels");
      let parts = [];
      const canvas = {
        width, height,
        drawImage(source, ...args) {
          if (!images.has(source)) throw new KMediaError("invalid", "drawImage needs an image from Graphics.createImage");
          let sx = 0, sy = 0, sw = source.width, sh = source.height, dx, dy, dw = sw, dh = sh;
          if (args.length >= 8) [sx, sy, sw, sh, dx, dy, dw, dh] = args.map(Number);
          else if (args.length >= 4) [dx, dy, dw, dh] = args.map(Number);
          else [dx, dy] = args.map(Number);
          if (parts.length >= 1024) throw new KMediaError("quota", "Canvas exceeds 1024 draw calls");
          parts.push({ src: images.get(source), sx, sy, sw, sh, dx, dy, dw, dh, rotate: 0 });
        },
        capture() {
          const uri = sync.image.composeDataUri({ width, height, parts });
          parts = [];
          return String(uri).slice(String(uri).indexOf(",") + 1);
        },
      };
      return canvas;
    },
  });
}

/**
 * Builds the globals of one imported extension. `config` holds its static
 * config values (also injected as `var`s at import), `log` names messages.
 */
export function createGlobals({ config = {}, name = "vBook", crypto } = {}) {
  const state = { browsers: new Set(), lastError: null };
  const log = (...args) => kmedia.log.info(`[${name}]`, ...args);

  function fetch(input, options = {}) {
    options = options ?? {};
    let url;
    try { url = withQueries(input, options.queries); } catch (e) { url = String(input); }
    const headers = { ...(options.headers ?? {}) };
    const body = requestBody(options.body, headers);
    const request = {
      method: String(options.method ?? "GET").toUpperCase(), headers, body,
      timeoutMs: Math.max(1, Math.min(120000, Number(options.timeout) || 30000)),
      responseType: "bytes",
    };
    const waitUntil = Date.now() + RATE_WAIT_MS;
    try {
      for (;;) {
        try {
          return response(sync.fetch(url, request), url);
        } catch (error) {
          // KMedia allows 60 requests a minute per plugin; vBook has no such
          // limit, so a long table of contents waits for a free slot instead
          // of failing (still bounded by the call's own time).
          if (error?.code !== "quota" || !/a minute/.test(String(error?.message)) || Date.now() >= waitUntil) throw error;
          sync.sleep(RATE_RETRY_MS);
        }
      }
    } catch (error) {
      // vBook's fetch never throws: a failure is `ok: false` with status 504.
      state.lastError = `${url}: ${error?.message ?? error}`;
      kmedia.log.warn(`[${name}] fetch ${url} failed:`, error?.code ?? "", error?.message ?? String(error));
      return response(null, url, error);
    }
  }

  function builder(url, method) {
    const options = { method, headers: {}, queries: {} };
    const b = {
      headers(value) { Object.assign(options.headers, value); return b; },
      queries(value) { Object.assign(options.queries, value); return b; },
      params(value) { return b.queries(value); },
      body(value) { options.body = value; return b; },
      timeout(value) { options.timeout = value; return b; },
      response: () => fetch(url, options),
      string: (charset) => fetch(url, options).text(charset),
      html: (charset) => fetch(url, options).html(charset),
      blob: () => fetch(url, options).blob(),
      binary(data, type) { options.body = Uint8Array.from(atob(String(data)), (c) => c.charCodeAt(0)); if (type) options.headers["Content-Type"] = String(type); return b; },
      json: () => fetch(url, options).json(),
    };
    return b;
  }

  const globals = {
    fetch,
    Http: Object.freeze({ get: (url) => builder(url, "GET"), post: (url) => builder(url, "POST") }),
    Html,
    Response: Object.freeze({
      success: (data, data2) => ({ code: 0, data, data2 }),
      error: (message) => ({ code: 1, data: String(message ?? "") }),
    }),
    Engine: Object.freeze({ newBrowser: () => newBrowser(state) }),
    Graphics: createGraphics(),
    localStorage: store("vbook:"),
    cacheStorage: store("vbook-cache:"),
    localCookie: Object.freeze({
      getCookie: () => store("vbook-cookie:").getItem("cookie") ?? "",
      setCookie: (value) => store("vbook-cookie:").setItem("cookie", String(value ?? "")),
    }),
    localConfig: Object.freeze({
      getItem: (key, fallback) => (Object.hasOwn(config, key) ? String(config[key]) : fallback ?? null),
    }),
    console: Object.freeze({ log, info: log, debug: log, warn: log, error: log }),
    Log: Object.freeze({ log }),
    sleep: (ms) => sync.sleep(ms),
    UserAgent: Object.freeze({
      system: () => AGENTS.android, chrome: () => AGENTS.chrome, android: () => AGENTS.android, ios: () => AGENTS.ios,
    }),
    Blob: Object.freeze({ fromBase64: (data, type = "") => makeBlob(Uint8Array.from(atob(String(data)), (c) => c.charCodeAt(0)), type) }),
    Script: Object.freeze({
      // Runs a source string with only standard JavaScript, as vBook does.
      execute(source, functionName, input) {
        const fn = new Function(`${String(source)}\n;return typeof ${String(functionName).replace(/[^A-Za-z0-9_$]/g, "")} === "function" ? ${String(functionName).replace(/[^A-Za-z0-9_$]/g, "")} : undefined;`)();
        if (typeof fn !== "function") throw new KMediaError("invalid", `Script.execute: không có hàm ${functionName}`);
        return fn(input);
      },
    }),
    load: (file) => { throw new KMediaError("unavailable", `load('${file}') chỉ hỗ trợ file trong src/ và chuỗi cố định`); },
    Qt: createQt(log),
    WebSocket: unsupported("WebSocket"),
    localDatabase: createDatabase(),
    localBook: NO_BOOK,
    Elements,
    // vBook's built-in crypto.js (crypto-js 4.2.0), when a script loads it
    CryptoJS: crypto,
  };
  return {
    globals,
    state,
    /** Closes browser sessions a script left open. */
    cleanup() { for (const b of [...state.browsers]) b.close(); state.lastError = null; },
  };
}

/**
 * Compiles one script file in its own sloppy-mode function scope with the
 * vBook globals as parameters; returns its `execute` (or undefined).
 */
export function compile(source, file) {
  const body = `${source}\n;return typeof execute === "function" ? execute : undefined;\n//# sourceURL=vbook/${String(file).replace(/[^A-Za-z0-9_./-]/g, "_")}`;
  return new Function(...GLOBAL_NAMES, body);
}
