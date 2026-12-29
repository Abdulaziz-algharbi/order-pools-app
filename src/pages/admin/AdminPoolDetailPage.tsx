import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { createDelivery, updateDeliveryStatus } from "@/services/api";
import { loadState } from "@/hooks/loadState";
import { ErrorText } from "@/components/ui/ErrorText";
import { queries } from "@/services/queries";
import { PoolOverview, type PoolParticipantRow } from "@/components/domain/PoolOverview";
import { useAction } from "@/hooks/useAction";
import { ClosePoolDialog, type CloseAction } from "@/pages/admin/ClosePoolDialog";
import { MarkDeliveredDialog } from "@/components/domain/MarkDeliveredDialog";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/Button";
import { PageSpinner } from "@/components/ui/Spinner";
import { ErrorState } from "@/components/ui/ErrorState";
import { formatNumber } from "@/lib/utils";
import type { Pool } from "@/types/domain";

export function AdminPoolDetailPage() {
  const { poolId } = useParams<{ poolId: string }>();
  const poolQuery = useQuery(queries.pool(poolId!));
  const pool = poolQuery.data;
  const participantsQuery = useQuery(queries.poolParticipants(poolId!));
  const participants = participantsQuery.data;
  const deliveriesQuery = useQuery(queries.deliveries({ poolId: poolId! }));
  const { isLoading, error, retry } = loadState(poolQuery, participantsQuery, deliveriesQuery);

  const [confirmDelivered, setConfirmDelivered] = useState(false);
  const startDelivery = useAction(createDelivery, { failed: "Could not start the delivery." });
  const startTransit = useAction((id: string) => updateDeliveryStatus(id, "DELIVERING"), {
    failed: "Could not update the delivery.",
  });
  const markDelivered = useAction((id: string) => updateDeliveryStatus(id, "DELIVERED"), {
    failed: "Could not update the delivery.",
    onDone: () => setConfirmDelivered(false),
  });
  // The pool as it was when the dialog opened.
  const [closing, setClosing] = useState<{ action: CloseAction; pool: Pool } | null>(null);

  const delivery = deliveriesQuery.data?.[0];

  const rows: PoolParticipantRow[] = (participants ?? []).map((p) => ({
    key: p._id,
    label: p.companyName ?? "Unknown retailer",
    quantity: p.quantity,
  }));

  if (isLoading) return <PageSpinner label="Loading pool details…" />;
  if (error || !pool) return <ErrorState error={error} onRetry={retry} />;

  // Only meaningful once the pool's own endDate has passed while it never
  // reached its target — mirrors PoolController.expirePool()'s own guard
  // (OPEN + endDate in the past) so this button never appears just to 409.
  const canExpire = pool.status === "OPEN" && new Date(pool.endDate).getTime() <= Date.now();
  // PoolController.cancel()'s guard: not once a delivery has started. A
  // pool past its end date is expired instead, which says why.
  const canCancel = !canExpire && (pool.status === "OPEN" || pool.status === "TARGET_REACHED");

  return (
    <div className="mx-auto max-w-4xl">
      <Link to="/admin/pools" className="mb-4 inline-block text-sm font-medium text-tertiary hover:underline">
        &larr; Back to pools
      </Link>

      <PoolOverview pool={pool} participants={rows} pricingLocked>
        {delivery && (
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
            <p className="mb-2 font-medium text-primary">Delivery</p>
            <p className="text-slate-600">
              Status: <StatusBadge status={delivery.deliveryStatus} domain="delivery" />
            </p>
            <p className="mt-1 text-slate-500">
              {formatNumber(pool.targetQuantity - pool.currentQuantity)} {pool.unit.toLowerCase()} for{" "}
              {pool.participantCount} retailers
            </p>
          </div>
        )}

        {pool.status === "TARGET_REACHED" && (
          <Button onClick={() => startDelivery.run(pool._id)} isLoading={startDelivery.isBusy}>
            Start delivery
          </Button>
        )}
        {delivery?.deliveryStatus === "PENDING" && (
          <Button onClick={() => {
              startDelivery.reset();
              startTransit.run(delivery._id);
            }} isLoading={startTransit.isBusy}>
            Start transit
          </Button>
        )}
        {delivery?.deliveryStatus === "DELIVERING" && (
          <Button
            onClick={() => {
              markDelivered.reset();
              setConfirmDelivered(true);
            }}
          >
            Mark delivered
          </Button>
        )}
        <ErrorText>{startDelivery.error ?? startTransit.error}</ErrorText>
        {canExpire && (
          <Button variant="danger" onClick={() => setClosing({ action: "expire", pool })}>
            Expire pool
          </Button>
        )}
        {canCancel && (
          <Button variant="danger" onClick={() => setClosing({ action: "cancel", pool })}>
            Cancel pool
          </Button>
        )}
      </PoolOverview>

      <MarkDeliveredDialog
        productName={confirmDelivered ? pool.productName : null}
        onClose={() => setConfirmDelivered(false)}
        action={markDelivered}
        onConfirm={() => delivery && markDelivered.run(delivery._id)}
      />

      {closing && <ClosePoolDialog {...closing} onClose={() => setClosing(null)} />}
    </div>
  );
}
