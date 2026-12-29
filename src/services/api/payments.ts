import { request } from "@/lib/http";
import { type Envelope, getAll } from "./shared";
import type { Payment } from "@/types/domain";

// Role-scoped server-side: a non-admin only ever sees their own payments;
// ADMIN sees every payment platform-wide (AdminPaymentsPage uses the same
// call under the listPayments alias below for that reason).
export async function listMyPayments(): Promise<Payment[]> {
  return getAll<Payment>("/payments");
}

export const listPayments = listMyPayments;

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
