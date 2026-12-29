import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { loadState } from "@/hooks/loadState";
import { usePagedList } from "@/hooks/usePagedList";
import { queries } from "@/services/queries";
import { RespondDialog } from "@/pages/admin/complaints/RespondDialog";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Pagination } from "@/components/ui/Pagination";
import { Skeleton } from "@/components/ui/Spinner";
import { AlertIcon } from "@/components/ui/icons";
import type { Complaint } from "@/types/domain";

const PAGE_SIZE = 20;

/** Those still waiting are listed in full, so an old one is never out of sight on a later page. */
export function AdminComplaintsPage() {
  const waitingQuery = useQuery(queries.complaints({ status: ["OPEN", "UNDER REVIEW"] }));
  const waiting = loadState(waitingQuery);
  const resolved = usePagedList((n) => queries.complaintsPage({ status: "RESOLVED" }, n, PAGE_SIZE), {
    sectionId: "resolved-complaints",
  });
  const [responding, setResponding] = useState<Complaint | null>(null);

  return (
    <div className="space-y-8">
      <section aria-label="Waiting">
        <PageHeader title="Complaints" description="Complaints submitted by retailers and suppliers: those waiting for you, then the resolved ones." />
        {waiting.error ? (
          <ErrorState error={waiting.error} onRetry={waiting.retry} />
        ) : waiting.isLoading ? (
          <LoadingCards />
        ) : waitingQuery.data!.length === 0 ? (
          <EmptyState icon={<AlertIcon className="h-8 w-8" />} title="No complaints waiting" description="You're all caught up." />
        ) : (
          <div className="space-y-3">
            {waitingQuery.data!.map((c) => (
              <ComplaintCard key={c._id} complaint={c} onRespond={() => setResponding(c)} />
            ))}
          </div>
        )}
      </section>

      <section id="resolved-complaints" aria-label="Resolved">
        <h2 className="mb-3 font-heading text-lg font-semibold text-primary">Resolved</h2>
        {resolved.error ? (
          <ErrorState error={resolved.error} onRetry={resolved.retry} />
        ) : resolved.isLoading ? (
          <LoadingCards />
        ) : resolved.items.length === 0 ? (
          <p className="text-sm text-slate-500">None yet.</p>
        ) : (
          <div className="space-y-3">
            {resolved.items.map((c) => (
              <ComplaintCard key={c._id} complaint={c} />
            ))}
            <Pagination page={resolved.page} pageCount={resolved.pageCount} onPageChange={resolved.goToPage} />
          </div>
        )}
      </section>

      {responding && <RespondDialog complaint={responding} onClose={() => setResponding(null)} />}
    </div>
  );
}

function LoadingCards() {
  return (
    <div className="space-y-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} className="h-32 w-full" />
      ))}
    </div>
  );
}

function ComplaintCard({ complaint: c, onRespond }: { complaint: Complaint; onRespond?: () => void }) {
  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs text-slate-400">{c.companyName ?? "Removed account"}</p>
            <h3 className="font-medium text-primary">{c.title}</h3>
          </div>
          <StatusBadge status={c.status} domain="complaint" />
        </div>
        <p className="text-sm text-slate-600">{c.description}</p>
        {c.resolution && (
          <div className="rounded-lg bg-slate-50 p-3 text-sm">
            <p className="font-medium text-primary">Response</p>
            <p className="mt-1 text-slate-600">{c.resolution}</p>
          </div>
        )}
        {onRespond && (
          <Button size="sm" onClick={onRespond}>
            Respond
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
