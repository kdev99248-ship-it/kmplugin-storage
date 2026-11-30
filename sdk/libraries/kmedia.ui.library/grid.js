// Cover grid and list of books (spec §8 imageGrid / list).
import { clip, compact, imageUrl, joinAuthors, safeId } from "./text.js";

/** Most items one grid or list may hold (ui.schema.json). */
export const MAX_ITEMS = 500;

function row(it, key) {
  return compact({
    id: safeId(key ?? it.id),
    title: clip(it.title || "(không tên)", 300),
    subtitle: clip(it.subtitle ?? joinAuthors(it.authors), 300) || undefined,
    image: imageUrl(it.cover ?? it.image),
    trailing: it.trailing ? clip(it.trailing, 40) : undefined,
    progress: typeof it.progress === "number" ? Math.min(1, Math.max(0, it.progress)) : undefined,
  });
}

/** Whether every item has a usable cover, so a grid can show all of them. */
export function allHaveCovers(items) {
  return items.length > 0 && items.every((it) => imageUrl(it.cover ?? it.image));
}

/**
 * A grid of covers. Items are `{id, title, cover, authors?, subtitle?, progress?}`;
 * an item without a cover would make the grid invalid, so [allHaveCovers]
 * decides between this and [itemList]. `keys[i]` replaces `items[i].id` as the
 * node id (ids must match `[A-Za-z0-9_.:-]{1,64}`).
 */
export function coverGrid(items, { id = "grid", columns = 6, more = false, adaptive = true, minCellWidth = 144, tabs = null, selected = null, keys = null } = {}) {
  const grid = {
    type: "imageGrid",
    id,
    columns: Math.min(6, Math.max(2, columns)),
    adaptive: Boolean(adaptive),
    minCellWidth: Math.min(280, Math.max(96, minCellWidth)),
    more: Boolean(more),
    items: items
      .slice(0, MAX_ITEMS)
      .map((it, i) => [it, i])
      .filter(([it]) => imageUrl(it.cover ?? it.image))
      .map(([it, i]) => row(it, keys?.[i])),
  };
  if (!tabs) return grid;
  return { type: "tabs", id: `${id}-tabs`, tabs, selected: selected ?? tabs[0].id, children: [grid] };
}

/** The same items as a list (covers optional). */
export function itemList(items, { id = "list", more = false, keys = null } = {}) {
  return { type: "list", id, more: Boolean(more), items: items.slice(0, MAX_ITEMS).map((it, i) => row(it, keys?.[i])) };
}
