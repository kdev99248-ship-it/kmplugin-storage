/** Async compatibility surface for porting vBook source scripts to KMedia. */
declare module "kmedia.compat.vbook" {
  import type { Json, web, image } from "kmedia";

  export interface Result<T = unknown> { code: 0 | 1; data: T; data2?: unknown }
  export const Response: Readonly<{
    /** vBook's JSON envelope, serialized as a string. */
    success<T>(data: T, data2?: unknown): string;
    error(message: unknown): string;
  }>;

  export interface Element {
    text(): string;
    html(): string;
    outerHtml(): string;
    tagName(): string;
    /** Missing attributes return ""; abs:href resolves against the document URL. */
    attr(name: string): string;
    select(css: string): Elements;
    /** XPath 1.0 element node-sets only. */
    selectXpath(expression: string): Elements;
    remove(): this;
  }
  export interface Elements extends Array<Element> {
    get(index: number): Element | null;
    size(): number;
    first(): Element | null;
    last(): Element | null;
    text(): string;
    html(): string;
    attr(name: string): string;
    select(css: string): Elements;
    selectXpath(expression: string): Elements;
    remove(): this;
  }
  export const Html: Readonly<{
    parse(source: string, baseUrl?: string): Element;
    select(root: Element | Elements, selector: string): Elements;
    selectXpath(root: Element | Elements, expression: string): Elements;
  }>;

  export type QueryValue = string | number | boolean | null | undefined;
  export interface FetchOptions {
    method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD";
    headers?: Record<string, string>;
    queries?: Record<string, QueryValue | QueryValue[]>;
    /** Objects become form data unless Content-Type is application/json. */
    body?: string | Uint8Array | Record<string, Json>;
    timeout?: number;
    timeoutMs?: number;
    responseType?: "text" | "bytes";
    throwOnError?: boolean;
    cache?: "default" | "no-store";
  }
  export interface FetchResponse {
    readonly status: number;
    readonly ok: boolean;
    readonly url: string;
    readonly headers: Record<string, string>;
    readonly body: string | Uint8Array;
    text(): string;
    json<T = unknown>(): T;
    html(): Element;
    /** vBook blob is a base64 string, not a browser Blob object. */
    blob(): string;
    base64(): string;
    bytes(): Uint8Array;
  }
  export function fetch(url: string, options?: FetchOptions): Promise<FetchResponse>;
  export interface HttpBuilder {
    headers(headers: Record<string, string>): this;
    queries(query: NonNullable<FetchOptions["queries"]>): this;
    body(body: NonNullable<FetchOptions["body"]>): this;
    timeout(milliseconds: number): this;
    response(): Promise<FetchResponse>;
    string(): Promise<string>;
    html(): Promise<Element>;
    json<T = unknown>(): Promise<T>;
  }
  export const Http: Readonly<{ get(url: string): HttpBuilder; post(url: string): HttpBuilder }>;

  export const localStorage: Readonly<{
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: unknown): Promise<void>;
    removeItem(key: string): Promise<void>;
    clear(): Promise<void>;
  }>;
  export const console: Readonly<{
    log(...args: unknown[]): void;
    info(...args: unknown[]): void;
    debug(...args: unknown[]): void;
    warn(...args: unknown[]): void;
    error(...args: unknown[]): void;
  }>;
  export function sleep(milliseconds: number): Promise<void>;

  export interface BrowserApi {
    launch(url: string, milliseconds?: number): Promise<BrowserApi>;
    launchAsync(url: string, milliseconds?: number): Promise<BrowserApi>;
    loadHtml(html: string, baseUrl: string, milliseconds?: number): Promise<BrowserApi>;
    waitUrl(pattern: string, milliseconds?: number): Promise<string>;
    waitElement(selector: string, milliseconds?: number): Promise<boolean>;
    callJs<T extends Json = Json>(source: string): Promise<T>;
    getVariable<T extends Json = Json>(name: string): Promise<T>;
    click(selector: string): Promise<boolean>;
    block(patterns: string | string[]): Promise<void>;
    urls(): Promise<string[]>;
    setUserAgent(value: string): Promise<void>;
    overrideCookie(url: string, value: string): Promise<void>;
    cookies(url: string): Promise<string>;
    html(): Promise<string>;
    document(baseUrl?: string): Promise<Element>;
    close(): Promise<void>;
    withSession<T>(url: string, callback: (browser: BrowserApi) => Promise<T>, milliseconds?: number): Promise<T>;
    sleep(milliseconds: number): Promise<void>;
  }
  export const Browser: Readonly<BrowserApi>;
  export function createBrowser(host: typeof web): Readonly<BrowserApi>;

  export interface Image { readonly width: number; readonly height: number }
  export interface Canvas {
    readonly width: number;
    readonly height: number;
    drawImage(image: Image, dx: number, dy: number): this;
    drawImage(image: Image, dx: number, dy: number, dw: number, dh: number): this;
    drawImage(image: Image, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number): this;
    /** JPEG base64, without a data: prefix. */
    capture(): Promise<string>;
    clear(): this;
  }
  export interface GraphicsApi {
    createImage(base64OrDataUri: string): Promise<Image>;
    createCanvas(width: number, height: number): Canvas;
  }
  export const Graphics: Readonly<GraphicsApi>;
  export function createGraphics(host: typeof image): Readonly<GraphicsApi>;
}
