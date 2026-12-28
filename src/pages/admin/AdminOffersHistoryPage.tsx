import { usePagedList } from "@/hooks/usePagedList";
import { queries } from "@/services/queries";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ErrorState } from "@/components/ui/ErrorState";
import { Pagination } from "@/components/ui/Pagination";
import { PackageIcon } from "@/components/ui/icons";
import { formatDate, formatNumber } from "@/lib/utils";
import { formatOmrAmount } from "@/lib/pool-pricing";
import { cldUrl } from "@/lib/cloudinary";
import type { ProductOffer } from "@/types/domain";

const OFFERS_HISTORY_PAGE_SIZE = 20;

export function AdminOffersHistoryPage() {
  const { items, page, pageCount, goToPage, isLoading, error, retry } = usePagedList((n) =>
    queries.offersPage({ status: ["APPROVED", "REJECTED"] }, n, OFFERS_HISTORY_PAGE_SIZE),
  );

  const columns: Column<ProductOffer>[] = [
    {
      key: "product",
      header: "Product",
      render: (o) => (
        <div className="flex items-center gap-3">
          {o.images?.[0] ? (
            <img
              src={cldUrl(o.images[0], "thumb")}
              alt={o.name}
              loading="lazy"
              className="h-10 w-10 shrink-0 rounded-md object-cover"
            />
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-slate-100">
              <PackageIcon role="img" aria-label="No product image" className="h-5 w-5 text-slate-300" />
            </div>
          )}
          <div>
            <p className="font-medium text-primary">{o.name}</p>
            {o.brand && <p className="text-xs text-slate-400">{o.brand}</p>}
          </div>
        </div>
      ),
    },
    { key: "quantity", header: "Quantity", render: (o) => `${formatNumber(o.wholeQuantity)} ${o.unit.toLowerCase()}` },
    { key: "price", header: "Total price", render: (o) => formatOmrAmount(o.totalWholesalePrice) },
    { key: "updated", header: "Updated", render: (o) => formatDate(o.updatedAt) },
    { key: "status", header: "Status", render: (o) => <StatusBadge status={o.status} domain="offer" /> },
  ];

  return (
    <div>
      <PageHeader title="Offers History" description="Previously approved or rejected supplier offers." />
      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={items}
            rowKey={(o) => o._id}
            isLoading={isLoading}
            emptyTitle="No processed offers yet"
            renderMobileTitle={(o) => o.name}
          />
          <Pagination page={page} pageCount={pageCount} onPageChange={goToPage} />
        </>
      )}
    </div>
  );
}
