// Small helpers that keep trees inside the limits of ui.schema.json (spec §8).

/** Cuts `s` to `max` characters (adds "…" when cut); `null`/`undefined` become "". */
export function clip(s, max) {
  const t = s == null ? "" : String(s);
  return t.length <= max ? t : t.slice(0, Math.max(0, max - 1)) + "…";
}

/** A node id (`[A-Za-z0-9_.:-]{1,64}`) made from any string: other characters become "_". */
export function safeId(s) {
  const t = String(s ?? "").replace(/[^A-Za-z0-9_.:-]/g, "_").slice(0, 64);
  return t.length > 0 ? t : "_";
}

/** Only http(s) URLs up to 2000 characters reach an image (spec §8); anything else is dropped. */
export function imageUrl(u) {
  return typeof u === "string" && /^https?:\/\//.test(u) && u.length <= 2000 ? u : undefined;
}

/** "Tác giả A, Tác giả B" from a list or a string. */
export function joinAuthors(authors) {
  if (Array.isArray(authors)) return authors.filter(Boolean).join(", ");
  return authors ? String(authors) : "";
}

/** Drops `undefined` fields, so trees stay valid with additionalProperties: false. */
export function compact(o) {
  const out = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined && v !== null && v !== "") out[k] = v;
  return out;
}
