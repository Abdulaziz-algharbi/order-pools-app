import { request } from "@/lib/http";
import { type Envelope, type Paged, create, getAll, getPage, statusQuery } from "./shared";
import type { ReviewRequestStatus, SupplierRemoveRequest, SupplierRequest } from "@/types/domain";

export interface ReviewFilter {
  status?: ReviewRequestStatus;
}

// The caller's own, or everyone's in the admin panel; the same for removal requests.
export async function listSupplierRequests(filter?: ReviewFilter): Promise<SupplierRequest[]> {
  return getAll<SupplierRequest>("/supplier-requests", statusQuery(filter?.status));
}

export async function listSupplierRequestsPage(
  filter: ReviewFilter,
  page: number,
  limit: number,
): Promise<Paged<SupplierRequest>> {
  return getPage<SupplierRequest>("/supplier-requests", statusQuery(filter.status), page, limit);
}

export interface CreateSupplierRequestInput {
  description: string;
  commercialRegistration: string;
  /** Optional — VAT registration is only mandatory above a turnover threshold. */
  vatNumber?: string;
}

export async function createSupplierRequest(
  input: CreateSupplierRequestInput,
): Promise<SupplierRequest> {
  return create<SupplierRequest>("/supplier-requests", { body: input });
}

export async function decideSupplierRequest(
  id: string,
  patch: { status: "APPROVED" | "REJECTED"; adminComment?: string },
): Promise<SupplierRequest> {
  const res = await request<Envelope<SupplierRequest>>(`/supplier-requests/${id}`, {
    method: "PATCH",
    body: patch,
  });
  return res.data;
}

// No create — a request only ever exists as a side effect of DELETE
// /auth/remove for a caller holding SUPPLIER (see AuthController.remove).
export async function listSupplierRemoveRequests(filter?: ReviewFilter): Promise<SupplierRemoveRequest[]> {
  return getAll<SupplierRemoveRequest>("/supplier-remove-requests", statusQuery(filter?.status));
}

// Approving deletes the requester's User + Auth records outright.
export async function decideSupplierRemoveRequest(
  id: string,
  patch: { status: "APPROVED" | "REJECTED"; adminComment?: string },
): Promise<SupplierRemoveRequest> {
  const res = await request<Envelope<SupplierRemoveRequest>>(`/supplier-remove-requests/${id}`, {
    method: "PATCH",
    body: patch,
  });
  return res.data;
}
