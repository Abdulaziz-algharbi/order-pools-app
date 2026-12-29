import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { LINKED_ITEM_CLASS, linkedItemAttrs, useLinkedItem } from "@/hooks/useLinkedItem";
import { LinkedItemNotice } from "@/components/domain/LinkedItemNotice";
import { createDelivery } from "@/services/api";
import { loadState } from "@/hooks/loadState";
import { queries } from "@/services/queries";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useAction } from "@/hooks/useAction";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Spinner";
import { LayersIcon } from "@/components/ui/icons";
import { cn, formatDate, formatNumber } from "@/lib/utils";
import type { Pool } from "@/types/domain";

export function AdminMetPoolsPage() {
  const navigate = useNavigate();
  const poolsQuery = useQuery(queries.pools({ status: "TARGET_REACHED" }));
  const pools = poolsQuery.data;
  const { isLoading, isSettled, error, retry } = loadState(poolsQuery);

  // A notification's ?pool=: the full pool to start delivering.
  const linked = useLinkedItem("pool", !isSettled || error ? null : (pools ?? []).map((p) => p._id));

  const [activePool, setActivePool] = useState<Pool | null>(null);
  const startDelivery = useAction(createDelivery, {
    failed: "Could not start delivery.",
    onDone: () => setActivePool(null),
  });

  return (
    <div>
      <PageHeader title="Met Pools" description="Pools that reached their target quantity and are ready to start delivery." />

      {linked.notFound && (
        <LinkedItemNotice>
          This pool isn't waiting for delivery any more — another admin may have already started it. See{" "}
          <Link to="/admin/track" className="font-medium text-tertiary hover:underline">
            Track Pools
          </Link>
          .
        </LinkedItemNotice>
      )}

      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-48 w-full" />
          ))}
        </div>
      ) : (pools ?? []).length === 0 ? (
        <EmptyState icon={<LayersIcon className="h-8 w-8" />} title="No pools awaiting delivery" />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {pools!.map((pool) => (
            <Card
              key={pool._id}
              {...linkedItemAttrs(linked.isLinked(pool._id))}
              className={cn(linked.isLinked(pool._id) && LINKED_ITEM_CLASS)}
            >
              <CardContent className="space-y-3">
                <div>
                  {pool.supplierName && (
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{pool.supplierName}</p>
                  )}
                  <h3 className="font-heading text-base font-semibold text-primary">{pool.productName}</h3>
                </div>
                <p className="text-sm text-slate-500">
                  {formatNumber(pool.targetQuantity)} {pool.unit.toLowerCase()} across {pool.participantCount} retailers
                </p>
                <p className="text-sm text-slate-500">Deadline was {formatDate(pool.endDate)}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button size="sm" variant="outline" onClick={() => navigate(`/admin/pools/${pool._id}`)}>
                    View details
                  </Button>
                  <Button size="sm" onClick={() => {
                      startDelivery.reset();
                      setActivePool(pool);
                    }}>
                    Start delivery
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!activePool}
        onClose={() => setActivePool(null)}
        title="Start delivery"
        description={activePool ? `Begin distributing ${activePool.productName} to participating retailers.` : ""}
        confirmLabel="Start delivery"
        action={startDelivery}
        onConfirm={() => activePool && startDelivery.run(activePool._id)}
      />
    </div>
  );
}
