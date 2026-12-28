import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { updateDeliveryStatus } from "@/services/api";
import { loadState } from "@/hooks/loadState";
import { queries } from "@/services/queries";
import { useAction } from "@/hooks/useAction";
import { ErrorText } from "@/components/ui/ErrorText";
import { MarkDeliveredDialog } from "@/components/domain/MarkDeliveredDialog";
import type { Pool } from "@/types/domain";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Spinner";
import { MapPinIcon } from "@/components/ui/icons";

export function AdminTrackPoolsPage() {
  const poolsQuery = useQuery(queries.pools({ status: ["DISTRIBUTING", "COMPLETED"] }));
  const pools = poolsQuery.data;
  const deliveriesQuery = useQuery(queries.deliveries());
  const deliveries = deliveriesQuery.data;
  const { isLoading, error, retry } = loadState(poolsQuery, deliveriesQuery);
  // The pool acted on last, so its card can say what went wrong.
  const [actedOn, setActedOn] = useState<string | null>(null);
  const [toDeliver, setToDeliver] = useState<{ pool: Pool; deliveryId: string } | null>(null);
  const startTransit = useAction((id: string) => updateDeliveryStatus(id, "DELIVERING"), {
    failed: "Could not update the delivery.",
  });
  const markDelivered = useAction((id: string) => updateDeliveryStatus(id, "DELIVERED"), {
    failed: "Could not update the delivery.",
    onDone: () => setToDeliver(null),
  });

  return (
    <div>
      <PageHeader title="Track Pools" description="Pools currently distributing or completed, with their delivery status." />

      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 2 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : (pools ?? []).length === 0 ? (
        <EmptyState
          icon={<MapPinIcon className="h-8 w-8" />}
          title="No deliveries in progress"
          description="Start a delivery from Met Pools to begin tracking it here."
        />
      ) : (
        <div className="space-y-3">
          {pools!.map((pool) => {
            const delivery = deliveries?.find((d) => d.pool_ref === pool._id);
            return (
              <Card key={pool._id}>
                <CardContent className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    {pool.supplierName && (
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{pool.supplierName}</p>
                    )}
                    <h3 className="font-heading text-base font-semibold text-primary">{pool.productName}</h3>
                    {delivery && (
                      <p className="mt-1 text-sm text-slate-500">
                        Delivery status: <span className="font-medium text-primary">{delivery.deliveryStatus}</span>
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge status={pool.status} domain="pool" />
                    {delivery?.deliveryStatus === "PENDING" && (
                      <Button size="sm" isLoading={startTransit.busyWith === delivery._id} disabled={startTransit.isBusy} onClick={() => {
                        setActedOn(pool._id);
                        startTransit.run(delivery._id);
                      }}>
                        Start transit
                      </Button>
                    )}
                    {delivery?.deliveryStatus === "DELIVERING" && (
                      <Button size="sm" onClick={() => {
                        markDelivered.reset();
                        setToDeliver({ pool, deliveryId: delivery._id });
                      }}>
                        Mark delivered
                      </Button>
                    )}
                  </div>
                  {actedOn === pool._id && <ErrorText className="w-full">{startTransit.error}</ErrorText>}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <MarkDeliveredDialog
        productName={toDeliver?.pool.productName ?? null}
        onClose={() => setToDeliver(null)}
        action={markDelivered}
        onConfirm={() => toDeliver && markDelivered.run(toDeliver.deliveryId)}
      />
    </div>
  );
}
