import { KMediaError, sleep } from "kmedia";
import { Html } from "./html.js";

/** Adapter for TV.1's permission-checked web session. No network runs here. */
export function createBrowser(web) {
  let session = null;
  let transition = Promise.resolve();
  function enqueue(operation) {
    const result = transition.then(operation);
    transition = result.catch(() => {});
    return result;
  }
  async function closeCurrent() {
    const previous = session;
    session = null;
    if (previous) await previous.close();
  }
  function current() {
    if (!session) throw new KMediaError("invalid", "Browser has no open session");
    return session;
  }
  function api() {
    if (!web?.open) throw new KMediaError("unavailable", "This app does not provide TV.1 web sessions");
    return web;
  }
  function timeout(value) {
    value = value == null ? 30000 : Number(value);
    if (!Number.isInteger(value) || value < 1 || value > 30000) throw new KMediaError("invalid", "Browser timeout must be an integer in 1..30000 ms");
    return value;
  }
  const browser = {
    launch(url, milliseconds) {
      return enqueue(async () => {
        await closeCurrent();
        session = await api().open(String(url), { timeout: timeout(milliseconds) });
        return browser;
      });
    },
    // Both names return promises; await before using the session.
    launchAsync: (url, milliseconds) => browser.launch(url, milliseconds),
    loadHtml(source, baseUrl, milliseconds) {
      return enqueue(async () => {
        await closeCurrent();
        const host = api();
        if (typeof host.loadHtml !== "function") throw new KMediaError("unavailable", "Web host does not support loadHtml");
        session = await host.loadHtml(String(source), { baseUrl: String(baseUrl), timeout: timeout(milliseconds) });
        return browser;
      });
    },
    async waitUrl(pattern, milliseconds) { return current().waitUrl(String(pattern), { timeout: timeout(milliseconds) }); },
    async waitElement(selector, milliseconds) { return current().waitElement(String(selector), { timeout: timeout(milliseconds) }); },
    async callJs(source) { return current().eval(String(source)); },
    async getVariable(name) {
      const path = String(name).split(".");
      if (path.some((part) => !/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(part))) throw new KMediaError("invalid", "Expected a JavaScript variable path");
      return current().eval(`globalThis${path.map((part) => `[${JSON.stringify(part)}]`).join("")}`);
    },
    async click(selector) {
      return current().eval(`(() => { const element = document.querySelector(${JSON.stringify(String(selector))}); if (!element) return false; element.click(); return true; })()`);
    },
    async block(patterns) { return current().block(Array.isArray(patterns) ? patterns.map(String) : [String(patterns)]); },
    async urls() { return current().urls(); },
    async setUserAgent(value) { return current().setUserAgent(String(value)); },
    async overrideCookie(url, value) { return current().setCookie(String(url), String(value)); },
    async cookies(url) { return current().cookies(String(url)); },
    async html() { return current().html(); },
    async document(baseUrl) { return Html.parse(await browser.html(), baseUrl ?? await current().eval("location.href")); },
    close: () => enqueue(closeCurrent),
    async withSession(url, callback, milliseconds) {
      await browser.launch(url, milliseconds);
      try { return await callback(browser); } finally { await browser.close(); }
    },
    sleep,
  };
  return Object.freeze(browser);
}
