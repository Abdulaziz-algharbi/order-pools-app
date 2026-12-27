/**
 * API layer — thin, typed wrappers around the real backend
 * (order-pools-backend `/api/v1/*`). Pages/components only ever import
 * from this module, never call `lib/http` directly, so this stays the one
 * place that knows each endpoint's request/response shape.
 *
 * Response envelopes are NOT uniform across the backend — most
 * getById/list/update calls return `{ message, data }`, several `create`
 * calls return the raw saved document, and `/auth/me` returns `{ user }`
 * — each function below unwraps whatever its specific endpoint actually
 * sends (see order-pools-backend docs), not a single assumed shape.
 */
import { request } from "@/lib/http";
import { type SignedUpload, type UploadOptions, uploadToCloudinary } from "@/lib/cloudinary";
import { activePanel, panelToRole } from "@/lib/panel";
import type {
  Address,
  AppNotification,
  AppUser,
  Complaint,
  ComplaintPriority,
  ComplaintStatus,
  Delivery,
  DeliveryStatus,
  ImageRef,
  Payment,
  Pool,
  PoolParticipant,
  PoolStatus,
  ProductOffer,
  ProductOfferStatus,
  ProductOfferUnit,
  SupplierPayout,
  SupplierPayoutStatus,
  SupplierRemoveRequest,
  SupplierRequest,
  UploadedImage,
} from "@/types/domain";

// `?as=<role>` for the endpoints whose visibility is the union of every
// role the caller holds (pools, deliveries, notifications): a RETAILER +
// SUPPLIER account browsing the supplier panel should only see its supplier
// side. Derived from the current URL, so every caller gets it for free.
// The backend only lets `as` narrow to a role the caller already holds.
function panelScope(): { as?: string } {
  const panel = activePanel();
  return panel ? { as: panelToRole(panel) } : {};
}

interface Envelope<T> {
  message: string;
  data: T;
  total?: number;
  page?: number;
  limit?: number;
}

// POSTs a new document and returns it as saved.
async function create<T>(path: string, options: { body: unknown; auth?: boolean }): Promise<T> {
  const res = await request<Envelope<T>>(path, { method: "POST", ...options });
  return res.data;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageCount: number;
}

type Query = NonNullable<Parameters<typeof request>[1]>["query"];

// The most the backend puts on one page (its MAX_PAGE_SIZE).
const MAX_PAGE_SIZE = 100;

// Every list endpoint answers one page, newest first. `page` starts at 1;
// the backend caps `limit`, so pages are counted by what it applied.
async function getPage<T>(path: string, query: Query, page: number, limit: number): Promise<Paged<T>> {
  const res = await request<Envelope<T[]>>(path, { query: { ...query, page, limit } });
  const total = res.total ?? res.data.length;
  return {
    items: res.data,
    total,
    page: res.page ?? page,
    pageCount: Math.max(1, Math.ceil(total / (res.limit ?? limit))),
  };
}

// The whole list, page by page, for a screen that needs all of it (to
// count, or to look items up by id). A list a user scrolls through should
// use getPage instead. An item added meanwhile pushes the rest one place
// down, so the same one can come back on two pages: kept once.
async function getAll<T extends { _id: string }>(path: string, query?: Query): Promise<T[]> {
  const first = await getPage<T>(path, query, 1, MAX_PAGE_SIZE);
  const rest = await Promise.all(
    Array.from({ length: first.pageCount - 1 }, (_, i) => getPage<T>(path, query, i + 2, MAX_PAGE_SIZE)),
  );
  const items = [first, ...rest].flatMap((p) => p.items);
  return [...new Map(items.map((item) => [item._id, item])).values()];
}

function statusQuery(status?: string | string[]): { status?: string } {
  const statuses = status === undefined ? [] : [status].flat();
  return statuses.length > 0 ? { status: statuses.join(",") } : {};
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

// Access/refresh tokens are set as httpOnly cookies by the backend — the
// response body carries no token for this layer to return.
export async function login(email: string, password: string): Promise<void> {
  await request("/auth/login", { method: "POST", body: { email, password }, auth: false });
}

export interface RegisterInput {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  companyName: string;
  password: string;
  /** Backend requires at least one already-created address id at registration time. */
  addresses: string[];
}

// Every account starts RETAILER-only (see AuthController.register) — there
// is no way to self-register as SUPPLIER; that's a separate promotion via
// createSupplierRequest() once signed in.
export async function register(input: RegisterInput): Promise<void> {
  await request("/auth/register", { method: "POST", body: input, auth: false });
}

export async function logout(): Promise<void> {
  await request("/auth/logout", { method: "POST" });
}

// The token from the emailed link. Public on the backend — the link may be
// opened while signed out, or on another device.
export async function verifyEmail(token: string): Promise<void> {
  await request("/auth/verify-email", { method: "POST", body: { token }, auth: false });
}

// Signed-in only. Rejects with 409 if already verified and 429 during the
// backend's resend cooldown — both carry a user-readable message.
export async function resendVerificationEmail(): Promise<string> {
  const res = await request<{ message: string }>("/auth/resend-verification", { method: "POST" });
  return res.message;
}

export async function fetchCurrentUser(): Promise<AppUser> {
  const res = await request<{ user: AppUser }>("/auth/me");
  return res.user;
}

export interface UpdateProfileInput {
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  companyName?: string;
  password?: string;
  commercialRegistration?: string | null;
  vatNumber?: string | null;
  /** A new upload (`uploadImage(file, "profile")`), or null to remove the current one. */
  profileImage?: UploadedImage | null;
}

// Self-service only — never roles or email (see auth.schema.ts
// updateOwnProfileSchema). A supplied password is re-hashed server-side
// exactly as it is on register.
export async function updateMyProfile(patch: UpdateProfileInput): Promise<AppUser> {
  const res = await request<{ message: string; user: AppUser }>("/auth/me", {
    method: "PATCH",
    body: patch,
  });
  return res.user;
}

// A RETAILER-only caller is deleted immediately (deleted: true). An ADMIN,
// or anyone with unsettled pools, is refused (409). A caller
// holding SUPPLIER instead opens a SupplierRemoveRequest for admin review
// — their account is untouched until that's approved (deleted: false; see
// AuthController.remove).
export async function removeAccount(reason: string): Promise<{ deleted: boolean }> {
  const res = await request<{ message: string; data?: unknown }>("/auth/remove", {
    method: "DELETE",
    body: { reason },
  });
  return { deleted: !res.data };
}

// ---------------------------------------------------------------------------
// Addresses
// ---------------------------------------------------------------------------

export interface CreateAddressInput {
  location: string;
  region: string;
  city: string;
  street?: string;
}

export async function listMyAddresses(): Promise<Address[]> {
  return getAll<Address>("/addresses");
}

// "/mine" needs a session: an expired one is refreshed and retried, where
// the open POST /addresses would save the address for nobody.
export async function createAddress(input: CreateAddressInput): Promise<Address> {
  return create<Address>("/addresses/mine", { body: input });
}

export async function updateAddress(
  id: string,
  patch: Partial<CreateAddressInput>,
): Promise<Address> {
  const res = await request<Envelope<Address>>(`/addresses/${id}`, {
    method: "PATCH",
    body: patch,
  });
  return res.data;
}

export async function deleteAddress(id: string): Promise<void> {
  await request(`/addresses/${id}`, { method: "DELETE" });
}

// Unauthenticated on purpose — mirrors how a brand-new account creates its
// first address before it has a token (see AuthController.register). Used
// by register() (via SignupPage) and createSupplierAccount() below, both
// of which need an address id before a user/token exists to own it.
export async function createUnlinkedAddress(input: CreateAddressInput): Promise<Address> {
  return create<Address>("/addresses", { body: input, auth: false });
}

// ---------------------------------------------------------------------------
// Pools
// ---------------------------------------------------------------------------

export interface PoolFilter {
  status?: PoolStatus | PoolStatus[];
}

// Newest first; the backend filters within what the caller may see.
export async function listPools(filter?: PoolFilter): Promise<Pool[]> {
  return getAll<Pool>("/pools", { ...panelScope(), ...statusQuery(filter?.status) });
}

export interface PoolPageFilter extends PoolFilter {
  /** Part of the product or supplier name, in any case. */
  search?: string;
}

// One page of pools, for the lists people browse. `limit` is at most 100.
export async function listPoolsPage(filter: PoolPageFilter, page: number, limit: number): Promise<Paged<Pool>> {
  const search = filter.search?.trim();
  return getPage<Pool>(
    "/pools",
    { ...panelScope(), ...statusQuery(filter.status), ...(search ? { search } : {}) },
    page,
    limit,
  );
}

export async function getPool(id: string): Promise<Pool> {
  const res = await request<Envelope<Pool>>(`/pools/${id}`, { query: panelScope() });
  return res.data;
}

export interface CreatePoolInput {
  productoffer_ref: string;
  minimumContribution: number;
  /** OMR per lot of `minimumContribution` units. */
  minimumContributionPrice: number;
  startDate?: string;
  endDate: string;
}

// ADMIN only, and only from an APPROVED offer whose earlier pool was
// CANCELLED (approving an offer already opens its first pool; one live
// pool per offer). The pool's quantity is the offer's wholeQuantity, and
// the backend snapshots the offer's display fields (name/description/
// images/unit) and its supplier's company name onto the pool.
export async function createPool(input: CreatePoolInput): Promise<Pool> {
  return create<Pool>("/pools", { body: input });
}

// No pricing and no currentQuantity: the backend refuses them once a pool
// exists (retailers joined at its terms; only joins and withdrawals move
// what's still free).
export interface UpdatePoolInput {
  startDate?: string;
  endDate?: string;
}

export async function updatePool(id: string, patch: UpdatePoolInput): Promise<Pool> {
  const res = await request<Envelope<Pool>>(`/pools/${id}`, { method: "PATCH", body: patch });
  return res.data;
}

// How the refunds of a closed pool stand: Thawani has them, will be asked
// again for them by the backend, or refused them (an admin retries).
export interface ClosedPool {
  pool: Pool;
  refundsRequested: number;
  refundsWaiting: number;
  refundsFailed: number;
}

export async function expirePool(
  id: string,
): Promise<ClosedPool> {
  const res = await request<{
    message: string;
    data: Pool;
    refundsRequested: number;
    refundsWaiting: number;
    refundsFailed: number;
  }>(`/pools/${id}/expire`, { method: "POST" });
  const { refundsRequested, refundsWaiting, refundsFailed } = res;
  return { pool: res.data, refundsRequested, refundsWaiting, refundsFailed };
}

// ADMIN cancels an OPEN or TARGET_REACHED pool (PATCH /pools/:id
// { status: "CANCELLED" }, sent on its own): its unfinished checkouts are
// cancelled and every retailer who paid is refunded, like expirePool.
export async function cancelPool(
  id: string,
): Promise<ClosedPool> {
  const res = await request<{
    message: string;
    data: Pool;
    refundsRequested: number;
    refundsWaiting: number;
    refundsFailed: number;
  }>(`/pools/${id}`, { method: "PATCH", body: { status: "CANCELLED" } });
  const { refundsRequested, refundsWaiting, refundsFailed } = res;
  return { pool: res.data, refundsRequested, refundsWaiting, refundsFailed };
}

// ---------------------------------------------------------------------------
// Pool participants (joining/withdrawing) & payments
// ---------------------------------------------------------------------------

export async function listPoolParticipants(poolId: string): Promise<PoolParticipant[]> {
  return getAll<PoolParticipant>("/participants", { pool_ref: poolId });
}

// A retailer's own participation records across every pool they've joined.
export async function listMyParticipants(): Promise<PoolParticipant[]> {
  return getAll<PoolParticipant>("/participants");
}

export interface JoinPoolInput {
  pool_ref: string;
  address_ref: string;
  quantity: number;
}

export interface JoinPoolResult {
  participant: PoolParticipant;
  payment: { _id: string; amount: number; status: string };
  checkoutUrl: string;
}

// Reserves the quantity and opens a Thawani checkout session — the caller
// is expected to redirect the browser to `checkoutUrl` to actually pay.
export async function joinPool(input: JoinPoolInput): Promise<JoinPoolResult> {
  const res = await request<{
    message: string;
    data: PoolParticipant;
    payment: { _id: string; amount: number; status: string };
    checkoutUrl: string;
  }>("/participants", { method: "POST", body: input });
  return { participant: res.data, payment: res.payment, checkoutUrl: res.checkoutUrl };
}

export async function withdrawParticipant(id: string): Promise<void> {
  await request(`/participants/${id}`, { method: "DELETE" });
}

export async function getPayment(id: string): Promise<Payment> {
  const res = await request<Envelope<Payment>>(`/payments/${id}`);
  return res.data;
}

// Role-scoped server-side: a non-admin only ever sees their own payments;
// ADMIN sees every payment platform-wide (AdminPaymentsPage uses the same
// call under the listPayments alias below for that reason).
export async function listMyPayments(): Promise<Payment[]> {
  return getAll<Payment>("/payments");
}

export const listPayments = listMyPayments;

// Re-checks a payment's Thawani session and settles it if paid — this is
// what the checkout success/cancel landing page calls to reconcile.
export async function confirmPayment(id: string): Promise<Payment> {
  const res = await request<Envelope<Payment>>(`/payments/${id}/confirm`, { method: "POST" });
  return res.data;
}

export async function cancelPayment(id: string): Promise<Payment> {
  const res = await request<Envelope<Payment>>(`/payments/${id}/cancel`, { method: "POST" });
  return res.data;
}

// ADMIN only. Re-requests a failed refund against Thawani — only valid
// from REFUND_FAILED.
export async function retryRefund(id: string): Promise<Payment> {
  const res = await request<Envelope<Payment>>(`/payments/${id}/retry-refund`, { method: "POST" });
  return res.data;
}

// ADMIN only. A deliberately manual confirmation (Thawani's refund-status
// response schema isn't confirmed from documentation — see
// thawani.gateway.ts) — only valid from REFUND_PENDING, after the admin has
// checked the Thawani merchant dashboard themselves.
export async function confirmRefund(id: string): Promise<Payment> {
  const res = await request<Envelope<Payment>>(`/payments/${id}/confirm-refund`, { method: "POST" });
  return res.data;
}

// ---------------------------------------------------------------------------
// Deliveries
// ---------------------------------------------------------------------------

export async function listDeliveries(): Promise<Delivery[]> {
  return getAll<Delivery>("/deliveries", panelScope());
}

export async function getDeliveryForPool(poolId: string): Promise<Delivery | undefined> {
  const deliveries = await listDeliveries();
  return deliveries.find((d) => d.pool_ref === poolId);
}

// ADMIN only. A pool must have already reached its target (TARGET_REACHED)
// before a delivery can be created for it.
export async function createDelivery(poolId: string): Promise<Delivery> {
  return create<Delivery>("/deliveries", { body: { pool_ref: poolId } });
}

export async function updateDeliveryStatus(
  id: string,
  deliveryStatus: DeliveryStatus,
): Promise<Delivery> {
  // deliveredAt is set by the backend, not from this browser's clock.
  const res = await request<Envelope<Delivery>>(`/deliveries/${id}`, {
    method: "PATCH",
    body: { deliveryStatus },
  });
  return res.data;
}

// ---------------------------------------------------------------------------
// Product offers (supplier wholesale listings, admin-reviewed)
// ---------------------------------------------------------------------------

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
  const res = await request<Envelope<ProductOffer>>(`/offers/${id}`);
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
  const res = await request<Envelope<ProductOffer>>(`/offers/${id}`, { method: "PATCH", body: patch });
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

// ---------------------------------------------------------------------------
// Complaints
// ---------------------------------------------------------------------------

export interface ComplaintFilter {
  status?: ComplaintStatus | ComplaintStatus[];
}

export async function listComplaints(filter?: ComplaintFilter): Promise<Complaint[]> {
  const all = await getAll<Complaint>("/complaints");
  if (!filter?.status) return all;
  const statuses = Array.isArray(filter.status) ? filter.status : [filter.status];
  return all.filter((c) => statuses.includes(c.status));
}

export interface CreateComplaintInput {
  pool_ref: string;
  title: string;
  description: string;
  priority?: ComplaintPriority;
}

export async function createComplaint(input: CreateComplaintInput): Promise<Complaint> {
  return create<Complaint>("/complaints", { body: input });
}

// The filer's own edit surface.
export async function updateOwnComplaint(
  id: string,
  patch: { title?: string; description?: string; priority?: ComplaintPriority },
): Promise<Complaint> {
  const res = await request<Envelope<Complaint>>(`/complaints/${id}`, { method: "PATCH", body: patch });
  return res.data;
}

// ADMIN's response surface.
export async function respondToComplaint(
  id: string,
  patch: { resolution?: string; status?: ComplaintStatus },
): Promise<Complaint> {
  const res = await request<Envelope<Complaint>>(`/complaints/${id}`, { method: "PATCH", body: patch });
  return res.data;
}

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

// Always scoped to the caller by the backend — there's no userId param to
// pass; a non-admin's `recipients[]` also comes back redacted to just
// their own entry. Also scoped to the current panel (panelScope): each
// panel shows its own notifications plus panel-agnostic ones.
export async function listNotifications(): Promise<AppNotification[]> {
  const all = await getAll<AppNotification>("/notifications", panelScope());
  return [...all].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export async function markNotificationRead(id: string, isRead = true): Promise<AppNotification> {
  const res = await request<Envelope<AppNotification>>(`/notifications/${id}`, {
    method: "PATCH",
    body: { isRead },
  });
  return res.data;
}

// The bell's badge, without fetching the inbox. Panel-scoped like the list.
export async function getUnreadNotificationCount(): Promise<number> {
  const res = await request<Envelope<{ count: number }>>("/notifications/unread-count", {
    query: panelScope(),
  });
  return res.data.count;
}

// Every unread notification in this panel's inbox, in one call.
export async function markAllNotificationsRead(): Promise<void> {
  await request<Envelope<{ modified: number }>>("/notifications/read-all", {
    method: "PATCH",
    query: panelScope(),
  });
}

// ---------------------------------------------------------------------------
// Users, suppliers & retailers (admin management)
// ---------------------------------------------------------------------------

async function listUsers(): Promise<AppUser[]> {
  return getAll<AppUser>("/users");
}

export async function getUserById(id: string): Promise<AppUser> {
  const res = await request<{ message: string; data: AppUser }>(`/users/${id}`);
  return res.data;
}

export async function listSuppliers(): Promise<AppUser[]> {
  const users = await listUsers();
  return users
    .filter((u) => u.roles.includes("SUPPLIER"))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function listRetailers(): Promise<AppUser[]> {
  const users = await listUsers();
  return users
    .filter((u) => u.roles.includes("RETAILER"))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export interface CreateSupplierAccountInput {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  companyName: string;
  password: string;
  address: CreateAddressInput;
}

// Admin-created supplier accounts are pre-approved (skip the
// supplier-request review flow) — the backend requires at least one
// address on account creation, so this creates one (unlinked) first.
export async function createSupplierAccount(input: CreateSupplierAccountInput): Promise<AppUser> {
  const address = await createUnlinkedAddress(input.address);
  return create<AppUser>("/users", {
    body: {
      roles: ["SUPPLIER"],
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email,
      phoneNumber: input.phoneNumber,
      companyName: input.companyName,
      password: input.password,
      addresses: [address._id],
    },
  });
}

export async function deleteUser(id: string): Promise<void> {
  await request(`/users/${id}`, { method: "DELETE" });
}

// ---------------------------------------------------------------------------
// Supplier requests (retailer -> supplier promotion)
// ---------------------------------------------------------------------------

export async function listSupplierRequests(): Promise<SupplierRequest[]> {
  const all = await getAll<SupplierRequest>("/supplier-requests");
  return [...all].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export interface CreateSupplierRequestInput {
  description: string;
  commercialRegistration: string;
  /** Optional — VAT registration is only mandatory above a turnover threshold. */
  vatNumber?: string;
}

export async function createSupplierRequest(
  input: CreateSupplierRequestInput,
): Promise<SupplierRequest> {
  const res = await request<{ message: string; data: SupplierRequest }>("/supplier-requests", {
    method: "POST",
    body: input,
  });
  return res.data;
}

export async function decideSupplierRequest(
  id: string,
  patch: { status: "APPROVED" | "REJECTED"; adminComment?: string },
): Promise<SupplierRequest> {
  const res = await request<Envelope<SupplierRequest>>(`/supplier-requests/${id}`, {
    method: "PATCH",
    body: patch,
  });
  return res.data;
}

// ---------------------------------------------------------------------------
// Supplier removal requests (supplier -> account closure, ADMIN review)
// ---------------------------------------------------------------------------

// No create — a request only ever exists as a side effect of DELETE
// /auth/remove for a caller holding SUPPLIER (see AuthController.remove).
export async function listSupplierRemoveRequests(): Promise<SupplierRemoveRequest[]> {
  const all = await getAll<SupplierRemoveRequest>("/supplier-remove-requests");
  return [...all].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

// Approving deletes the requester's User + Auth records outright.
export async function decideSupplierRemoveRequest(
  id: string,
  patch: { status: "APPROVED" | "REJECTED"; adminComment?: string },
): Promise<SupplierRemoveRequest> {
  const res = await request<Envelope<SupplierRemoveRequest>>(`/supplier-remove-requests/${id}`, {
    method: "PATCH",
    body: patch,
  });
  return res.data;
}

// ---------------------------------------------------------------------------
// Supplier payouts
// ---------------------------------------------------------------------------

// Role-scoped server-side: ADMIN sees every payout, SUPPLIER only payouts
// for pools built from their own offers.
export async function listPayouts(): Promise<SupplierPayout[]> {
  const all = await getAll<SupplierPayout>("/payouts");
  return [...all].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

// ADMIN only — records the actual (manual, off-Thawani) transfer.
// paidAt is auto-stamped server-side on a transition into COMPLETED
// unless supplied explicitly.
export async function recordPayout(
  id: string,
  patch: { status?: SupplierPayoutStatus; transactionReference?: string; paidAt?: string },
): Promise<SupplierPayout> {
  const res = await request<Envelope<SupplierPayout>>(`/payouts/${id}`, {
    method: "PATCH",
    body: patch,
  });
  return res.data;
}

// ---------------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------------

/** What an image is for — the backend signs each into its own folder. */
export type ImagePurpose = "offer" | "profile";

const SIGNATURE_PATHS: Record<ImagePurpose, string> = {
  offer: "/uploads/offer-image/signature",
  profile: "/uploads/profile-image/signature",
};

export async function getUploadSignature(purpose: ImagePurpose): Promise<SignedUpload> {
  return request<SignedUpload>(SIGNATURE_PATHS[purpose], { method: "POST" });
}

/**
 * Uploads one image file straight to Cloudinary (signed by the backend
 * for the signed-in user) and returns it ready to attach: pass the result
 * in an offer's `images` or as `profileImage`. Nothing is saved on our
 * side until that offer or profile is.
 */
export async function uploadImage(
  file: File,
  purpose: ImagePurpose,
  options?: UploadOptions,
): Promise<UploadedImage> {
  const signed = await getUploadSignature(purpose);
  return uploadToCloudinary(signed, file, options);
}

