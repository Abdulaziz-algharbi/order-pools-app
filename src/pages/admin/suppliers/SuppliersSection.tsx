import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/ErrorState";
import { TrashIcon } from "@/components/ui/icons";
import { Pagination } from "@/components/ui/Pagination";
import { useAction } from "@/hooks/useAction";
import { usePagedList } from "@/hooks/usePagedList";
import { formatDate } from "@/lib/utils";
import { deleteUser } from "@/services/api";
import { queries } from "@/services/queries";
import type { AppUser } from "@/types/domain";

const PAGE_SIZE = 20;

export function SuppliersSection() {
  const suppliers = usePagedList((n) => queries.usersPage("SUPPLIER", n, PAGE_SIZE), { sectionId: "all-suppliers" });
  const [toDelete, setToDelete] = useState<AppUser | null>(null);
  const remove = useAction(deleteUser, {
    // e.g. they still have unfinished pools, which the message names.
    failed: "Could not delete the supplier.",
    onDone: () => setToDelete(null),
  });

  const columns: Column<AppUser>[] = [
    {
      key: "company",
      header: "Company",
      render: (s) => (
        <div>
          <p className="font-medium text-primary">{s.companyName}</p>
          <p className="text-xs text-slate-400">{s.firstName} {s.lastName}</p>
        </div>
      ),
    },
    { key: "email", header: "Email", render: (s) => s.email },
    { key: "since", header: "Since", render: (s) => formatDate(s.createdAt) },
    {
      key: "actions",
      header: "",
      render: (s) => (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            remove.reset();
            setToDelete(s);
          }}
          aria-label={`Delete ${s.companyName}`}
        >
          <TrashIcon className="h-4 w-4 text-red-600" />
        </Button>
      ),
    },
  ];

  return (
    <section id="all-suppliers">
      <PageHeader title="All suppliers" />
      {suppliers.error ? (
        <ErrorState error={suppliers.error} onRetry={suppliers.retry} />
      ) : (
        <>
          <DataTable
            columns={columns}
            data={suppliers.items}
            rowKey={(s) => s._id}
            isLoading={suppliers.isLoading}
            emptyTitle="No suppliers yet"
            renderMobileTitle={(s) => s.companyName}
          />
          <Pagination page={suppliers.page} pageCount={suppliers.pageCount} onPageChange={suppliers.goToPage} />
        </>
      )}

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Delete supplier?"
        description={toDelete ? `This will remove ${toDelete.companyName} from the platform. This cannot be undone.` : ""}
        confirmLabel="Delete"
        danger
        action={remove}
        onConfirm={() => toDelete && remove.run(toDelete._id)}
      />
    </section>
  );
}
