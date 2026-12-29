import { request } from "@/lib/http";
import { type Envelope, type Paged, getAll, getPage, statusQuery } from "./shared";
import type { SupplierPayout, SupplierPayoutStatus } from "@/types/domain";

// Role-scoped server-side: ADMIN sees every payout, SUPPLIER only payouts
// for pools built from their own offers.
export interface PayoutFilter {
  status?: SupplierPayoutStatus | SupplierPayoutStatus[];
}

export async function listPayouts(filter?: PayoutFilter): Promise<SupplierPayout[]> {
  return getAll<SupplierPayout>("/payouts", statusQuery(filter?.status));
}

export async function listPayoutsPage(
  filter: PayoutFilter,
  page: number,
  limit: number,
): Promise<Paged<SupplierPayout>> {
  return getPage<SupplierPayout>("/payouts", statusQuery(filter.status), page, limit);
}

export interface RecordPayoutInput {
  status?: SupplierPayoutStatus;
  transactionReference?: string;
  paidAt?: string;
}

// ADMIN only — records the actual (manual, off-Thawani) transfer.
// paidAt is auto-stamped server-side on a transition into COMPLETED
// unless supplied explicitly.
export async function recordPayout(id: string, patch: RecordPayoutInput): Promise<SupplierPayout> {
  const res = await request<Envelope<SupplierPayout>>(`/payouts/${id}`, {
    method: "PATCH",
    body: patch,
  });
  return res.data;
}
