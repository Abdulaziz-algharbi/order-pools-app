import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { loadState } from "@/hooks/loadState";
import { usePagedList } from "@/hooks/usePagedList";
import { queries } from "@/services/queries";
import { RecordPayoutDialog } from "@/pages/admin/RecordPayoutDialog";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Pagination } from "@/components/ui/Pagination";
import { formatDate } from "@/lib/utils";
import { formatOmrAmount } from "@/lib/pool-pricing";
import type { SupplierPayout } from "@/types/domain";

const PAGE_SIZE = 20;

/** What's still owed is listed in full, so an old one is never out of sight on a later page. */
export function AdminPayoutsPage() {
  const owedQuery = useQuery(queries.payouts({ status: ["PENDING", "PROCESSING", "FAILED"] }));
  const owed = loadState(owedQuery);
  const paid = usePagedList((n) => queries.payoutsPage({ status: "COMPLETED" }, n, PAGE_SIZE), {
    sectionId: "paid-payouts",
  });
  const [recording, setRecording] = useState<SupplierPayout | null>(null);

  const columns: Column<SupplierPayout>[] = [
    { key: "pool", header: "Pool", render: (p) => p.productName ?? "Removed pool" },
    { key: "amount", header: "Amount owed", render: (p) => formatOmrAmount(p.amount) },
    { key: "status", header: "Status", render: (p) => <StatusBadge status={p.status} /> },
    {
      key: "reference",
      header: "Transaction ref.",
      render: (p) => p.transactionReference ?? "—",
      hideOnMobileCard: true,
    },
    { key: "paidAt", header: "Paid", render: (p) => (p.paidAt ? formatDate(p.paidAt) : "—") },
    {
      key: "actions",
      header: "",
      render: (p) => (
        <Button size="sm" variant="outline" onClick={() => setRecording(p)}>
          Record
        </Button>
      ),
    },
  ];
  const table = {
    columns,
    rowKey: (p: SupplierPayout) => p._id,
    renderMobileTitle: (p: SupplierPayout) => p.productName ?? "Removed pool",
  };

  return (
    <div className="space-y-8">
      <section aria-label="To pay">
        <PageHeader
          title="Supplier Payouts"
          description="Amounts owed to suppliers for completed pools, and their manual transfer status."
        />
        <h2 className="mb-3 font-heading text-lg font-semibold text-primary">To pay</h2>
        {owed.error ? (
          <ErrorState error={owed.error} onRetry={owed.retry} />
        ) : (
          <DataTable
            {...table}
            data={owedQuery.data ?? []}
            isLoading={owed.isLoading}
            emptyTitle="Nothing to pay"
            emptyDescription="Payouts are created automatically once a pool's delivery is completed."
          />
        )}
      </section>

      <section id="paid-payouts" aria-label="Paid">
        <h2 className="mb-3 font-heading text-lg font-semibold text-primary">Paid</h2>
        {paid.error ? (
          <ErrorState error={paid.error} onRetry={paid.retry} />
        ) : (
          <>
            <DataTable {...table} data={paid.items} isLoading={paid.isLoading} emptyTitle="None paid yet" />
            <Pagination page={paid.page} pageCount={paid.pageCount} onPageChange={paid.goToPage} />
          </>
        )}
      </section>

      {recording && <RecordPayoutDialog payout={recording} onClose={() => setRecording(null)} />}
    </div>
  );
}
