import { useState } from "react";
import { usePagedList } from "@/hooks/usePagedList";
import { queries } from "@/services/queries";
import { EditComplaintDialog } from "@/pages/retailer/complaints/EditComplaintDialog";
import { NewComplaintDialog } from "@/pages/retailer/complaints/NewComplaintDialog";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Pagination } from "@/components/ui/Pagination";
import { Skeleton } from "@/components/ui/Spinner";
import { AlertIcon, PlusIcon } from "@/components/ui/icons";
import type { Complaint } from "@/types/domain";

const PAGE_SIZE = 20;

export function ComplaintsPage() {
  const { items: complaints, page, pageCount, goToPage, isLoading, error, retry } = usePagedList((n) =>
    queries.complaintsPage({}, n, PAGE_SIZE),
  );
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Complaint | null>(null);

  return (
    <div>
      <PageHeader
        title="Complaints"
        description="Raise an issue with a pool or delivery, and track its resolution."
        action={
          <Button onClick={() => setCreating(true)}>
            <PlusIcon className="h-4 w-4" /> New complaint
          </Button>
        }
      />

      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
        </div>
      ) : complaints.length === 0 ? (
        <EmptyState
          icon={<AlertIcon className="h-8 w-8" />}
          title="No complaints yet"
          description="If something goes wrong with a pool or delivery, you can report it here."
        />
      ) : (
        <div className="space-y-3">
          {complaints.map((c) => (
            <Card key={c._id}>
              <CardContent>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-medium text-primary">{c.title}</h3>
                    <p className="mt-1 text-sm text-slate-500">{c.description}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <StatusBadge status={c.status} domain="complaint" />
                    <Button size="sm" variant="outline" onClick={() => setEditing(c)}>
                      Edit
                    </Button>
                  </div>
                </div>
                {c.resolution && (
                  <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm">
                    <p className="font-medium text-primary">Response</p>
                    <p className="mt-1 text-slate-600">{c.resolution}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
          <Pagination page={page} pageCount={pageCount} onPageChange={goToPage} />
        </div>
      )}

      {creating && (
        <NewComplaintDialog
          onClose={() => setCreating(false)}
          onSent={() => {
            setCreating(false);
            goToPage(1); // where the newest are
          }}
        />
      )}
      {editing && <EditComplaintDialog complaint={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
