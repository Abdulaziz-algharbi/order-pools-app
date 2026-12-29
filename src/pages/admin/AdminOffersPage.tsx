import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useLinkedItem } from "@/hooks/useLinkedItem";
import { LinkedItemNotice } from "@/components/domain/LinkedItemNotice";
import { loadState } from "@/hooks/loadState";
import { queries } from "@/services/queries";
import { ApproveOfferDialog } from "@/pages/admin/offers/ApproveOfferDialog";
import { OfferCard } from "@/pages/admin/offers/OfferCard";
import { ReviewOfferDialog } from "@/pages/admin/offers/ReviewOfferDialog";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Spinner";
import { ListIcon } from "@/components/ui/icons";
import type { ProductOffer } from "@/types/domain";

export function AdminOffersPage() {
  const offersQuery = useQuery(queries.offers({ status: ["PENDING", "NEGOTIATION"] }));
  const offers = offersQuery.data;
  const { isLoading, isSettled, error, retry } = loadState(offersQuery);
  // A notification's ?offer=: the offer to review.
  const linked = useLinkedItem("offer", isSettled ? (offers ?? []).map((o) => o._id) : null);

  // The offer as it was when the dialog opened: that's what the admin decides on.
  const [deciding, setDeciding] = useState<{
    offer: ProductOffer;
    decision: "APPROVED" | "NEGOTIATION" | "REJECTED";
  } | null>(null);
  const close = () => setDeciding(null);

  return (
    <div>
      <PageHeader title="Supplier Offers" description="Review new wholesale offers awaiting a decision." />

      {linked.notFound && (
        <LinkedItemNotice>
          This offer isn't awaiting review any more — another admin may have already decided on it. See{" "}
          <Link to="/admin/offers-history" className="font-medium text-tertiary hover:underline">
            Offers History
          </Link>
          .
        </LinkedItemNotice>
      )}

      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-40 w-full" />
          ))}
        </div>
      ) : (offers ?? []).length === 0 ? (
        <EmptyState icon={<ListIcon className="h-8 w-8" />} title="No offers awaiting review" description="You're all caught up." />
      ) : (
        <div className="space-y-4">
          {offers!.map((o) => (
            <OfferCard
              key={o._id}
              offer={o}
              isLinked={linked.isLinked(o._id)}
              onApprove={() => setDeciding({ offer: o, decision: "APPROVED" })}
              onNegotiate={() => setDeciding({ offer: o, decision: "NEGOTIATION" })}
              onReject={() => setDeciding({ offer: o, decision: "REJECTED" })}
            />
          ))}
        </div>
      )}

      {deciding?.decision === "APPROVED" && <ApproveOfferDialog offer={deciding.offer} onClose={close} />}
      {deciding && deciding.decision !== "APPROVED" && (
        <ReviewOfferDialog offer={deciding.offer} decision={deciding.decision} onClose={close} />
      )}
    </div>
  );
}
