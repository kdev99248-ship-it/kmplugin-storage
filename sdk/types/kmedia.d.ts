// KMedia plugin API, apiVersion 1 (spec.md §5–§8).
// Import in a plugin with `import * as kmedia from "kmedia"` (or use globalThis.kmedia).
// Every function that talks to the app returns a Promise; html, ui, log and plugin.info are synchronous.

declare module "kmedia" {
  // ---------- common ----------

  /** JSON-compatible data: what crosses between a plugin and the app. */
  export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

  export type ErrorCode =
    | "permission_denied"
    | "host_not_allowed"
    | "network"
    | "http"
    | "timeout"
    | "quota"
    | "cancelled"
    | "invalid"
    | "unavailable";

  /** Thrown by every API on failure (spec §5.2). */
  export class KMediaError extends Error {
    readonly code: ErrorCode;
    /** HTTP status, for code "http". */
    readonly status?: number;
  }

  /** An opaque position in a book; store it and hand it back, never build one (spec §5.4). */
  export type Locator = string & { readonly __locator: unique symbol };

  /** A file the user picked; plugins never see paths (spec §5.3, files). */
  export interface FileHandle {
    readonly handle: string;
    readonly name: string;
    readonly size: number;
    readonly mimeType: string;
  }

  export function sleep(ms: number): Promise<void>;

  // ---------- http (permission network:<host> or network:user-host) ----------

  export namespace http {
    interface Request {
      method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD";
      headers?: Record<string, string>;
      /** string is sent as is; object is sent as JSON; Uint8Array as bytes. */
      body?: string | Uint8Array | { [key: string]: Json };
      /** Default 30 000. */
      timeoutMs?: number;
      /** Default "text". */
      responseType?: "text" | "json" | "bytes";
      /** Throw KMediaError("http") on status >= 400. Default false. */
      throwOnError?: boolean;
      cache?: "default" | "no-store";
    }
    interface Response<T = string> {
      status: number;
      /** Header names in lower case. */
      headers: Record<string, string>;
      /** Final URL after redirects. */
      url: string;
      body: T;
    }
    function fetch(url: string, request?: Request & { responseType?: "text" }): Promise<Response<string>>;
    function fetch<T = Json>(url: string, request: Request & { responseType: "json" }): Promise<Response<T>>;
    function fetch(url: string, request: Request & { responseType: "bytes" }): Promise<Response<Uint8Array>>;
  }

  /** Temporary composed image; expires after ten minutes or process death. */
  export interface ImageHandle { readonly handle: string; }
  export namespace image {
    interface Part {
      src: string | ImageHandle | FileHandle | Uint8Array;
      sx: number; sy: number; sw: number; sh: number;
      dx: number; dy: number; dw: number; dh: number;
      /** Clockwise rotation, before nearest-neighbour scaling. Default 0. */
      rotate?: 0 | 90 | 180 | 270;
    }
    /** PNG/JPEG/WebP data URI or URL checked against network permissions. */
    function info(src: string): Promise<{ width: number; height: number }>;
    /** vBook capture: bounded native JPEG composition, including an empty canvas. */
    function compose(options: { width: number; height: number; parts: (Omit<Part, "src"> & { src: string })[]; format?: "jpeg"; output: "dataUri" }): Promise<string>;
    /** White canvas, opaque output. JPEG quality defaults to 90; WebP is lossless. */
    function compose(options: { width: number; height: number; format?: "jpeg" | "webp"; quality?: number; parts: Part[] }): Promise<ImageHandle>;
  }

  // ---------- html (no permission; parsed in the app's core) ----------

  export namespace html {
    interface Element {
      /** Text content, whitespace collapsed. */
      readonly text: string;
      readonly html: string;
      readonly innerHtml: string;
      readonly tag: string;
      attr(name: string): string | null;
      /** Attribute resolved against the document URL. */
      absUrl(name: string): string | null;
      select(css: string): Element[];
      selectOne(css: string): Element | null;
      selectXpath(expression: string): Element[];
      remove(): void;
    }
    interface Document extends Element {
      readonly baseUrl: string | null;
    }
    function parse(text: string, baseUrl?: string): Document;
    function select(node: Element, css: string): Element[];
    function selectOne(node: Element, css: string): Element | null;
    /** XPath 1.0 element node-sets; bounded tree and expression size. */
    function selectXpath(node: Element, expression: string): Element[];
  }

  /** Requires both web.session:<host> and network permission for every URL. */
  export namespace web {
    interface WaitOptions { timeout?: number }
    interface Session {
      eval<T extends Json = Json>(script: string): Promise<T>;
      html(): Promise<string>;
      waitUrl(pattern: string, options?: WaitOptions): Promise<string>;
      waitElement(selector: string, options?: WaitOptions): Promise<boolean>;
      /** TV.1: the user finishes the page themself (captcha); rejects with `cancelled` / `timeout` / `unavailable`. */
      show(options?: { message?: string; doneUrl?: string; timeout?: number }): Promise<{ url: string }>;
      block(patterns: string[]): Promise<void>;
      urls(): Promise<string[]>;
      setUserAgent(userAgent: string): Promise<void>;
      setCookie(url: string, cookie: string): Promise<void>;
      cookies(url: string): Promise<string>;
      close(): Promise<void>;
    }
    /** One isolated session per plugin; GET transport, lifetime <= 120 seconds. */
    function open(url: string, options?: WaitOptions): Promise<Session>;
    function loadHtml(html: string, options: WaitOptions & { baseUrl: string }): Promise<Session>;
  }

  /**
   * Blocking twins of a few host calls, for compatibility layers whose foreign
   * API is synchronous (kmedia.compat.vbook). The plugin's thread waits for the
   * app; waiting does not use CPU budget. Same permissions as the async calls.
   */
  export namespace sync {
    function call<T = unknown>(method: string, args?: object): T;
    function sleep(ms: number): void;
    function fetch(url: string, request?: object): { status: number; url: string; headers: Record<string, string>; body: unknown };
    namespace storage {
      function get<T extends Json = Json>(key: string): T | null;
      function set(key: string, value: Json): void;
      function remove(key: string): void;
      function keys(): string[];
    }
    interface Session {
      eval<T extends Json = Json>(script: string): T;
      html(): string;
      waitUrl(pattern: string, options?: web.WaitOptions): string;
      waitElement(selector: string, options?: web.WaitOptions): boolean;
      block(patterns: string[]): void;
      urls(): string[];
      setUserAgent(userAgent: string): void;
      setCookie(url: string, cookie: string): void;
      cookies(url: string): string;
      close(): void;
    }
    namespace web {
      function open(url: string, options?: { timeout?: number }): Session;
      function loadHtml(html: string, options: { timeout?: number; baseUrl: string }): Session;
    }
    namespace image {
      function info(src: string): { width: number; height: number };
      /** JPEG data URI of the parts drawn on a width × height canvas. */
      function composeDataUri(options: { width: number; height: number; parts: object[] }): string;
    }
  }

  // ---------- storage, secrets, log, crypto, plugin (no permission) ----------

  export namespace storage {
    function get<T extends Json = Json>(key: string): Promise<T | null>;
    /** Up to 5 MB per plugin in total. */
    function set(key: string, value: Json): Promise<void>;
    function remove(key: string): Promise<void>;
    function keys(): Promise<string[]>;
  }

  /** Encrypted with the Android Keystore; not included in backups. */
  export namespace secrets {
    function get(key: string): Promise<string | null>;
    function set(key: string, value: string | null): Promise<void>;
  }

  export namespace log {
    function debug(...args: unknown[]): void;
    function info(...args: unknown[]): void;
    function warn(...args: unknown[]): void;
    function error(...args: unknown[]): void;
  }

  /** Text in other encodings, decoded in the engine; no permission. */
  export namespace text {
    /** WHATWG label (`gbk`, `gb18030`, `big5`, `shift_jis`, `euc-kr`, `windows-1258`…); a BOM wins; unknown label throws RangeError. */
    function decode(bytes: Uint8Array | ArrayBuffer, label?: string): string;
  }

  export namespace crypto {
    function sha256(data: string | Uint8Array): Promise<string>;
    function md5(data: string | Uint8Array): Promise<string>;
    function hmacSha256(key: string | Uint8Array, data: string | Uint8Array): Promise<string>;
    function randomBytes(n: number): Promise<Uint8Array>;
    /** AES-CBC without padding, at most 64 KiB; defaults to an all-zero 16-byte IV. */
    function aesCbcDecrypt(key: Uint8Array, data: Uint8Array, iv?: Uint8Array): Promise<Uint8Array>;
  }

  export namespace plugin {
    interface Info {
      id: string;
      version: string;
      apiVersion: number;
      appVersion: string;
    }
    function info(): Info;
    /** Values of the settings form (manifest contributes.settings); "secret" fields are read with secrets.get. */
    function settings(): Promise<Record<string, string | number | boolean | null>>;
    /** Opens one of this plugin's screens, or "panel:<id>" over the page. */
    function openScreen(screen: string, params?: Json): Promise<void>;
  }

  // ---------- wasm (no permission) ----------

  export namespace wasm {
    interface Instance {
      readonly exports: Record<string, unknown>;
    }
    /**
     * A .wasm file inside the plugin; runs without WASI, 64 MB linear memory at most. Loading the same file again
     * gives the same instance (memory kept); a hook that declares `wasm` finds it already loaded.
     */
    function load(path: string, imports?: Record<string, Record<string, unknown>>): Promise<Instance>;
  }

  // ---------- files (files.read / files.write) ----------

  export namespace files {
    /** Only right after the user tapped something of this plugin. */
    function pick(options?: { mimeTypes?: string[]; multiple?: false }): Promise<FileHandle>;
    function pick(options: { mimeTypes?: string[]; multiple: true }): Promise<FileHandle[]>;
    function read(file: FileHandle | string, options?: { as?: "text" }): Promise<string>;
    function read(file: FileHandle | string, options: { as: "bytes" }): Promise<Uint8Array>;
    function save(options: { name: string; mimeType: string; data: string | Uint8Array }): Promise<FileHandle>;
    /** Gives up a handle kept in storage; needs no permission. */
    function release(file: FileHandle | ImageHandle | string): Promise<void>;
  }

  // ---------- library (library.read / library.import) ----------

  export namespace library {
    interface Book {
      id: string;
      title: string;
      author: string | null;
      format: "txt" | "epub";
      /** 0..1 */
      progress: number;
      lastReadAt: number | null;
      /** Set when the book came from a library-source plugin. */
      source: { pluginId: string; id: string } | null;
    }
    function books(query?: { query?: string; limit?: number; offset?: number }): Promise<Book[]>;
    function book(id: string): Promise<Book | null>;
    /** The app downloads (with this plugin's network rights) or copies the file, then adds it to the library. Returns the book ID. */
    interface DownloadOptions {
      url?: string;
      handle?: FileHandle | string;
      headers?: Record<string, string>;
      fileName: string;
      source?: { id: string; url?: string };
      /** Exact byte count to check before importing; at most 1 GiB. */
      expectedSize?: number;
      /** Native file-to-file decryption, after the permission-checked download. */
      decrypt?: { algorithm: "AES-CTR"; key: Uint8Array | { $bytes: string }; iv: Uint8Array | { $bytes: string } };
    }
    function add(options: DownloadOptions): Promise<string>;
    /** ZIP (including nested ZIPs) to TXT/EPUB/CBZ; returns each imported book ID. */
    function addArchive(options: DownloadOptions): Promise<string[]>;
  }

  // ---------- reader (reader.text / reader.decorate / speech) ----------

  export namespace reader {
    interface Current {
      bookId: string;
      format: "txt" | "epub";
      locator: Locator;
      chapter: { index: number; title: string } | null;
    }
    type HighlightColor = "yellow" | "green" | "blue" | "pink" | "purple";
    interface Decoration {
      /** UTF-16 offsets into the text last returned by text() (spec §5.4). */
      start: number;
      end: number;
      style: { color?: HighlightColor; underline?: boolean };
      note?: string;
    }
    /** null when no book is open. */
    function current(): Promise<Current | null>;
    function text(options?: { scope?: "page" | "chapter" | "selection" }): Promise<string>;
    function decorate(decorations: Decoration[]): Promise<void>;
    function speak(text: string, options?: { voice?: string; rate?: number }): Promise<void>;
    function open(bookId: string, locator?: Locator): Promise<void>;
  }

  // ---------- media, notify, jobs ----------

  export namespace media {
    interface Item {
      url?: string;
      handle?: FileHandle | string;
      title: string;
      artist?: string;
      /** Cover shown in the notification; fetched by the app with this plugin's network permission. */
      artwork?: string;
    }
    interface Start {
      headers?: Record<string, string>;
      /** Start here; without it, where this plugin last left the item (or the beginning). */
      startMs?: number;
    }
    /** One stream, or a playlist (≤ 500 items) from `index`: next / previous work from the notification and headset. */
    function play(item: (Item & Start) | ({ items: Item[]; index?: number } & Start)): Promise<void>;
    function pause(): Promise<void>;
    function resume(): Promise<void>;
    function stop(): Promise<void>;
    function seek(positionMs: number): Promise<void>;
    /** `false` past the end of the playlist. */
    function next(): Promise<boolean>;
    function previous(): Promise<boolean>;
    function state(): Promise<{ playing: boolean; positionMs: number; durationMs: number | null; title: string | null; error?: string; index: number; count: number }>;
  }

  export namespace notify {
    /** Up to 10 per hour; tapping it opens `screen` of this plugin. */
    function show(options: { title: string; text?: string; screen?: string; params?: Json }): Promise<void>;
  }

  export namespace jobs {
    interface Options {
      /** At least 6. */
      everyHours: number;
      requiresNetwork?: boolean;
      requiresCharging?: boolean;
    }
    /** `id` must be listed in manifest contributes.jobs; the app calls export runJob(id). */
    function schedule(id: string, options: Options): Promise<void>;
    function cancel(id: string): Promise<void>;
    /** `paused`: stopped after 3 failed runs in a row, until the user resumes it on the plugin page. */
    function list(): Promise<{ id: string; everyHours: number; lastRunAt: number | null; lastError: string | null; paused: boolean }[]>;
  }

  // ---------- ui (spec §8) ----------

  export namespace ui {
    type Tone = "primary" | "secondary" | "error" | "neutral";
    interface ListItem {
      id: string;
      title: string;
      subtitle?: string;
      image?: string;
      trailing?: string;
      progress?: number;
    }
    type Node =
      | { type: "column" | "row"; id?: string; children: Node[]; gap?: number; padding?: number; align?: "start" | "center" | "end" | "stretch" }
      | { type: "text"; id?: string; text: string; style?: "title" | "body" | "caption" | "label"; tone?: Tone; maxLines?: number }
      | { type: "image"; id?: string; url?: string; asset?: string; handle?: string; aspect?: number; description?: string }
      | { type: "button"; id: string; text: string; variant?: "filled" | "outlined" | "text"; icon?: string; enabled?: boolean; tone?: Tone }
      | { type: "textField"; id: string; label: string; value?: string; placeholder?: string; secret?: boolean; singleLine?: boolean }
      | { type: "switch"; id: string; label: string; checked: boolean }
      | { type: "slider"; id: string; label?: string; value: number; min: number; max: number; step?: number }
      | { type: "list"; id: string; items: ListItem[]; more?: boolean }
      | { type: "imageGrid"; id: string; items: (ListItem & { image: string })[]; columns?: number; more?: boolean; adaptive?: boolean; minCellWidth?: number }
      | { type: "card"; id?: string; title?: string; children?: Node[] }
      | { type: "tabs"; id: string; tabs: { id: string; title: string }[]; selected: string; children?: Node[] }
      | { type: "progress"; id?: string; value?: number; label?: string }
      | { type: "status"; id?: string; kind: "empty" | "error" | "loading"; title: string; text?: string; action?: { id: string; text: string } }
      | { type: "divider" | "spacer"; id?: string; size?: number }
      | { type: "section"; id?: string; title: string; subtitle?: string; children: Node[]; action?: { id: string; text: string } }
      | { type: "shelf"; id: string; title?: string; items: ListItem[]; more?: boolean; itemWidth?: number }
      | { type: "chip"; id: string; label: string; kind?: "assist" | "filter"; selected?: boolean; enabled?: boolean; icon?: string }
      | { type: "itemCard"; id: string; item: ListItem };

    function image(source: string | ImageHandle, options?: { id?: string; aspect?: number; description?: string }): Node;
    function column(children: Node[], options?: { gap?: number; padding?: number; align?: "start" | "center" | "end" | "stretch"; id?: string }): Node;
    function row(children: Node[], options?: { gap?: number; padding?: number; align?: "start" | "center" | "end" | "stretch"; id?: string }): Node;
    function text(text: string, options?: { style?: "title" | "body" | "caption" | "label"; tone?: Tone; maxLines?: number; id?: string }): Node;
    function button(id: string, text: string, options?: { variant?: "filled" | "outlined" | "text"; icon?: string; enabled?: boolean; tone?: Tone }): Node;
    function status(kind: "empty" | "error" | "loading", title: string, text?: string, action?: { id: string; text: string }): Node;

    function toast(text: string): Promise<void>;
    function confirm(title: string, text: string): Promise<boolean>;
  }
}

// ---------- functions a plugin exports (spec §6, §8) ----------

declare namespace KMediaPlugin {
  type Json = import("kmedia").Json;
  type Locator = import("kmedia").Locator;
  type Node = import("kmedia").ui.Node;

  // screens and panels
  interface RenderArgs { screen: string; params: Json; state: Json }
  interface EventArgs { screen: string; params: Json; id: string; event: "tap" | "change" | "submit" | "select" | "more"; value: Json; state: Json }
  interface EventResult { state?: Json; navigate?: { screen: string; params?: Json }; back?: true; toast?: string }
  type render = (args: RenderArgs) => Node | Promise<Node>;
  type onEvent = (args: EventArgs) => EventResult | void | Promise<EventResult | void>;
  type runJob = (id: string) => void | Promise<void>;

  // library-source
  interface LibraryItem {
    id: string;
    title: string;
    authors: string[];
    cover?: string;
    series?: string;
    seriesIndex?: number;
    tags: string[];
    formats: { format: "epub" | "txt" | "pdf" | "cbz"; size?: number }[];
    description?: string;
    updatedAt?: number;
    /** 0–1, how far it is read according to the server. */
    progress?: number;
  }
  interface Filter { id: string; title: string; options: { value: string; title: string }[] }
  interface LibraryPage { items: LibraryItem[]; next?: string; filters?: Filter[] }
  interface Progress { progress: number; locator?: Locator; updatedAt: number }
  type browse = (args: { cursor?: string; filter?: Record<string, string> }) => Promise<LibraryPage>;
  type librarySearch = (args: { query: string; cursor?: string }) => Promise<LibraryPage>;
  type details = (args: { id: string }) => Promise<LibraryItem>;
  type download = (args: { id: string; format: string }) => Promise<Omit<import("kmedia").library.DownloadOptions, "url" | "handle" | "source"> & { url: string }>;
  type pushProgress = (args: { id: string; bookId: string } & Progress) => Promise<void>;
  type pullProgress = (args: { id: string; bookId: string }) => Promise<Progress | null>;

  // content-source
  interface Story { id: string; title: string; author?: string; cover?: string; description?: string; status?: "ongoing" | "completed" | "unknown"; genres?: string[] }
  interface Chapter { id: string; title: string; number?: number; updatedAt?: number }
  /** Optional content-source entry-point result for `resolveUrl({url})`. */
  type ContentSourceUrlResolution =
    | { kind: "story"; id: string }
    | { kind: "chapter"; id: string; chapterId: string }
    | null;
  /** Optional export from a content-source plugin; it is not a `kmedia` host API. */
  type resolveUrl = (args: { url: string }) => ContentSourceUrlResolution | Promise<ContentSourceUrlResolution>;
  type popular = (args: { page: number }) => Promise<{ items: Story[]; hasMore: boolean }>;
  type latest = popular;
  type contentSearch = (args: { query: string; page: number; filters?: Record<string, string> }) => Promise<{ items: Story[]; hasMore: boolean }>;
  type storyDetails = (args: { id: string }) => Promise<Story>;
  type chapters = (args: { id: string }) => Promise<Chapter[]>;
  type chapter = (args: { id: string; chapterId: string }) => Promise<{ title: string; paragraphs: string[] } | { images: ({ url: string; headers?: Record<string, string> } | import("kmedia").ImageHandle)[] }>;

  // reader-extension
  interface BookRef { id: string; title: string; format: "txt" | "epub" }
  type onToolbar = (args: { id: string; book: BookRef }) => void | Promise<void>;
  type onSelection = (args: { id: string; book: BookRef; text: string; locator: Locator }) => void | Promise<void>;
  type highlight = (args: { id: string; text: string }) => { start: number; end: number; style: { color?: string; underline?: boolean } }[];
  /**
   * `text`: paragraphs of about 16 KB of the book joined by "
" (20 ms of CPU). Return the changed text with the
   * same number of lines, or replacements with offsets in `text`; each change is at most 40 characters on either side.
   */
  type transform = (args: { id: string; text: string }) =>
    | string
    | { start: number; end: number; text: string }[]
    | Promise<string | { start: number; end: number; text: string }[]>;
  type exportBook = (args: { id: string; book: BookRef }) => Promise<{ fileName: string; data: string | Uint8Array }>;
  type importFile = (args: { id: string; handle: import("kmedia").FileHandle }) => Promise<{ fileName: string; text: string } | { fileName: string; bytes: Uint8Array; format: "txt" | "epub" }>;
  /**
   * `contributes.translators`: `text` is paragraphs joined by "\n" (at most `maxChars`); return the translation
   * with the same number of lines (a string, or one string per line).
   */
  type translate = (args: { id: string; text: string; from: string; to: string }) =>
    | string
    | string[]
    | Promise<string | string[]>;
}
