// Test consumer of kmedia.ui.library: a fake catalogue, no network, so every
// path of the browse template can be driven and its trees recorded.
import { browseScreen, bookDetails, needsServer, commonEvent } from "kmedia.ui.library";
import { errorStatus } from "kmedia.ui.library/status";

const PAGE = 40;
const covered = Array.from({ length: 130 }, (_, i) => ({
  id: `book/${i + 1}`,
  title: i === 2 ? "Kiếm lai" : `Sách số ${i + 1}`,
  authors: [`Tác giả ${(i % 7) + 1}`],
  cover: `https://covers.test/${i + 1}.jpg`,
  progress: i === 0 ? 0.25 : undefined,
}));
const plain = [
  { id: "a b c", title: "Không bìa một", subtitle: "Bản TXT", trailing: "TXT" },
  { id: "x".repeat(100), title: "Không bìa hai với tên rất dài ".repeat(20) },
];

// long titles and cover URLs (query "__long"): paging must stop before the state outgrows its limit
const long = Array.from({ length: 300 }, (_, i) => ({
  id: `long/${i + 1}`,
  title: `Sách dài ${i + 1} `.repeat(30),
  cover: `https://covers.test/${"c".repeat(1900)}/${i + 1}.jpg`,
}));

let loads = 0;
export function loadCount() {
  return loads;
}

async function load({ query, filter, cursor }) {
  loads++;
  if (filter === "broken") throw Object.assign(new Error("connect failed"), { code: "network" });
  const all = query === "__long" ? long : (filter === "plain" ? plain : covered).filter((b) => !query || b.title.toLowerCase().includes(query.toLowerCase()));
  const start = Number(cursor ?? 0);
  const end = start + PAGE;
  return { items: all.slice(start, end), next: end < all.length ? String(end) : undefined };
}

const browser = browseScreen({
  id: "lib",
  load,
  filters: [{ id: "all", title: "Tất cả" }, { id: "plain", title: "Không bìa" }, { id: "broken", title: "Hỏng" }],
  search: { label: "Tìm sách", placeholder: "Tên sách" },
  emptyTitle: "Thư viện trống",
});

export async function render(args) {
  if (args.screen === "server") return needsServer();
  if (args.screen === "details") {
    const book = covered.find((b) => b.id === args.params?.id);
    if (!book) return errorStatus(new Error("Không thấy sách"), { retryId: null });
    return bookDetails({ ...book, series: "Bộ thử", seriesIndex: 2, tags: ["thử", "mẫu"], description: "<p>Dòng một</p><p>Dòng &amp; hai</p>", formats: [{ format: "epub" }, { format: "TXT" }] }, { actions: [{ id: "fav", text: "Yêu thích" }] });
  }
  return browser.render(args);
}

export async function onEvent(args) {
  const mine = await browser.onEvent(args);
  if (mine) return mine;
  if (args.id === "fav") return { toast: "Đã thích" };
  return commonEvent(args) ?? {};
}
