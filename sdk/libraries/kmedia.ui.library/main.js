// kmedia.ui.library: the official library of screen templates (PLAN.md §4.13,
// spec §8): a browse screen with search, filters, grid / list and paging; a
// book's details; status panels and plain-language errors. Built only from
// the basic components, so it keeps the app's look.
//
// A library has no permissions of its own: whatever it calls runs with the
// rights of the plugin that imports it (spec §7.5).
export { browseScreen, KEEP } from "./browse.js";
export { allHaveCovers, coverGrid, itemList, MAX_ITEMS } from "./grid.js";
export { chip, itemCard, section, shelf } from "./components.js";
export { bookDetails, stripTags } from "./details.js";
export { commonEvent, emptyStatus, errorMessage, errorStatus, loadingStatus, needsServer } from "./status.js";
export { clip, compact, imageUrl, joinAuthors, safeId } from "./text.js";

export const VERSION = "1.1.0";
