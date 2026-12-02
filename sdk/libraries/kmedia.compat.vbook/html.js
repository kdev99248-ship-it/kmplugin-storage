// Jsoup-like wrappers over kmedia.html (synchronous, native). vBook scripts
// call `doc.select("a").first().attr("href")`, `els.size()`, `el.text()`.
import { html } from "kmedia";

const unwrap = new WeakMap();
const wrap = (node) => (node == null ? null : new Element(node));

export class Element {
  constructor(node) { unwrap.set(this, node); }
  text() { return unwrap.get(this).text ?? ""; }
  html() { return unwrap.get(this).innerHtml ?? ""; }
  outerHtml() { return unwrap.get(this).html ?? ""; }
  tagName() { return unwrap.get(this).tag ?? ""; }
  attr(name) {
    name = String(name);
    const node = unwrap.get(this);
    return (name.startsWith("abs:") ? node.absUrl(name.slice(4)) : node.attr(name)) ?? "";
  }
  hasAttr(name) { return unwrap.get(this).attr(String(name)) != null; }
  select(css) { return new Elements(unwrap.get(this).select(String(css)).map(wrap)); }
  selectFirst(css) { return wrap(unwrap.get(this).selectOne(String(css))); }
  selectXpath(expression) { return new Elements(unwrap.get(this).selectXpath(String(expression)).map(wrap)); }
  remove() { unwrap.get(this).remove(); return this; }
  toString() { return this.outerHtml(); }
}

export class Elements extends Array {
  static get [Symbol.species]() { return Array; }
  constructor(nodes = []) { super(); for (const node of nodes) this.push(node); }
  get(index) { return this[Number(index)] ?? null; }
  size() { return this.length; }
  isEmpty() { return this.length === 0; }
  first() { return this[0] ?? null; }
  last() { return this[this.length - 1] ?? null; }
  text() { return this.map((node) => node.text()).join(" "); }
  html() { return this.map((node) => node.html()).join("\n"); }
  outerHtml() { return this.map((node) => node.outerHtml()).join("\n"); }
  attr(name) {
    for (const node of this) if (node.hasAttr(String(name).replace(/^abs:/, ""))) return node.attr(name);
    return "";
  }
  select(css) { return new Elements(this.flatMap((node) => [...node.select(css)])); }
  selectFirst(css) { for (const node of this) { const found = node.selectFirst(css); if (found) return found; } return null; }
  selectXpath(expression) { return new Elements(this.flatMap((node) => [...node.selectXpath(expression)])); }
  remove() { for (const node of this) node.remove(); return this; }
  toString() { return this.outerHtml(); }
}

export const Html = Object.freeze({
  parse: (source, baseUrl) => wrap(html.parse(String(source ?? ""), baseUrl == null ? undefined : String(baseUrl))),
  clean: (source) => String(source ?? ""),
});
