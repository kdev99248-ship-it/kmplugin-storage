// "Lời thoại và ghi chú": one plugin, the three reader hooks that run without a screen
// (spec 6.4). Pure functions of their input, no network, so they stay inside the hook budgets.
import { files } from "kmedia";

// highlight({id, text}): called with the text of the page on screen whenever it changes;
// at most 4 ms of CPU, so only a regular expression, no loops over the whole book.
export function highlight({ id, text }) {
  if (id !== "dialogue") return [];
  const out = [];
  const re = /“[^”]*”|"[^"\n]*"/g;
  let m;
  while ((m = re.exec(text))) out.push({ start: m.index, end: m.index + m[0].length, style: { color: "blue" } });
  return out;
}

// exportBook({id, book, highlights, bookmarks}): the book's own highlights and bookmarks; the app
// asks the user where to save the returned file.
export function exportBook({ book, highlights, bookmarks }) {
  const lines = [`# ${book.title}`, ""];
  let chapter = null;
  for (const h of highlights) {
    if (h.chapter && h.chapter !== chapter) {
      chapter = h.chapter;
      lines.push(`## ${chapter}`, "");
    }
    lines.push(`> ${h.text.replace(/\n+/g, " ")}`);
    if (h.note) lines.push("", h.note);
    lines.push("");
  }
  if (bookmarks.length) lines.push(`${bookmarks.length} dấu trang.`);
  return { fileName: `${book.title} - ghi chú.md`, data: lines.join("\n") };
}

// importFile({id, handle}): the file the user chose, as a handle; the result is added to the library.
export async function importFile({ handle }) {
  const html = await files.read(handle, { as: "text" });
  const text = html
    .replace(/<(head|script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<\/(p|div|h[1-6]|li|tr)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ")
    .split("\n").map((l) => l.trim()).filter(Boolean).join("\n\n");
  const title = (/<title>([^<]*)<\/title>/i.exec(html)?.[1] ?? "Trang web").trim();
  return { fileName: `${title}.txt`, text };
}
