import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { LINKED_ITEM_CLASS, linkedItemAttrs } from "@/hooks/useLinkedItem";
import { cldUrl } from "@/lib/cloudinary";
import { formatOmrAmount } from "@/lib/pool-pricing";
import { cn, formatDate, formatNumber } from "@/lib/utils";
import type { ProductOffer } from "@/types/domain";

interface OfferCardProps {
  offer: ProductOffer;
  /** The one a notification points at. */
  isLinked: boolean;
  onApprove: () => void;
  onNegotiate: () => void;
  onReject: () => void;
}

/** An offer awaiting the admin's decision. */
export function OfferCard({ offer: o, isLinked, onApprove, onNegotiate, onReject }: OfferCardProps) {
  return (
    <Card {...linkedItemAttrs(isLinked)} className={cn(isLinked && LINKED_ITEM_CLASS)}>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{o.companyName}</p>
            <h3 className="mt-0.5 font-heading text-base font-semibold text-primary">{o.name}</h3>
          </div>
          <StatusBadge status={o.status} domain="offer" />
        </div>
        <p className="text-sm text-slate-600">{o.description}</p>
        {/* Small previews here; the decision dialog shows them full size. */}
        {o.images.length > 0 ? (
          <ul className="flex gap-2 overflow-x-auto pb-1" aria-label={`${o.name} images`}>
            {o.images.map((image, i) => (
              <li key={image.publicId} className="relative shrink-0">
                <img
                  src={cldUrl(image, "thumb")}
                  alt={`${o.name}, image ${i + 1} of ${o.images.length}`}
                  loading="lazy"
                  className="h-16 w-16 rounded-lg object-cover"
                />
                {i === 0 && (
                  <span className="absolute bottom-1 left-1 rounded bg-primary/80 px-1 text-[10px] font-medium text-white">
                    Cover
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-slate-400">No images</p>
        )}
        <dl className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-slate-400">Quantity</dt>
            <dd className="font-medium text-primary">{formatNumber(o.wholeQuantity)} {o.unit.toLowerCase()}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-400">Total price</dt>
            <dd className="font-medium text-primary">{formatOmrAmount(o.totalWholesalePrice)}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-400">Submitted</dt>
            <dd className="font-medium text-primary">{formatDate(o.createdAt)}</dd>
          </div>
        </dl>
        {o.adminComment && (
          <div className="rounded-lg border border-tertiary/20 bg-tertiary/5 p-3 text-sm text-slate-600">
            <span className="font-medium text-primary">Previous note: </span>
            {o.adminComment}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={onApprove}>
            Accept
          </Button>
          <Button size="sm" variant="outline" onClick={onNegotiate}>
            Request negotiation
          </Button>
          <Button size="sm" variant="danger" onClick={onReject}>
            Reject
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
