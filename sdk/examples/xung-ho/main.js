// "Đổi xưng hô": a `transforms` hook (spec 6.4). The app calls transform({id, text}) with the
// paragraphs of a chunk of the book (a few pages, joined by "\n") before laying them out, at most
// 20 ms of CPU per call. Return the changed text with the same number of lines: the app finds what
// changed, word by word, and draws the new words over the old ones. The book file is not touched;
// search, highlights and reading aloud keep the original text.
//
// Keep each change short (at most 40 characters on either side): longer runs are shown unchanged.

// Longest first, so "tại hạ" is not taken apart by a shorter entry.
const TABLE = [
  ["tại hạ", "tôi"],
  ["huynh đài", "anh"],
  ["sư huynh", "sư anh"],
  ["sư đệ", "sư em"],
  ["huynh", "anh"],
  ["tỷ tỷ", "chị"],
  ["muội muội", "em"],
  ["lão phu", "ta"],
].sort((a, b) => b[0].length - a[0].length);

// One regular expression for the whole table, whole words only (Vietnamese letters included).
const LETTER = "A-Za-zÀ-ỹ";
const RE = new RegExp(
  `(?<![${LETTER}])(${TABLE.map(([from]) => from.replace(/ /g, " +")).join("|")})(?![${LETTER}])`,
  "giu",
);
const BY_WORD = new Map(TABLE.map(([from, to]) => [from, to]));

/** "Huynh" → "Anh": the replacement takes the capital of the original. */
function sameCase(original, replacement) {
  return original[0] === original[0].toUpperCase() && original[0] !== original[0].toLowerCase()
    ? replacement[0].toUpperCase() + replacement.slice(1)
    : replacement;
}

export function transform({ id, text }) {
  if (id !== "xung-ho") return text;
  return text.replace(RE, (m) => sameCase(m, BY_WORD.get(m.toLowerCase().replace(/ +/g, " ")) ?? m));
}
