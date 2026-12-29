import { request } from "@/lib/http";
import { type Envelope, type Paged, create, getAll, getPage, panelScope, statusQuery } from "./shared";
import type { ImageRef, Pool, ProductOffer, ProductOfferStatus, ProductOfferUnit, UploadedImage } from "@/types/domain";

export interface OfferFilter {
  status?: ProductOfferStatus | ProductOfferStatus[];
}

// Filtered and sorted (newest first) by the backend, so the admin's review
// queue and history don't each download every offer ever made.
export async function listOffers(filter?: OfferFilter): Promise<ProductOffer[]> {
  return getAll<ProductOffer>("/offers", statusQuery(filter?.status));
}

// One page of offers, newest first, for a list that grows without bound
// (the admin's history). `page` starts at 1; the backend caps `limit` at 100.
export async function listOffersPage(
  filter: OfferFilter,
  page: number,
  limit: number,
): Promise<Paged<ProductOffer>> {
  return getPage<ProductOffer>("/offers", statusQuery(filter.status), page, limit);
}

export async function getOffer(id: string): Promise<ProductOffer> {
  const res = await request<Envelope<ProductOffer>>(`/offers/${id}`, { query: panelScope() });
  return res.data;
}

export interface CreateOfferInput {
  name: string;
  description: string;
  brand?: string | null;
  unit?: ProductOfferUnit;
  /** Uploads from `uploadImage(file, "offer")`, in order — the first is the cover. */
  images?: UploadedImage[];
  wholeQuantity: number;
  /** OMR for the whole offer. */
  totalWholesalePrice: number;
}

export async function createOffer(input: CreateOfferInput): Promise<ProductOffer> {
  return create<ProductOffer>("/offers", { body: input });
}

export interface UpdateOwnOfferInput {
  name?: string;
  description?: string;
  brand?: string | null;
  unit?: ProductOfferUnit;
  /** The whole list, in order; replaces the stored one. Each is either one
   *  of the offer's current images, sent back as returned, or a new upload. */
  images?: Array<ImageRef | UploadedImage>;
  wholeQuantity?: number;
  /** OMR for the whole offer. */
  totalWholesalePrice?: number;
}

// The owning SUPPLIER's edit surface — product details/commercial terms.
export async function updateOwnOffer(id: string, patch: UpdateOwnOfferInput): Promise<ProductOffer> {
  // Scoped: from an account that's an ADMIN too, it would be taken as a review.
  const res = await request<Envelope<ProductOffer>>(`/offers/${id}`, {
    method: "PATCH",
    query: panelScope(),
    body: patch,
  });
  return res.data;
}

// ADMIN's review surface — status/adminComment only.
export async function reviewOffer(
  id: string,
  patch: { status: ProductOfferStatus; adminComment?: string },
): Promise<ProductOffer> {
  const res = await request<Envelope<ProductOffer>>(`/offers/${id}`, { method: "PATCH", body: patch });
  return res.data;
}

export interface ApproveOfferInput {
  minimumContribution: number;
  /** OMR per lot of `minimumContribution` units; must cover the supplier's cost of a lot. */
  minimumContributionPrice: number;
  startDate?: string;
  endDate: string;
  adminComment?: string;
  /** The offer's `updatedAt` as shown: refused (409) if it was edited since. */
  offerUpdatedAt: string;
}

// Approves the offer and creates its pool in one backend transaction —
// either both happen or neither does. (reviewOffer can't approve: a
// PATCH to APPROVED is refused, since a failed pool step afterwards used
// to leave an approved offer with no pool.) The pool's quantity is the
// offer's wholeQuantity, set server-side.
export async function approveOffer(
  id: string,
  input: ApproveOfferInput,
): Promise<{ offer: ProductOffer; pool: Pool }> {
  const res = await request<Envelope<{ offer: ProductOffer; pool: Pool }>>(`/offers/${id}/approve`, {
    method: "POST",
    body: input,
  });
  return res.data;
}

export async function deleteOffer(id: string): Promise<void> {
  await request(`/offers/${id}`, { method: "DELETE" });
}
