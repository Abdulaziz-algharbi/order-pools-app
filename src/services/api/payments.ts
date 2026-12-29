import { request } from "@/lib/http";
import { type Envelope, type Paged, getAll, getPage } from "./shared";
import type { Payment } from "@/types/domain";

// The caller's own, or everyone's for an ADMIN: what each of these answers
// is limited by the backend.
export async function listMyPayments(): Promise<Payment[]> {
  return getAll<Payment>("/payments");
}

export async function listPaymentsPage(page: number, limit: number): Promise<Paged<Payment>> {
  return getPage<Payment>("/payments", undefined, page, limit);
}

// The ones an admin should look into: a refund that was refused, or a
// payment waiting too long for the provider. Few, so never in pages.
export async function listPaymentsNeedingAttention(): Promise<Payment[]> {
  return getAll<Payment>("/payments", { attention: true });
}

// Re-checks a payment's Thawani session and settles it if paid — this is
// what the checkout success/cancel landing page calls to reconcile.
export async function confirmPayment(id: string): Promise<Payment> {
  const res = await request<Envelope<Payment>>(`/payments/${id}/confirm`, { method: "POST" });
  return res.data;
}

export async function cancelPayment(id: string): Promise<Payment> {
  const res = await request<Envelope<Payment>>(`/payments/${id}/cancel`, { method: "POST" });
  return res.data;
}

// ADMIN only. Re-requests a failed refund against Thawani — only valid
// from REFUND_FAILED.
export async function retryRefund(id: string): Promise<Payment> {
  const res = await request<Envelope<Payment>>(`/payments/${id}/retry-refund`, { method: "POST" });
  return res.data;
}

// ADMIN only, from REFUND_PENDING: the admin saw in Thawani's own dashboard
// that the refund is done. Normally the backend finds out by itself.
export async function confirmRefund(id: string): Promise<Payment> {
  const res = await request<Envelope<Payment>>(`/payments/${id}/confirm-refund`, { method: "POST" });
  return res.data;
}
