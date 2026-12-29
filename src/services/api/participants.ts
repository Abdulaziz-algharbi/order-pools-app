import { request } from "@/lib/http";
import { getAll } from "./shared";
import type { PoolParticipant } from "@/types/domain";

export async function listPoolParticipants(poolId: string): Promise<PoolParticipant[]> {
  return getAll<PoolParticipant>("/participants", { pool_ref: poolId });
}

// A retailer's own participation records across every pool they've joined.
export async function listMyParticipants(): Promise<PoolParticipant[]> {
  return getAll<PoolParticipant>("/participants");
}

export interface JoinPoolInput {
  pool_ref: string;
  address_ref: string;
  quantity: number;
}

export interface JoinPoolResult {
  participant: PoolParticipant;
  payment: { _id: string; amount: number; status: string };
  checkoutUrl: string;
}

// Reserves the quantity and opens a Thawani checkout session — the caller
// is expected to redirect the browser to `checkoutUrl` to actually pay.
export async function joinPool(input: JoinPoolInput): Promise<JoinPoolResult> {
  const res = await request<{
    message: string;
    data: PoolParticipant;
    payment: { _id: string; amount: number; status: string };
    checkoutUrl: string;
  }>("/participants", { method: "POST", body: input });
  return { participant: res.data, payment: res.payment, checkoutUrl: res.checkoutUrl };
}

export async function withdrawParticipant(id: string): Promise<void> {
  await request(`/participants/${id}`, { method: "DELETE" });
}
