import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { deleteOffer } from "@/services/api";
import { loadState } from "@/hooks/loadState";
import { queries } from "@/services/queries";
import { EditOfferDialog } from "@/pages/supplier/offers/EditOfferDialog";
import { ImageGallery } from "@/components/domain/ImageGallery";
import { Card, CardContent } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { PageSpinner } from "@/components/ui/Spinner";
import { ErrorState } from "@/components/ui/ErrorState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useAction } from "@/hooks/useAction";
import { Button } from "@/components/ui/Button";
import { formatDate, formatNumber } from "@/lib/utils";
import {
  approxUnitPriceBaisa,
  formatOmr,
  formatOmrAmount,
} from "@/lib/pool-pricing";

// The backend lets the owner edit only a PENDING/NEGOTIATION offer (409
// otherwise): once APPROVED its pool holds a copy of these fields. It
// still allows withdrawing any offer without a pool, but that only makes
// sense before a decision too — REJECTED offers auto-delete 30 days later
// (see product.offer.model.ts's TTL index).
const EDITABLE_STATUSES = ["PENDING", "NEGOTIATION"];

export function SupplierOfferDetailPage() {
  const { offerId } = useParams<{ offerId: string }>();
  const navigate = useNavigate();
  const offerQuery = useQuery(queries.offer(offerId!));
  const offer = offerQuery.data;
  const { isLoading, error, retry } = loadState(offerQuery);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const withdraw = useAction(deleteOffer, {
    failed: "Could not withdraw the offer.",
    onDone: () => navigate("/supplier/offers"),
  });

  if (isLoading) return <PageSpinner label="Loading offer…" />;
  if (error || !offer) return <ErrorState error={error} onRetry={retry} />;

  const canEdit = EDITABLE_STATUSES.includes(offer.status);

  return (
    <div className="mx-auto max-w-2xl">
      <Link to="/supplier/offers" className="mb-4 inline-block text-sm font-medium text-tertiary hover:underline">
        &larr; Back to offers
      </Link>

      <Card>
        <CardContent className="space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              {offer.brand && (
                <p className="text-sm font-medium uppercase tracking-wide text-slate-400">{offer.brand}</p>
              )}
              <h1 className="mt-1 font-heading text-2xl font-semibold text-primary">{offer.name}</h1>
            </div>
            <StatusBadge status={offer.status} domain="offer" />
          </div>

          {offer.images.length > 0 && <ImageGallery images={offer.images} name={offer.name} />}

          <p className="text-slate-600">{offer.description}</p>

          <dl className="grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-3">
            <div>
              <dt className="text-xs text-slate-400">Quantity</dt>
              <dd className="font-heading text-lg font-semibold text-primary">
                {formatNumber(offer.wholeQuantity)} {offer.unit.toLowerCase()}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Total wholesale price</dt>
              <dd className="font-heading text-lg font-semibold text-primary">
                {formatOmrAmount(offer.totalWholesalePrice)}
              </dd>
              <dd className="text-xs text-slate-500">
                ≈ {formatOmr(approxUnitPriceBaisa(offer))} OMR per {offer.unit.toLowerCase()}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Submitted</dt>
              <dd className="font-heading text-lg font-semibold text-primary">{formatDate(offer.createdAt)}</dd>
            </div>
          </dl>

          {offer.adminComment && (
            <div className="rounded-lg border border-tertiary/20 bg-tertiary/5 p-4">
              <p className="text-sm font-medium text-primary">Note from admin</p>
              <p className="mt-1 text-sm text-slate-600">{offer.adminComment}</p>
            </div>
          )}

          {canEdit && (
            <div className="flex gap-2 border-t border-slate-100 pt-4">
              <Button variant="outline" onClick={() => setEditOpen(true)}>
                Edit offer
              </Button>
              <Button variant="danger" onClick={() => {
                withdraw.reset();
                setDeleteOpen(true);
              }}>
                Withdraw offer
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {editOpen && <EditOfferDialog offer={offer} onClose={() => setEditOpen(false)} />}

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Withdraw this offer?"
        description="This removes the offer from admin review. This cannot be undone."
        confirmLabel="Withdraw"
        danger
        action={withdraw}
        onConfirm={() => withdraw.run(offer._id)}
      />
    </div>
  );
}
