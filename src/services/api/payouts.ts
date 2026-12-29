import { request } from "@/lib/http";
import { type Envelope, getAll } from "./shared";
import type { SupplierPayout, SupplierPayoutStatus } from "@/types/domain";

// Role-scoped server-side: ADMIN sees every payout, SUPPLIER only payouts
// for pools built from their own offers.
export async function listPayouts(): Promise<SupplierPayout[]> {
  return getAll<SupplierPayout>("/payouts");
}

// ADMIN only — records the actual (manual, off-Thawani) transfer.
// paidAt is auto-stamped server-side on a transition into COMPLETED
// unless supplied explicitly.
export async function recordPayout(
  id: string,
  patch: { status?: SupplierPayoutStatus; transactionReference?: string; paidAt?: string },
): Promise<SupplierPayout> {
  const res = await request<Envelope<SupplierPayout>>(`/payouts/${id}`, {
    method: "PATCH",
    body: patch,
  });
  return res.data;
}
