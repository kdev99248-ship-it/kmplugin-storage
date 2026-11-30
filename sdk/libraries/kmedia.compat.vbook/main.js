import * as kmedia from "kmedia";
import { createBrowser } from "./browser.js";
import { createGraphics } from "./graphics.js";
import { Html } from "./html.js";

function invalid(message) { throw new kmedia.KMediaError("invalid", message); }

// Observed vBook contract: execute returns a JSON string, not a host object.
export const Response = Object.freeze({
  success(data, data2) { return JSON.stringify({ code: 0, data, data2 }); },
  error(message) { return JSON.stringify({ code: 1, data: String(message) }); },
});

export const console = Object.freeze({
  log: (...args) => kmedia.log.info(...args),
  info: (...args) => kmedia.log.info(...args),
  debug: (...args) => kmedia.log.debug(...args),
  warn: (...args) => kmedia.log.warn(...args),
  error: (...args) => kmedia.log.error(...args),
});

// Keep compatibility keys apart from state belonging to the source adapter.
const PREFIX = "vbook:";
function key(value) { return PREFIX + String(value); }
export const localStorage = Object.freeze({
  async getItem(name) { const value = await kmedia.storage.get(key(name)); return value == null ? null : String(value); },
  async setItem(name, value) { await kmedia.storage.set(key(name), String(value)); },
  async removeItem(name) { await kmedia.storage.remove(key(name)); },
  async clear() {
    for (const name of await kmedia.storage.keys()) if (name.startsWith(PREFIX)) await kmedia.storage.remove(name);
  },
});

function queryUrl(input, queries) {
  const url = new URL(String(input));
  for (const [name, value] of Object.entries(queries ?? {})) {
    url.searchParams.delete(name);
    for (const item of Array.isArray(value) ? value : [value]) if (item != null) url.searchParams.append(name, String(item));
  }
  return url.toString();
}

function binary(value) {
  if (value instanceof Uint8Array) return value;
  if (typeof value === "string") return new TextEncoder().encode(value);
  invalid("Expected text or bytes");
}

function base64(bytes) {
  // Avoid passing a multi-megabyte array as function arguments to btoa.
  let text = "";
  for (let i = 0; i < bytes.length; i += 4096) text += String.fromCharCode(...bytes.subarray(i, i + 4096));
  return btoa(text);
}

export async function fetch(input, options = {}) {
  const url = queryUrl(input, options.queries);
  const headers = { ...options.headers };
  let body = options.body;
  if (body && typeof body === "object" && !(body instanceof Uint8Array)) {
    const contentType = Object.entries(headers).find(([name]) => name.toLowerCase() === "content-type")?.[1] ?? "";
    if (!String(contentType).toLowerCase().includes("application/json")) {
      body = new URLSearchParams(Object.fromEntries(Object.entries(body).map(([name, value]) => [name, String(value)]))).toString();
      if (!contentType) headers["Content-Type"] = "application/x-www-form-urlencoded;charset=UTF-8";
    }
  }
  const response = await kmedia.http.fetch(url, {
    method: String(options.method ?? "GET").toUpperCase(), headers, body,
    timeoutMs: options.timeoutMs ?? options.timeout,
    // Retain the original bytes so blob()/base64() also work for image data.
    responseType: "bytes",
    throwOnError: options.throwOnError ?? false, cache: options.cache,
  });
  let decoded;
  const text = () => decoded ??= response.body instanceof Uint8Array ? new TextDecoder().decode(response.body) : String(response.body);
  return Object.freeze({
    status: response.status, ok: response.status >= 200 && response.status < 300,
    url: response.url, headers: response.headers,
    get body() { return options.responseType === "bytes" ? binary(response.body) : text(); },
    text, json: () => JSON.parse(text()), html: () => Html.parse(text(), response.url),
    blob: () => base64(binary(response.body)), base64: () => base64(binary(response.body)), bytes: () => binary(response.body),
  });
}

export const Http = Object.freeze({
  get: (url) => requestBuilder(url, "GET"), post: (url) => requestBuilder(url, "POST"),
});

function requestBuilder(initialUrl, method) {
  const options = { method, headers: {}, queries: {} };
  const builder = {
    headers(value) { Object.assign(options.headers, value); return builder; },
    queries(value) { Object.assign(options.queries, value); return builder; },
    body(value) { options.body = value; return builder; },
    timeout(value) { options.timeoutMs = value; return builder; },
    response: () => fetch(initialUrl, options),
    async string() { return (await builder.response()).text(); },
    async html() { return (await builder.response()).html(); },
    async json() { return (await builder.response()).json(); },
  };
  return builder;
}

// The TV.1/TV.3 capability objects belong to the consuming plugin's runtime.
// Constructors are also exported so the contracts can be driven with fake hosts.
export const Browser = createBrowser(kmedia.web);
export const Graphics = createGraphics(kmedia.image);
export const sleep = kmedia.sleep;
export { Html, createBrowser, createGraphics };
