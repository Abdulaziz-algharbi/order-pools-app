import { usePagedList } from "@/hooks/usePagedList";
import { queries } from "@/services/queries";
import { PageHeader } from "@/components/layout/PageHeader";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Pagination } from "@/components/ui/Pagination";
import { ErrorState } from "@/components/ui/ErrorState";
import { formatDate } from "@/lib/utils";
import type { AppUser } from "@/types/domain";

const PAGE_SIZE = 20;

export function AdminRetailersPage() {
  const { items: retailers, page, pageCount, goToPage, isLoading, error, retry } = usePagedList((n) =>
    queries.usersPage("RETAILER", n, PAGE_SIZE),
  );

  const columns: Column<AppUser>[] = [
    {
      key: "business",
      header: "Business",
      render: (r) => (
        <div>
          <p className="font-medium text-primary">{r.companyName}</p>
          <p className="text-xs text-slate-400">{r.firstName} {r.lastName}</p>
        </div>
      ),
    },
    { key: "email", header: "Email", render: (r) => r.email },
    { key: "phone", header: "Phone", render: (r) => r.phoneNumber || "—" },
    { key: "since", header: "Member since", render: (r) => formatDate(r.createdAt) },
  ];

  return (
    <div>
      <PageHeader title="Retailers" description="All retailers registered on the platform." />
      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : (
        <>
        <DataTable
          columns={columns}
          data={retailers}
          rowKey={(r) => r._id}
          isLoading={isLoading}
          emptyTitle="No retailers yet"
          renderMobileTitle={(r) => r.companyName}
        />
        <Pagination page={page} pageCount={pageCount} onPageChange={goToPage} />
        </>
      )}
    </div>
  );
}
