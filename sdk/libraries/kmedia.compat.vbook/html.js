import { html } from "kmedia";

const unwrap = new WeakMap();
const wrap = (node) => node == null ? null : new Element(node);
class Element {
  constructor(node) { unwrap.set(this, node); }
  text() { return unwrap.get(this).text; }
  html() { return unwrap.get(this).innerHtml; }
  outerHtml() { return unwrap.get(this).html; }
  tagName() { return unwrap.get(this).tag; }
  attr(name) {
    name = String(name);
    const node = unwrap.get(this);
    return (name.startsWith("abs:") ? node.absUrl(name.slice(4)) : node.attr(name)) ?? "";
  }
  select(css) { return new Elements(unwrap.get(this).select(String(css)).map(wrap)); }
  selectXpath(expression) { return new Elements(unwrap.get(this).selectXpath(String(expression)).map(wrap)); }
  remove() { unwrap.get(this).remove(); return this; }
}

class Elements extends Array {
  static get [Symbol.species]() { return Array; }
  constructor(nodes) { super(); for (const node of nodes) this.push(node); }
  get(index) { return this[Number(index)] ?? null; }
  size() { return this.length; }
  first() { return this[0] ?? null; }
  last() { return this[this.length - 1] ?? null; }
  text() { return this.map((node) => node.text()).join(" "); }
  html() { return this.map((node) => node.html()).join("\n"); }
  attr(name) { return this.first()?.attr(name) ?? ""; }
  select(css) { return new Elements(this.flatMap((node) => [...node.select(css)])); }
  selectXpath(expression) { return new Elements(this.flatMap((node) => [...node.selectXpath(expression)])); }
  remove() { for (const node of this) node.remove(); return this; }
}

export const Html = Object.freeze({
  parse: (source, baseUrl) => wrap(html.parse(String(source), baseUrl)),
  select: (root, selector) => root.select(selector),
  selectXpath: (root, expression) => root.selectXpath(expression),
});
