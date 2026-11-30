import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
let source = root;
try { await readFile(path.join(source, "main.js")); }
catch { source = path.join(root, "plugin"); }
const plain = (value) => JSON.parse(JSON.stringify(value));
async function loadLibrary() {
  const context = vm.createContext({});
  const modules = new Map();
  for (const name of ["main", "browse", "grid", "components", "details", "status", "text"]) {
    const file = path.join(source, name + ".js");
    modules.set(file, new vm.SourceTextModule(await readFile(file, "utf8"), { context, identifier: file }));
  }
  const entry = modules.get(path.join(source, "main.js"));
  await entry.link((name, parent) => modules.get(path.resolve(path.dirname(parent.identifier), name)));
  await entry.evaluate();
  return entry.namespace;
}
function nodes(tree) { return [tree, ...(tree.children ?? []).flatMap(nodes)]; }

test("native builders sanitize IDs, labels, images and progress", async () => {
  const ui = await loadLibrary();
  const tree = ui.section("Khám phá", [
    ui.chip("open/link", "Tìm kiếm", { kind: "assist", icon: "invalid-icon" }),
    ui.shelf([{ id: "book/1", title: "Truyện", cover: "file:///private", progress: 2 }], { itemWidth: 999 }),
    ui.itemCard({ id: "book/2", title: "Truyện thứ hai" }),
  ]);
  assert.equal(tree.children[0].id, "open_link");
  assert.equal(tree.children[0].icon, undefined);
  assert.equal(tree.children[1].itemWidth, 240);
  assert.equal(tree.children[1].items[0].progress, 1);
  assert.equal(tree.children[1].items[0].image, undefined);
  assert.equal(tree.children[2].item.id, "book_2");
});
test("browse uses adaptive grid and preserves source IDs during navigation", async () => {
  const ui = await loadLibrary();
  const browser = ui.browseScreen({ id: "books", sectionTitle: "Sách", load: async () => ({ items: [{ id: "source/book 1", title: "Truyện", cover: "https://covers.test/1.jpg" }] }) });
  const tree = await browser.render({ state: {} });
  assert.ok(nodes(tree).some((node) => node.type === "imageGrid" && node.adaptive === true));
  assert.deepEqual(plain(await browser.onEvent({ id: "books.grid", event: "tap", value: { itemId: "i0" }, state: {} })), { navigate: { screen: "details", params: { id: "source/book 1" } } });
});
test("search loads only on submit and preserves unrelated screen state", async () => {
  const ui = await loadLibrary();
  const calls = [];
  const browser = ui.browseScreen({ id: "books", load: async (args) => { calls.push(args); return { items: [] }; } });
  const typed = await browser.onEvent({ id: "books.q", event: "change", value: { value: "Truyện" }, state: { untouched: 42 } });
  assert.equal(calls.length, 0);
  const submitted = await browser.onEvent({ id: "books.q", event: "submit", state: typed.state });
  assert.equal(calls[0].query, "Truyện");
  assert.equal(submitted.state.untouched, 42);
});
test("pagination failures keep the visible page and offer a readable error", async () => {
  const ui = await loadLibrary();
  const browser = ui.browseScreen({ id: "books", load: async ({ cursor }) => { if (cursor) throw { code: "network" }; return { items: [{ id: "1", title: "Truyện" }], next: "2" }; } });
  const before = plain(await browser.render({ state: {} }));
  const result = await browser.onEvent({ id: "books.list", event: "more", state: {} });
  assert.match(result.toast, /kết nối/);
  assert.deepEqual(plain(await browser.render({ state: {} })), before);
});
