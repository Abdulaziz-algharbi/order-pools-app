// The offer form, shared by creating an offer and editing one.
import { approxUnitPriceBaisa, formatOmr, omrPriceError, wholeQuantityError } from "@/lib/pool-pricing";
import type { ProductOffer, ProductOfferUnit } from "@/types/domain";

/** What's typed in the form, as text. */
export interface OfferFormValue {
  name: string;
  description: string;
  brand: string;
  unit: ProductOfferUnit;
  wholeQuantity: string;
  totalWholesalePrice: string;
}

export type OfferFormErrors = Partial<Record<keyof OfferFormValue, string>>;

export const emptyOfferForm: OfferFormValue = {
  name: "",
  description: "",
  brand: "",
  unit: "PIECE",
  wholeQuantity: "",
  totalWholesalePrice: "",
};

export function offerFormOf(offer: ProductOffer): OfferFormValue {
  return {
    name: offer.name,
    description: offer.description,
    brand: offer.brand ?? "",
    unit: offer.unit,
    wholeQuantity: String(offer.wholeQuantity),
    totalWholesalePrice: String(offer.totalWholesalePrice),
  };
}

export function offerFormErrors(form: OfferFormValue): OfferFormErrors {
  const errors: OfferFormErrors = {};
  if (!form.name.trim()) errors.name = "Product name is required.";
  if (!form.description.trim()) errors.description = "Description is required.";
  const quantityError = wholeQuantityError(form.wholeQuantity);
  if (quantityError) errors.wholeQuantity = quantityError;
  const priceError = omrPriceError(form.totalWholesalePrice);
  if (priceError) errors.totalWholesalePrice = priceError;
  return errors;
}

/** The fields to send, once there are no errors. An emptied brand is null: no brand. */
export function offerInput(form: OfferFormValue) {
  return {
    name: form.name.trim(),
    description: form.description.trim(),
    brand: form.brand.trim() || null,
    unit: form.unit,
    wholeQuantity: Number(form.wholeQuantity),
    totalWholesalePrice: Number(form.totalWholesalePrice),
  };
}

/**
 * The read-only "≈ per unit" guide under the price, once both numbers are
 * valid. The supplier prices the whole offer; this only helps them check it.
 */
export function unitPriceHint(form: OfferFormValue): string {
  const base = "The price for the whole offer, all units together. It's what you're paid once the pool completes.";
  if (wholeQuantityError(form.wholeQuantity) || omrPriceError(form.totalWholesalePrice)) return base;
  const perUnit = approxUnitPriceBaisa({
    wholeQuantity: Number(form.wholeQuantity),
    totalWholesalePrice: Number(form.totalWholesalePrice),
  });
  return `${base} ≈ ${formatOmr(perUnit)} OMR per ${form.unit.toLowerCase()}.`;
}
