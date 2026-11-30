// The browse screen template: search, filter tabs, grid or list, "load more",
// empty and error states, tap to open. A plugin gives it `load()` and routes
// `render` / `onEvent` of one screen through it.
import { MAX_ITEMS, allHaveCovers, coverGrid, itemList } from "./grid.js";
import { commonEvent, emptyStatus, errorMessage, errorStatus } from "./status.js";
import { clip, imageUrl, safeId } from "./text.js";

/** Items kept in the screen's state (spec §8: state ≤ 256 KB). */
export const KEEP = 300;

/**
 * Characters of JSON the kept items may take, so a list of long titles or
 * cover URLs stays well under the 256 KB state limit (the rest of the state,
 * the plugin's own keys, needs room too).
 */
export const KEEP_CHARS = 160_000;

/** The first items of `items` whose JSON fits in [KEEP_CHARS]; `cut` when some were left out. */
export function fit(items) {
  let size = 2;
  for (let i = 0; i < items.length; i++) {
    size += JSON.stringify(items[i]).length + 1;
    if (size > KEEP_CHARS) return { items: items.slice(0, i), cut: true };
  }
  return { items, cut: false };
}

/**
 * Makes a browse screen.
 *
 * - `load({query, filter, cursor})` → `{items, next?}`; items are
 *   `{id, title, authors?, subtitle?, cover?, trailing?, progress?}`, `next`
 *   is the cursor of the following page (none: last page). Throw on failure.
 * - `filters`: `[{id, title}]` shown as tabs (≤ 8); `load` gets the chosen `id`.
 * - `search`: `false`, or `{label, placeholder}` (default: a "Tìm" field).
 * - `open(item)`: what tapping an item returns (default: navigate to screen
 *   `detailScreen` (default `"details"`) with `params: {id}`).
 * - `view`: `"auto"` (grid when every item has a cover), `"grid"`, `"list"`.
 * - `columns`, `emptyTitle`, `emptyText`, `sectionTitle`, `sectionSubtitle`,
 *   `header` (nodes shown on top), `id`
 *   (prefix of node ids and of the state key; use one per browse screen).
 *
 * Returns `{render, onEvent}`. `onEvent` resolves to `null` for events that
 * are not its own, so a plugin can fall through to its own handling.
 * The library keeps its state under `state[id]` and leaves other keys alone.
 */
export function browseScreen(options) {
  const o = { id: "browse", columns: 6, view: "auto", search: {}, detailScreen: "details", emptyTitle: "Không có gì ở đây", ...options };
  if (typeof o.load !== "function") throw new TypeError("browseScreen needs a load function");
  const id = safeId(o.id);
  const ids = { q: `${id}.q`, tabs: `${id}.tabs`, grid: `${id}.grid`, list: `${id}.list`, retry: `${id}.retry`, view: `${id}.view` };
  const filters = (o.filters ?? []).slice(0, 8);
  // The first page that render loaded (render cannot store state), so a "more"
  // or a tap right after does not load it again. Only a cache: the context may go.
  let cached = null;

  const sub = (state) => ({ query: "", filter: filters[0]?.id ?? null, ...(state?.[id] ?? {}) });
  const keyOf = (s) => JSON.stringify([s.query ?? "", s.filter ?? null]);

  function slim(it) {
    const out = { id: String(it.id), title: clip(it.title, 300) };
    for (const k of ["subtitle", "trailing"]) if (it[k]) out[k] = clip(it[k], k === "trailing" ? 40 : 300);
    if (it.authors) out.authors = Array.isArray(it.authors) ? it.authors.slice(0, 5).map((a) => clip(a, 100)) : clip(it.authors, 300);
    const cover = imageUrl(it.cover ?? it.image);
    if (cover) out.cover = cover;
    if (typeof it.progress === "number") out.progress = it.progress;
    return out;
  }

  async function page(s, cursor) {
    const r = await o.load({ query: s.query ?? "", filter: s.filter ?? null, cursor: cursor ?? null });
    return { items: (r?.items ?? []).map(slim), next: r?.next ?? null };
  }

  async function current(s) {
    if (s.items) return { items: s.items, next: s.next ?? null };
    const key = keyOf(s);
    if (cached?.key === key) return cached.page;
    const p = await page(s, null);
    cached = { key, page: p };
    return p;
  }

  function mode(s, items) {
    const covers = allHaveCovers(items);
    const wanted = s.view ?? (o.view === "auto" ? (covers ? "grid" : "list") : o.view);
    return wanted === "grid" && covers ? "grid" : "list";
  }

  function body(s, items, next) {
    if (items.length === 0) {
      if (s.query) return emptyStatus("Không tìm thấy", `Không có kết quả cho "${clip(s.query, 100)}".`);
      return emptyStatus(o.emptyTitle, o.emptyText);
    }
    const keys = items.map((_, i) => `i${i}`);
    const more = Boolean(next) && items.length < KEEP;
    const view = mode(s, items) === "grid"
      ? coverGrid(items, { id: ids.grid, columns: o.columns ?? 6, adaptive: o.adaptiveGrid !== false, minCellWidth: o.minCellWidth, more, keys })
      : itemList(items, { id: ids.list, more, keys });
    if (!allHaveCovers(items)) return view;
    const toggle = { type: "button", id: ids.view, text: mode(s, items) === "grid" ? "Xem dạng danh sách" : "Xem dạng lưới", variant: "text" };
    return { type: "column", gap: 4, children: [toggle, view] };
  }

  async function render({ state }) {
    const s = sub(state);
    const children = [...(o.header ?? [])];
    if (o.search) {
      const field = { type: "textField", id: ids.q, label: clip(o.search.label ?? "Tìm", 60), value: clip(s.typed ?? s.query ?? "", 10000), singleLine: true };
      if (o.search.placeholder) field.placeholder = clip(o.search.placeholder, 100);
      children.push(field);
    }
    let content;
    if (s.error) {
      content = errorStatus({ message: s.error }, { title: "Không tải được", retryId: ids.retry });
    } else {
      try {
        const { items, next } = await current(s);
        content = body(s, items, next);
      } catch (e) {
        content = errorStatus(e, { title: "Không tải được", retryId: ids.retry });
      }
    }
    if (filters.length) {
      const tabs = filters.map((f) => ({ id: safeId(f.id), title: clip(f.title, 40) }));
      content = { type: "tabs", id: ids.tabs, tabs, selected: safeId(s.filter ?? filters[0].id), children: [content] };
    }
    if (o.sectionTitle) content = { type: "section", title: clip(o.sectionTitle, 200), subtitle: o.sectionSubtitle ? clip(o.sectionSubtitle, 500) : undefined, children: [content] };
    children.push(content);
    return { type: "column", gap: 12, padding: 16, children };
  }

  /** A fresh first page for `s2` (new query or filter, or retry). */
  async function reload(state, s2) {
    const next = { ...s2, items: undefined, next: undefined, error: undefined };
    try {
      const p = await page(next, null);
      cached = { key: keyOf(next), page: p };
      const kept = fit(p.items);
      return { state: { ...(state ?? {}), [id]: { ...next, items: kept.items, next: kept.cut ? null : p.next } } };
    } catch (e) {
      return { state: { ...(state ?? {}), [id]: { ...next, error: errorMessage(e) } } };
    }
  }

  async function onEvent({ id: nodeId, event, value, state }) {
    const common = commonEvent({ id: nodeId });
    if (common) return common;
    if (typeof nodeId !== "string" || !nodeId.startsWith(id + ".")) return null;
    const s = sub(state);
    const put = (patch) => ({ state: { ...(state ?? {}), [id]: { ...s, ...patch } } });
    switch (nodeId) {
      case ids.q: {
        const text = clip(value?.value ?? s.typed ?? "", 200);
        if (event === "change") return put({ typed: text });
        if (event === "submit") return reload(state, { ...s, query: text.trim(), typed: undefined });
        return {};
      }
      case ids.tabs: {
        const f = filters.find((x) => safeId(x.id) === value?.tabId);
        if (event !== "select" || !f || f.id === s.filter) return {};
        return reload(state, { ...s, filter: f.id });
      }
      case ids.retry:
        return reload(state, s);
      case ids.view:
        return put({ view: (s.view ?? (o.view === "list" ? "list" : "grid")) === "grid" ? "list" : "grid" });
      case ids.grid:
      case ids.list: {
        const cur = await current(s);
        if (event === "more") {
          if (!cur.next || cur.items.length >= KEEP) return {};
          try {
            const p = await page(s, cur.next);
            const { items, cut } = fit([...cur.items, ...p.items].slice(0, Math.min(KEEP, MAX_ITEMS)));
            return put({ items, next: cut || items.length >= KEEP ? null : p.next, error: undefined });
          } catch (e) {
            return { toast: errorMessage(e) };
          }
        }
        if (event === "tap") {
          const item = cur.items[Number(String(value?.itemId ?? "").slice(1))];
          if (!item) return {};
          if (o.open) return (await o.open(item, s)) ?? {};
          return { navigate: { screen: o.detailScreen, params: { id: item.id } } };
        }
        return {};
      }
      default:
        return {};
    }
  }

  return { render, onEvent };
}
