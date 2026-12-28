import { useNavigate } from "react-router-dom";
import { usePagedList } from "@/hooks/usePagedList";
import { queries } from "@/services/queries";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ErrorState } from "@/components/ui/ErrorState";
import { Pagination } from "@/components/ui/Pagination";
import { formatDate, formatNumber } from "@/lib/utils";
import { formatOmrAmount, poolAmount } from "@/lib/pool-pricing";
import type { Pool } from "@/types/domain";

const PAGE_SIZE = 20;

export function AdminPoolHistoryPage() {
  const navigate = useNavigate();
  const { items: pools, page, pageCount, goToPage, isLoading, error, retry } = usePagedList((n) =>
    queries.poolsPage({ status: ["COMPLETED", "CANCELLED"] }, n, PAGE_SIZE),
  );

  const columns: Column<Pool>[] = [
    {
      key: "product",
      header: "Product",
      render: (p) => (
        <div>
          <p className="font-medium text-primary">{p.productName}</p>
          <p className="text-xs text-slate-400">{p.supplierName}</p>
        </div>
      ),
    },
    {
      key: "value",
      header: "Total value",
      render: (p) => formatOmrAmount(poolAmount(p, p.targetQuantity - p.currentQuantity)),
    },
    {
      key: "quantity",
      header: "Quantity",
      render: (p) => `${formatNumber(p.targetQuantity - p.currentQuantity)} ${p.unit.toLowerCase()}`,
    },
    { key: "participants", header: "Retailers", render: (p) => p.participantCount },
    { key: "deadline", header: "Deadline", render: (p) => formatDate(p.endDate) },
    { key: "status", header: "Status", render: (p) => <StatusBadge status={p.status} domain="pool" /> },
  ];

  return (
    <div>
      <PageHeader title="Pool History" description="Pools that have completed or been cancelled, across all suppliers." />
      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={pools}
            rowKey={(p) => p._id}
            isLoading={isLoading}
            emptyTitle="No historical pools yet"
            renderMobileTitle={(p) => p.productName}
            onRowClick={(p) => navigate(`/admin/pools/${p._id}`)}
          />
          <Pagination page={page} pageCount={pageCount} onPageChange={goToPage} />
        </>
      )}
    </div>
  );
}
