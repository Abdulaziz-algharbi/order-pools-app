// What the calls of every domain share. Not part of the API layer's own
// exports (index.ts), except the shape of a page.
import { request } from "@/lib/http";
import { activePanel, panelToRole } from "@/lib/panel";

// `?as=<role>`: what an account with several roles may see is the union of
// them, but a panel shows one side only (an ADMIN who is also a RETAILER
// must not find everyone's payments under "My Joins"). Every list sends it
// through getPage; a single read passes it itself. Derived from the current
// URL. The backend only lets `as` narrow to a role the caller already holds.
export function panelScope(): { as?: string } {
  const panel = activePanel();
  return panel ? { as: panelToRole(panel) } : {};
}

export interface Envelope<T> {
  message: string;
  data: T;
  total?: number;
  page?: number;
  limit?: number;
}

// POSTs a new document and returns it as saved.
export async function create<T>(path: string, options: { body: unknown; anonymous?: boolean; query?: Query }): Promise<T> {
  const res = await request<Envelope<T>>(path, { method: "POST", ...options });
  return res.data;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageCount: number;
}

export type Query = NonNullable<Parameters<typeof request>[1]>["query"];

// The most the backend puts on one page (its MAX_PAGE_SIZE).
const MAX_PAGE_SIZE = 100;

// Every list endpoint answers one page, newest first. `page` starts at 1;
// the backend caps `limit`, so pages are counted by what it applied.
export async function getPage<T>(path: string, query: Query, page: number, limit: number): Promise<Paged<T>> {
  const res = await request<Envelope<T[]>>(path, { query: { ...panelScope(), ...query, page, limit } });
  const total = res.total ?? res.data.length;
  return {
    items: res.data,
    total,
    page: res.page ?? page,
    pageCount: Math.max(1, Math.ceil(total / (res.limit ?? limit))),
  };
}

// The whole list, page by page, for a screen that shows all of it
// (never to count, filter or look up a name: the backend does that). A list
// a user scrolls through should use getPage instead. An item added meanwhile
// pushes the rest one place down, so the same one can come back on two
// pages: kept once.
export async function getAll<T extends { _id: string }>(path: string, query?: Query): Promise<T[]> {
  // Once: every page from the same panel, even if the user leaves it meanwhile.
  const scoped = { ...panelScope(), ...query };
  const first = await getPage<T>(path, scoped, 1, MAX_PAGE_SIZE);
  const rest = await Promise.all(
    Array.from({ length: first.pageCount - 1 }, (_, i) => getPage<T>(path, scoped, i + 2, MAX_PAGE_SIZE)),
  );
  const items = [first, ...rest].flatMap((p) => p.items);
  return [...new Map(items.map((item) => [item._id, item])).values()];
}

export function statusQuery(status?: string | string[]): { status?: string } {
  const statuses = status === undefined ? [] : [status].flat();
  return statuses.length > 0 ? { status: statuses.join(",") } : {};
}
