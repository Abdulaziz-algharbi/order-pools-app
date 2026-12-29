import { useAuth } from "@/context/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { queries } from "@/services/queries";
import { loadState } from "@/hooks/loadState";
import { ErrorState } from "@/components/ui/ErrorState";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { LinkButton } from "@/components/ui/LinkButton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Skeleton } from "@/components/ui/Spinner";

const RECENT_OFFERS = 5;

export function AdminDashboard() {
  const { user } = useAuth();

  // One small page of each: what's shown is how many there are.
  const offersQuery = useQuery(queries.offersPage({ status: ["PENDING", "NEGOTIATION"] }, 1, RECENT_OFFERS));
  const complaintsQuery = useQuery(queries.complaintsPage({ status: ["OPEN", "UNDER REVIEW"] }, 1, 1));
  const metPoolsQuery = useQuery(queries.poolsPage({ status: "TARGET_REACHED" }, 1, 1));
  const requestsQuery = useQuery(queries.supplierRequestsPage({ status: "PENDING" }, 1, 1));
  const offers = offersQuery.data?.items;
  // All or nothing: a count that couldn't be loaded must not look like 0.
  const { isLoading, error, retry } = loadState(offersQuery, complaintsQuery, metPoolsQuery, requestsQuery);

  const attentionItems = [
    {
      label: "Supplier offers to review",
      count: offersQuery.data?.total ?? 0,
      to: "/admin/offers",
      cta: "Review offers",
    },
    {
      label: "Pools met — ready to start delivery",
      count: metPoolsQuery.data?.total ?? 0,
      to: "/admin/met-pools",
      cta: "Start delivery",
    },
    {
      label: "Open complaints",
      count: complaintsQuery.data?.total ?? 0,
      to: "/admin/complaints",
      cta: "View complaints",
    },
    {
      label: "Supplier requests pending",
      count: requestsQuery.data?.total ?? 0,
      to: "/admin/suppliers",
      cta: "Review requests",
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Welcome back, ${user?.companyName ?? ""}`}
        description="Here's what requires your attention right now."
      />

      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {attentionItems.map((item) => (
            <Card key={item.label} className={item.count > 0 ? "border-tertiary/30" : undefined}>
              <CardContent className="flex h-full flex-col justify-between gap-4">
                <div>
                  <p className="font-heading text-3xl font-semibold text-primary">{item.count}</p>
                  <p className="mt-1 text-sm text-slate-500">{item.label}</p>
                </div>
                <LinkButton to={item.to} variant="outline" size="sm" className="w-full">
                  {item.cta}
                </LinkButton>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <section>
        <PageHeader title="Recent supplier offers" />
        <Card className="overflow-hidden p-0">
          {!offers ? (
            <p className="p-5 text-sm text-slate-500">{offersQuery.isLoading ? "Loading…" : "Not loaded."}</p>
          ) : offers.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">No offers currently awaiting review.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {offers.map((o) => (
                <div key={o._id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-primary">{o.name}</p>
                  </div>
                  <StatusBadge status={o.status} domain="offer" />
                </div>
              ))}
            </div>
          )}
        </Card>
      </section>
    </div>
  );
}
