// Types of the official library kmedia.ui.library 1.x (plugin-sdk/libraries/kmedia.ui.library).

declare module "kmedia.ui.library" {
  /** A book or story as a source lists it. `id` is the source's own id. */
  export interface Item {
    id: string;
    title: string;
    authors?: string[] | string;
    subtitle?: string;
    /** http(s) URL; items without one force the list view. */
    cover?: string;
    trailing?: string;
    /** 0–1. */
    progress?: number;
  }

  export interface Page {
    items: Item[];
    /** Cursor of the next page; none on the last page. */
    next?: string | null;
  }

  export interface ScreenArgs {
    screen: string;
    params?: unknown;
    state?: any;
  }

  export interface EventArgs extends ScreenArgs {
    id: string;
    event: string;
    value?: any;
  }

  /** What onEvent may answer (spec §8). */
  export interface EventAnswer {
    state?: any;
    navigate?: { screen: string; params?: unknown };
    back?: true;
    toast?: string;
  }

  export interface BrowseOptions {
    /** Prefix of node ids and key in `state` (default "browse"). One per browse screen. */
    id?: string;
    load(args: { query: string; filter: string | null; cursor: string | null }): Promise<Page>;
    /** Tabs, at most 8. */
    filters?: { id: string; title: string }[];
    /** `false` hides the search field. */
    search?: false | { label?: string; placeholder?: string };
    /** What a tap on an item answers; default navigates to `detailScreen` with `{id}`. */
    open?(item: Item, state: any): EventAnswer | Promise<EventAnswer>;
    detailScreen?: string;
    view?: "auto" | "grid" | "list";
    columns?: number;
    adaptiveGrid?: boolean;
    minCellWidth?: number;
    sectionTitle?: string;
    sectionSubtitle?: string;
    emptyTitle?: string;
    emptyText?: string;
    /** Nodes shown above the search field. */
    header?: object[];
  }

  export interface Browser {
    render(args: ScreenArgs): Promise<object>;
    /** `null` for events that are not the template's own. */
    onEvent(args: EventArgs): Promise<EventAnswer | null>;
  }

  export const KEEP: number;
  export const MAX_ITEMS: number;
  export const VERSION: string;

  export function browseScreen(options: BrowseOptions): Browser;

  export interface BookDetails extends Partial<Item> {
    title: string;
    series?: string;
    seriesIndex?: number;
    tags?: string[];
    /** Plain text or HTML (tags are stripped). */
    description?: string;
    formats?: ({ format: string } | string)[];
  }
  export function bookDetails(
    item: BookDetails,
    options?: { actionPrefix?: string; actions?: { id: string; text: string; variant?: "filled" | "outlined" | "text" }[]; formatText?(format: string): string },
  ): object;
  export function stripTags(html: string): string;

  export function coverGrid(items: Item[], options?: { id?: string; columns?: number; more?: boolean; adaptive?: boolean; minCellWidth?: number; tabs?: { id: string; title: string }[] | null; selected?: string | null; keys?: string[] | null }): object;
  export function itemList(items: Item[], options?: { id?: string; more?: boolean; keys?: string[] | null }): object;
  export function allHaveCovers(items: Item[]): boolean;
  export function section(title: string, children: object[], options?: { id?: string; subtitle?: string; action?: { id: string; text: string } }): object;
  export function shelf(items: Item[], options?: { id?: string; title?: string; more?: boolean; itemWidth?: number; keys?: string[] | null }): object;
  export function chip(id: string, label: string, options?: { kind?: "assist" | "filter"; selected?: boolean; enabled?: boolean; icon?: string }): object;
  export function itemCard(item: Item, options?: { id?: string }): object;

  /** A plain Vietnamese message for a KMediaError code (spec §5.2) or any Error. */
  export function errorMessage(e: unknown): string;
  export function errorStatus(e: unknown, options?: { title?: string; retryId?: string | null; retryText?: string }): object;
  export function emptyStatus(title?: string, text?: string, action?: { id: string; text: string }): object;
  export function loadingStatus(title?: string): object;
  /** "No server yet" with an "open settings" action answered by commonEvent. */
  export function needsServer(title?: string, text?: string): object;
  export function commonEvent(args: { id: string }): EventAnswer | null;

  export function clip(s: unknown, max: number): string;
  export function safeId(s: unknown): string;
  export function imageUrl(u: unknown): string | undefined;
  export function joinAuthors(authors: unknown): string;
  export function compact<T extends object>(o: T): Partial<T>;
}

declare module "kmedia.ui.library/browse" {
  export { browseScreen, KEEP } from "kmedia.ui.library";
}
declare module "kmedia.ui.library/grid" {
  export { allHaveCovers, coverGrid, itemList, MAX_ITEMS } from "kmedia.ui.library";
}
declare module "kmedia.ui.library/components" {
  export { section, shelf, chip, itemCard } from "kmedia.ui.library";
}

declare module "kmedia.ui.library/details" {
  export { bookDetails, stripTags } from "kmedia.ui.library";
}
declare module "kmedia.ui.library/status" {
  export { commonEvent, emptyStatus, errorMessage, errorStatus, loadingStatus, needsServer } from "kmedia.ui.library";
}
declare module "kmedia.ui.library/text" {
  export { clip, compact, imageUrl, joinAuthors, safeId } from "kmedia.ui.library";
}
