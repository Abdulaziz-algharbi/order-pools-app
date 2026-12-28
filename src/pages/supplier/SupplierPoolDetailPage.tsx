import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { loadState } from "@/hooks/loadState";
import { queries } from "@/services/queries";
import { PoolOverview } from "@/components/domain/PoolOverview";
import { PageSpinner } from "@/components/ui/Spinner";
import { ErrorState } from "@/components/ui/ErrorState";

export function SupplierPoolDetailPage() {
  const { poolId } = useParams<{ poolId: string }>();
  const poolQuery = useQuery(queries.pool(poolId!));
  const pool = poolQuery.data;
  const { isLoading, error, retry } = loadState(poolQuery);

  if (isLoading) return <PageSpinner label="Loading pool details…" />;
  if (error || !pool) return <ErrorState error={error} onRetry={retry} />;

  return (
    <div className="mx-auto max-w-4xl">
      <Link to="/supplier/pools" className="mb-4 inline-block text-sm font-medium text-tertiary hover:underline">
        &larr; Back to active pools
      </Link>
      {/* Suppliers can't see who joined their pool (the backend only exposes
          participant identities to the admin and the retailer themselves) —
          just the aggregate participantCount shown inside PoolOverview. */}
      <PoolOverview pool={pool} />
    </div>
  );
}
