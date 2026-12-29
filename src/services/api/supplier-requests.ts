import { request } from "@/lib/http";
import { type Envelope, create, getAll } from "./shared";
import type { SupplierRemoveRequest, SupplierRequest } from "@/types/domain";

export async function listSupplierRequests(): Promise<SupplierRequest[]> {
  return getAll<SupplierRequest>("/supplier-requests");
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
export async function listSupplierRemoveRequests(): Promise<SupplierRemoveRequest[]> {
  return getAll<SupplierRemoveRequest>("/supplier-remove-requests");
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
