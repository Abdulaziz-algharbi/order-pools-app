import { request } from "@/lib/http";
import { panelScope, type Envelope, create, getAll } from "./shared";
import type { Delivery, DeliveryStatus } from "@/types/domain";

export async function listDeliveries(): Promise<Delivery[]> {
  return getAll<Delivery>("/deliveries", panelScope());
}

// ADMIN only. A pool must have already reached its target (TARGET_REACHED)
// before a delivery can be created for it.
export async function createDelivery(poolId: string): Promise<Delivery> {
  return create<Delivery>("/deliveries", { body: { pool_ref: poolId } });
}

export async function updateDeliveryStatus(
  id: string,
  deliveryStatus: DeliveryStatus,
): Promise<Delivery> {
  // deliveredAt is set by the backend, not from this browser's clock.
  const res = await request<Envelope<Delivery>>(`/deliveries/${id}`, {
    method: "PATCH",
    body: { deliveryStatus },
  });
  return res.data;
}
