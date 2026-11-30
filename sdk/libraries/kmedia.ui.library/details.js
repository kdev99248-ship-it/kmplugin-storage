// A book's detail screen (spec §8).
import { clip, imageUrl, joinAuthors, safeId } from "./text.js";

/**
 * Cover, title, authors, series, tags, description, reading progress, then
 * one button per format (`id`: `actionPrefix + format`) and any `actions`
 * (`[{id, text, variant?}]`).
 * `item`: `{title, authors?, cover?, series?, seriesIndex?, tags?, description?, progress?, formats?: [{format}]}`.
 */
export function bookDetails(item, { actionPrefix = "download:", actions = [], formatText = (f) => `Tải ${f.toUpperCase()}` } = {}) {
  const children = [];
  const cover = imageUrl(item.cover);
  if (cover) children.push({ type: "image", url: cover, aspect: 0.66, description: clip(item.title, 200) });
  children.push({ type: "text", text: clip(item.title || "(không tên)", 20000), style: "title" });
  const authors = joinAuthors(item.authors);
  if (authors) children.push({ type: "text", text: clip(authors, 20000), style: "caption", tone: "secondary" });
  if (item.series) {
    const n = item.seriesIndex != null ? ` #${item.seriesIndex}` : "";
    children.push({ type: "text", text: clip(`Bộ: ${item.series}${n}`, 20000), style: "caption" });
  }
  if (Array.isArray(item.tags) && item.tags.length) {
    children.push({ type: "text", text: clip(item.tags.join(" · "), 20000), style: "caption", tone: "secondary", maxLines: 2 });
  }
  if (typeof item.progress === "number") {
    const p = Math.min(1, Math.max(0, item.progress));
    children.push({ type: "progress", value: p, label: `Đã đọc ${Math.round(p * 100)}%` });
  }
  if (item.description) children.push({ type: "text", text: clip(stripTags(item.description), 20000), style: "body", maxLines: 12 });
  const buttons = [];
  for (const f of item.formats ?? []) {
    const format = String(f.format ?? f).toLowerCase();
    buttons.push({ type: "button", id: safeId(actionPrefix + format), text: clip(formatText(format), 60), variant: buttons.length === 0 ? "filled" : "outlined" });
  }
  for (const a of actions) {
    buttons.push({ type: "button", id: safeId(a.id), text: clip(a.text, 60), variant: a.variant ?? "outlined" });
  }
  if (buttons.length) children.push({ type: "row", gap: 8, children: buttons });
  return { type: "column", gap: 12, padding: 16, children };
}

/** Server descriptions are often HTML (Calibre, OPDS): keep the text, one line per paragraph. */
export function stripTags(html) {
  return String(html)
    .replace(/<\s*(br|\/p|\/div|\/li)\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
