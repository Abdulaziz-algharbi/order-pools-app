import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/ErrorState";
import { ErrorText } from "@/components/ui/ErrorText";
import { loadState } from "@/hooks/loadState";
import { useAction } from "@/hooks/useAction";
import { formatDate } from "@/lib/utils";
import { decideSupplierRemoveRequest } from "@/services/api";
import { queries } from "@/services/queries";

/** Suppliers asking to close their account. Not shown when there are none. */
export function RemovalRequestsSection() {
  const requestsQuery = useQuery(queries.supplierRemoveRequests({ status: "PENDING" }));
  const requests = requestsQuery.data ?? [];
  const { error, retry } = loadState(requestsQuery);
  // Approving is what deletes the account. Refused while the supplier has
  // unfinished pools, which the message names.
  const decide = useAction(
    (input: { id: string; status: "APPROVED" | "REJECTED" }) =>
      decideSupplierRemoveRequest(input.id, { status: input.status }),
    { failed: "Could not review the removal request." },
  );

  if (error) return <ErrorState title="Couldn't load the removal requests" error={error} onRetry={retry} />;
  // Refused because another admin decided it first: the request is gone, but not why.
  if (requests.length === 0) return <ErrorText>{decide.error}</ErrorText>;

  return (
    <section>
      <PageHeader title="Pending account-removal requests" description="Suppliers who have asked to close their account." />
      <ErrorText className="mb-3">{decide.error}</ErrorText>
      <div className="space-y-3">
        {requests.map((req) => {
          const button = (status: "APPROVED" | "REJECTED") => ({
            size: "sm" as const,
            onClick: () => decide.run({ id: req._id, status }),
            isLoading: decide.busyWith?.id === req._id && decide.busyWith.status === status,
            disabled: decide.isBusy,
          });
          return (
            <Card key={req._id}>
              <CardContent className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-medium text-primary">{req.companyName ?? "Removed account"}</p>
                  <p className="mt-1 text-sm text-slate-600">{req.reason}</p>
                  <p className="mt-1 text-xs text-slate-400">Submitted {formatDate(req.createdAt)}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button variant="outline" {...button("REJECTED")}>
                    Reject
                  </Button>
                  <Button variant="danger" {...button("APPROVED")}>
                    Approve &amp; delete account
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </section>
  );
}
