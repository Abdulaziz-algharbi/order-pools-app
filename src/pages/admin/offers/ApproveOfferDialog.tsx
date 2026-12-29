import { useState } from "react";
import { ImageGallery } from "@/components/domain/ImageGallery";
import { Button } from "@/components/ui/Button";
import { ErrorText } from "@/components/ui/ErrorText";
import { FieldWrapper, Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { useAction } from "@/hooks/useAction";
import { ApiError } from "@/lib/http";
import { checkApproveTerms, formatOmrAmount } from "@/lib/pool-pricing";
import { formatNumber } from "@/lib/utils";
import { approveOffer, type ApproveOfferInput } from "@/services/api";
import type { ProductOffer } from "@/types/domain";

type TermsField = "minimumContribution" | "minimumContributionPrice";

const REQUIRED: Record<TermsField, string> = {
  minimumContribution: "Enter the minimum contribution.",
  minimumContributionPrice: "Enter the minimum contribution price.",
};

// A backend 400 on one of the terms (e.g. the break-even check), keyed by
// field, so it's shown where the admin typed it.
function termsErrorsFrom(error: unknown): Partial<Record<TermsField, string>> | null {
  if (!(error instanceof ApiError) || !error.errors || typeof error.errors !== "object") return null;
  const errors = error.errors as Record<string, unknown>;
  const found: Partial<Record<TermsField, string>> = {};
  for (const field of ["minimumContribution", "minimumContributionPrice"] as const) {
    const messages = errors[field];
    if (Array.isArray(messages) && typeof messages[0] === "string") found[field] = messages[0];
  }
  return Object.keys(found).length > 0 ? found : null;
}

/** Accepting an offer: the admin sets the terms of the pool it opens. */
export function ApproveOfferDialog({ offer, onClose }: { offer: ProductOffer; onClose: () => void }) {
  // Both terms start empty: nothing is filled in for the admin.
  const [form, setForm] = useState({ minimumContribution: "", minimumContributionPrice: "", endDate: "" });
  // "Required" only shows once the admin has tried to submit.
  const [attempted, setAttempted] = useState(false);
  // One request: the offer is approved only if its pool is created.
  const approve = useAction((input: ApproveOfferInput) => approveOffer(offer._id, input), {
    failed: "Could not process this decision.",
    onDone: onClose,
  });

  // Live check of the pool's terms against the offer (break-even, the
  // payment provider's minimum, the leftover), as the admin types.
  const check = checkApproveTerms(offer, form.minimumContribution, form.minimumContributionPrice);
  const serverErrors = termsErrorsFrom(approve.cause);
  const fieldError = (field: TermsField): string | undefined =>
    serverErrors?.[field] ??
    check[field].error ??
    (attempted && form[field].trim() === "" ? REQUIRED[field] : undefined);

  const change = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [field]: e.target.value });
    // What the server said was about the old terms.
    if (!approve.isBusy) approve.reset();
  };

  const confirm = () => {
    approve.reset();
    setAttempted(true);
    // The same rules the backend applies, shown under the fields.
    if (!check.terms) return;
    if (!form.endDate || new Date(form.endDate).getTime() <= Date.now()) {
      approve.refuse("Pool deadline must be in the future.");
      return;
    }
    approve.run({
      minimumContribution: check.terms.minimumContribution,
      minimumContributionPrice: check.terms.minimumContributionPrice,
      endDate: new Date(form.endDate).toISOString(),
      offerUpdatedAt: offer.updatedAt,
    });
  };

  return (
    <Modal
      open
      onClose={() => !approve.isBusy && onClose()}
      title="Accept this offer?"
      description="Set the pool's terms — retailers will be able to join immediately once created."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={approve.isBusy}>
            Cancel
          </Button>
          <Button onClick={confirm} isLoading={approve.isBusy}>
            Accept &amp; create pool
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {offer.images.length > 0 && <ImageGallery images={offer.images} name={offer.name} />}
        <p className="text-sm text-slate-600">
          The supplier asks {formatOmrAmount(offer.totalWholesalePrice)} for {formatNumber(offer.wholeQuantity)}{" "}
          {offer.unit.toLowerCase()}. Retailers join in lots; selling every lot at your price must cover that.
        </p>
        <FieldWrapper
          label="Minimum contribution (units per lot)"
          htmlFor="minimumContribution"
          required
          error={fieldError("minimumContribution")}
          hint={check.minimumContribution.hint}
        >
          <Input
            id="minimumContribution"
            type="number"
            min={1}
            step={1}
            max={offer.wholeQuantity}
            value={form.minimumContribution}
            hasError={!!fieldError("minimumContribution")}
            onChange={change("minimumContribution")}
          />
        </FieldWrapper>
        <FieldWrapper
          label="Minimum contribution price (OMR per lot)"
          htmlFor="minimumContributionPrice"
          required
          error={fieldError("minimumContributionPrice")}
          hint={check.minimumContributionPrice.hint}
        >
          <Input
            id="minimumContributionPrice"
            type="number"
            min={0.1}
            step="0.001"
            placeholder={check.pricePlaceholder}
            value={form.minimumContributionPrice}
            hasError={!!fieldError("minimumContributionPrice")}
            onChange={change("minimumContributionPrice")}
          />
        </FieldWrapper>
        <FieldWrapper label="Pool deadline" htmlFor="endDate" required>
          <Input id="endDate" type="date" value={form.endDate} onChange={change("endDate")} />
        </FieldWrapper>
        {/* An error about a term is shown under that term instead. */}
        <ErrorText>{serverErrors ? null : approve.error}</ErrorText>
      </div>
    </Modal>
  );
}
