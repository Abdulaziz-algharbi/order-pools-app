import { useQuery } from "@tanstack/react-query";
import { loadState } from "@/hooks/loadState";
import { queries } from "@/services/queries";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ErrorState } from "@/components/ui/ErrorState";
import { formatDate } from "@/lib/utils";
import { formatOmrAmount } from "@/lib/pool-pricing";
import type { SupplierPayout } from "@/types/domain";

// Role-scoped server-side to payouts for pools built from this supplier's
// own offers (see supplier.payouts.controller.ts) — no client-side
// filtering needed.
export function SupplierPayoutsPage() {
  const payoutsQuery = useQuery(queries.payouts());
  const payouts = payoutsQuery.data;
  const poolsQuery = useQuery(queries.pools());
  const pools = poolsQuery.data;
  const { isLoading, error, retry } = loadState(payoutsQuery, poolsQuery);

  const poolName = (poolId: string) => (pools ?? []).find((p) => p._id === poolId)?.productName ?? poolId;

  const columns: Column<SupplierPayout>[] = [
    { key: "pool", header: "Pool", render: (p) => poolName(p.pool_ref) },
    { key: "amount", header: "Amount owed", render: (p) => formatOmrAmount(p.amount) },
    { key: "status", header: "Status", render: (p) => <StatusBadge status={p.status} /> },
    {
      key: "reference",
      header: "Transaction ref.",
      render: (p) => p.transactionReference ?? "—",
      hideOnMobileCard: true,
    },
    { key: "paidAt", header: "Paid", render: (p) => (p.paidAt ? formatDate(p.paidAt) : "—") },
  ];

  return (
    <div>
      <PageHeader title="Payouts" description="What you're owed for completed pools, and their payment status." />

      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : (
        <DataTable
          columns={columns}
          data={payouts ?? []}
          rowKey={(p) => p._id}
          isLoading={isLoading}
          emptyTitle="No payouts yet"
          emptyDescription="A payout appears here automatically once one of your pools is fully delivered."
          renderMobileTitle={(p) => poolName(p.pool_ref)}
        />
      )}
    </div>
  );
}
