import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useLinkedItem } from "@/hooks/useLinkedItem";
import { LinkedItemNotice } from "@/components/domain/LinkedItemNotice";
import { cancelPayment, withdrawParticipant } from "@/services/api";
import { loadState } from "@/hooks/loadState";
import { queries } from "@/services/queries";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useAction } from "@/hooks/useAction";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { ErrorState } from "@/components/ui/ErrorState";
import { LinkButton } from "@/components/ui/LinkButton";
import { Button } from "@/components/ui/Button";
import { canLeaveJoin, joinBadgeStatus, formatDate, formatNumber, poolProgress } from "@/lib/utils";
import { formatOmrAmount, poolAmount } from "@/lib/pool-pricing";
import type { Payment, Pool, PoolParticipant } from "@/types/domain";

interface JoinRow {
  participant: PoolParticipant;
  pool: Pool;
  payment?: Payment;
}

export function MyJoinsPage() {
  const navigate = useNavigate();

  const participantsQuery = useQuery(queries.myParticipants());
  const participants = participantsQuery.data;
  const poolsQuery = useQuery(queries.pools({ joined: true }));
  const pools = poolsQuery.data;
  const paymentsQuery = useQuery(queries.myPayments());
  const payments = paymentsQuery.data;
  const { isLoading, isSettled, error, retry } = loadState(participantsQuery, poolsQuery, paymentsQuery);

  const [leaveTarget, setLeaveTarget] = useState<JoinRow | null>(null);
  const [cancelTarget, setCancelTarget] = useState<JoinRow | null>(null);
  const leave = useAction(withdrawParticipant, {
    failed: "Could not leave the pool.",
    onDone: () => setLeaveTarget(null),
  });
  const cancelCheckout = useAction(cancelPayment, {
    failed: "Could not cancel the checkout.",
    onDone: () => setCancelTarget(null),
  });

  const rows: JoinRow[] = (participants ?? [])
    .map((participant): JoinRow | null => {
      const pool = (pools ?? []).find((p) => p._id === participant.pool_ref);
      if (!pool) return null;
      const payment = (payments ?? []).find((p) => p._id === participant.payment_ref);
      return { participant, pool, payment };
    })
    .filter((r): r is JoinRow => r !== null)
    .sort((a, b) => new Date(b.participant.createdAt).getTime() - new Date(a.participant.createdAt).getTime());

  // A payment notification's ?pool=: the join in that pool.
  const linked = useLinkedItem("pool", !isSettled || error ? null : rows.map((r) => r.pool._id));

  const columns: Column<JoinRow>[] = [
    {
      key: "product",
      header: "Product",
      render: (r) => (
        <div>
          <p className="font-medium text-primary">{r.pool.productName}</p>
          <p className="text-xs text-slate-400">{r.pool.supplierName}</p>
        </div>
      ),
      hideOnMobileCard: true,
    },
    {
      key: "contribution",
      header: "My contribution",
      render: (r) => `${formatNumber(r.participant.quantity)} ${r.pool.unit.toLowerCase()}`,
    },
    { key: "total", header: "Total", render: (r) => formatOmrAmount(poolAmount(r.pool, r.participant.quantity)) },
    {
      key: "progress",
      header: "Pool progress",
      render: (r) => (
        <div className="w-32">
          <ProgressBar value={poolProgress(r.pool.targetQuantity - r.pool.currentQuantity, r.pool.targetQuantity)} />
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <StatusBadge status={joinBadgeStatus(r.participant, r.payment)} domain="participant" />,
    },
    { key: "joined", header: "Joined", render: (r) => formatDate(r.participant.createdAt) },
    {
      key: "actions",
      header: "",
      render: (r) => {
        // A PENDING payment means the retailer never landed back on
        // PaymentResultPage (see joinPool/PoolDetailPage) — this is the
        // only other way back to that checkout, or out of it.
        if (r.payment?.status === "PENDING" && r.payment.checkoutUrl) {
          const checkoutUrl = r.payment.checkoutUrl;
          return (
            <div className="flex justify-end gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  cancelCheckout.reset();
                  setCancelTarget(r);
                }}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  window.location.assign(checkoutUrl);
                }}
              >
                Resume checkout
              </Button>
            </div>
          );
        }
        if (canLeaveJoin(r.participant, r.pool)) {
          return (
            <Button
              size="sm"
              variant="outline"
              onClick={(e) => {
                e.stopPropagation();
                leave.reset();
                setLeaveTarget(r);
              }}
            >
              Leave
            </Button>
          );
        }
        return null;
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title="My Joins"
        description="Pools you're currently participating in."
        action={<LinkButton to="/retailer/pools" variant="outline" size="sm">Browse pools</LinkButton>}
      />

      {linked.notFound && <LinkedItemNotice>That pool isn't in your joins any more.</LinkedItemNotice>}

      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : (
        <DataTable
          columns={columns}
          data={rows}
          rowKey={(r) => r.participant._id}
          isLoading={isLoading}
          emptyTitle="You haven't joined any pools yet"
          emptyDescription="Browse active pools and join one to start saving on wholesale prices."
          onRowClick={(r) => navigate(`/retailer/pools/${r.pool._id}`)}
          renderMobileTitle={(r) => r.pool.productName}
          isRowLinked={(r) => linked.isLinked(r.pool._id)}
        />
      )}

      <ConfirmDialog
        open={!!leaveTarget}
        onClose={() => setLeaveTarget(null)}
        title="Leave this pool?"
        description={
          leaveTarget
            ? `This releases your ${formatNumber(leaveTarget.participant.quantity)} ${leaveTarget.pool.unit.toLowerCase()} contribution to "${leaveTarget.pool.productName}".${
                leaveTarget.payment?.status === "COMPLETED"
                  ? " We'll ask the payment provider for a full refund right away; your bank can take a few days to show it."
                  : ""
              }`
            : ""
        }
        confirmLabel="Leave pool"
        danger
        action={leave}
        onConfirm={() => leaveTarget && leave.run(leaveTarget.participant._id)}
      />

      <ConfirmDialog
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        title="Cancel this checkout?"
        description={
          cancelTarget
            ? `This cancels your pending payment for "${cancelTarget.pool.productName}" and releases the quantity you reserved. No charge was made.`
            : ""
        }
        confirmLabel="Cancel checkout"
        cancelLabel="Keep it"
        danger
        action={cancelCheckout}
        onConfirm={() => cancelTarget?.payment && cancelCheckout.run(cancelTarget.payment._id)}
      />
    </div>
  );
}
