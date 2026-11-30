// Original minimal source showing how direct book and chapter links map into
// the content-source API. The example uses local sample data and makes no requests.
export function resolveUrl({ url }) {
  const match = /^https:\/\/fiction\.example\.org\/truyen\/([^/?#]+)(?:\/chuong-(\d+))?$/.exec(url);
  if (!match) return null;
  const id = decodeURIComponent(match[1]);
  return match[2]
    ? { kind: "chapter", id, chapterId: `chapter-${Number(match[2])}` }
    : { kind: "story", id };
}

export async function details({ id }) {
  return { id, title: id.replaceAll("-", " "), author: "Tác giả mẫu", status: "completed" };
}

export async function chapters({ id }) {
  return [
    { id: "chapter-1", title: "Chương 1: Mở đầu", number: 1 },
    { id: "chapter-2", title: "Chương 2: Tiếp nối", number: 2 },
  ];
}

export async function chapter({ id, chapterId }) {
  return {
    title: `${id} — ${chapterId}`,
    paragraphs: ["Đây là đoạn truyện mẫu do extension tự viết cung cấp."],
  };
}
