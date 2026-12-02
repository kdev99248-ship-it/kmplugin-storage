// kmedia.compat.vbook 2.0: runs imported vBook extensions (see the library README).
// Generated plugins call createVbook; the vBook globals below are what a
// vBook script sees inside its own function scope (synchronous, like Rhino).
declare module "kmedia.compat.vbook" {
  export const VERSION: string;

  export interface StoryItem { id: string; title: string; cover?: string; author?: string; description?: string }
  export interface StoryPage { items: StoryItem[]; hasMore: boolean }

  export interface Vbook {
    /** Runs a script by plugin.json function name or file name; returns the success envelope or throws. */
    run(script: string, ...input: unknown[]): { code: 0; data: unknown; data2?: unknown };
    tabs(): { title: string; input: string; script: string }[];
    popular(args?: { page?: number }): StoryPage;
    latest(args?: { page?: number }): StoryPage;
    search(args?: { query?: string; page?: number }): StoryPage;
    details(args: { id: string }): StoryItem & { status: "ongoing" | "completed" | "unknown"; genres?: string[] };
    chapters(args: { id: string }): { id: string; title: string; number: number }[];
    chapter(args: { id?: string; chapterId?: string }):
      | { title: string; paragraphs: string[] }
      | { title: string; images: { url: string; headers?: Record<string, string> }[] };
  }

  export function createVbook(options: {
    /** File name (as in plugin.json, e.g. "home.js") → source, with load() already substituted. */
    scripts: Record<string, string>;
    /** vBook function (home, genre, search, detail, page, toc, chap) → file name. */
    mapping: Record<string, string>;
    source?: string;
    type?: "novel" | "comic";
    config?: Record<string, unknown>;
    name?: string;
    /** crypto-js, from `import CryptoJS from "kmedia.compat.vbook/crypto"`, when a script loads crypto.js. */
    crypto?: unknown;
  }): Vbook;

  /** Names passed to every script function, in order. */
  export const GLOBAL_NAMES: readonly string[];
  export function createGlobals(options?: { config?: Record<string, unknown>; name?: string; crypto?: unknown }): {
    globals: Record<string, unknown>;
    cleanup(): void;
  };
  export function compile(source: string, file: string): (...globals: unknown[]) => ((...args: string[]) => unknown) | undefined;
  export const Html: { parse(source: string, baseUrl?: string): unknown };
}

/** crypto-js 4.2.0 as an ES module (vBook's built-in `load('crypto.js')`). */
declare module "kmedia.compat.vbook/crypto" {
  const CryptoJS: any;
  export default CryptoJS;
}
