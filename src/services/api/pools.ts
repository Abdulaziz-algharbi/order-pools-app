import { request } from "@/lib/http";
import { panelScope, type Envelope, type Paged, getPage, getAll, statusQuery } from "./shared";
import type { Pool, PoolStatus } from "@/types/domain";

export interface PoolFilter {
  status?: PoolStatus | PoolStatus[];
  /** Only the pools the caller joined, whatever became of the join. */
  joined?: boolean;
}

// Newest first; the backend filters within what the caller may see.
export async function listPools(filter?: PoolFilter): Promise<Pool[]> {
  return getAll<Pool>("/pools", {
    ...panelScope(),
    ...statusQuery(filter?.status),
    ...(filter?.joined ? { joined: true } : {}),
  });
}

export interface PoolPageFilter extends Omit<PoolFilter, "joined"> {
  /** Part of the product or supplier name, in any case. */
  search?: string;
}

// One page of pools, for the lists people browse. `limit` is at most 100.
export async function listPoolsPage(filter: PoolPageFilter, page: number, limit: number): Promise<Paged<Pool>> {
  const search = filter.search?.trim();
  return getPage<Pool>(
    "/pools",
    { ...panelScope(), ...statusQuery(filter.status), ...(search ? { search } : {}) },
    page,
    limit,
  );
}

export async function getPool(id: string): Promise<Pool> {
  const res = await request<Envelope<Pool>>(`/pools/${id}`, { query: panelScope() });
  return res.data;
}

// How the refunds of a closed pool stand: Thawani has them, will be asked
// again for them by the backend, or refused them (an admin retries).
export interface ClosedPool {
  pool: Pool;
  refundsRequested: number;
  refundsWaiting: number;
  refundsFailed: number;
}

type ClosedPoolAnswer = Envelope<Pool> & Omit<ClosedPool, "pool">;

function closedPool({ data, refundsRequested, refundsWaiting, refundsFailed }: ClosedPoolAnswer): ClosedPool {
  return { pool: data, refundsRequested, refundsWaiting, refundsFailed };
}

export async function expirePool(id: string): Promise<ClosedPool> {
  return closedPool(await request<ClosedPoolAnswer>(`/pools/${id}/expire`, { method: "POST" }));
}

// ADMIN cancels an OPEN or TARGET_REACHED pool (PATCH /pools/:id
// { status: "CANCELLED" }, sent on its own): its unfinished checkouts are
// cancelled and every retailer who paid is refunded, like expirePool.
export async function cancelPool(id: string): Promise<ClosedPool> {
  return closedPool(
    await request<ClosedPoolAnswer>(`/pools/${id}`, { method: "PATCH", body: { status: "CANCELLED" } }),
  );
}
