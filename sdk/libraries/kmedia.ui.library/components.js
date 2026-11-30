// Small builders for the app-native UI nodes exposed by the plugin contract.
import { clip, compact, imageUrl, joinAuthors, safeId } from "./text.js";

function itemNode(item, key = item.id) {
  return compact({
    id: safeId(key),
    title: clip(item.title || "(không tên)", 300),
    subtitle: clip(item.subtitle ?? joinAuthors(item.authors), 300) || undefined,
    image: imageUrl(item.cover ?? item.image),
    trailing: item.trailing ? clip(item.trailing, 40) : undefined,
    progress: typeof item.progress === "number" ? Math.min(1, Math.max(0, item.progress)) : undefined,
  });
}

/** A native section heading, optional supporting text/action, and child nodes. */
export function section(title, children, { id, subtitle, action } = {}) {
  return compact({
    type: "section",
    id: id == null ? undefined : safeId(id),
    title: clip(title, 200),
    subtitle: subtitle ? clip(subtitle, 500) : undefined,
    children: Array.isArray(children) ? children : [],
    action: action ? { id: safeId(action.id), text: clip(action.text, 40) } : undefined,
  });
}

/** A native, horizontally scrolling shelf. */
export function shelf(items, { id = "shelf", title, more = false, itemWidth = 148, keys = null } = {}) {
  return {
    type: "shelf",
    id: safeId(id),
    title: title ? clip(title, 200) : undefined,
    items: (items ?? []).slice(0, 500).map((item, index) => itemNode(item, keys?.[index] ?? item.id)),
    more: Boolean(more),
    itemWidth: Math.min(240, Math.max(96, itemWidth)),
  };
}

/** A native AssistChip or FilterChip, depending on `kind`. */
export function chip(id, label, { kind = "filter", selected = false, enabled = true, icon } = {}) {
  return compact({
    type: "chip",
    id: safeId(id),
    label: clip(label, 60),
    kind: kind === "assist" ? "assist" : "filter",
    selected: Boolean(selected),
    enabled: Boolean(enabled),
    icon: typeof icon === "string" && /^[a-z_]{1,40}$/.test(icon) ? icon : undefined,
  });
}

/** A native clickable item card. Its item id is sent back as `value.itemId`. */
export function itemCard(item, { id = item.id } = {}) {
  return { type: "itemCard", id: safeId(id), item: itemNode(item) };
}
