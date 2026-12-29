/**
 * Domain types for Order Pool.
 *
 * These mirror the JSON the backend actually returns (see
 * order-pools-backend `src/services/*`), not its internal Mongoose
 * schemas — field names, id shape (`_id`, Mongo-style), and enum casing
 * (backend enums are UPPER_SNAKE) all match the wire format exactly so
 * there's no silent renaming to keep in sync by hand. Fields the backend
 * never populates (e.g. `*_ref` ids) are kept as bare id strings; entities
 * that need related data fetch it via a separate call.
 */

// Embedded in both JWTs and `User.roles` — an account can hold more than
// one (e.g. an approved supplier request adds SUPPLIER onto an existing
// RETAILER without removing it).
export type UserRole = "RETAILER" | "SUPPLIER" | "ADMIN";

export type UserStatus = "ACTIVE" | "SUSPENDED" | "PENDING";

/**
 * An image hosted on Cloudinary, as the backend stores and returns it
 * (order-pools-backend `src/db/image-ref.schema.ts`). Build a URL for it
 * with `cldUrl()` (`src/lib/cloudinary.ts`) — the stored reference has no
 * URL of its own, so any size can be requested.
 */
export interface ImageRef {
  publicId: string;
  /** Changes when an image is re-uploaded, so the CDN never serves a stale copy. */
  version: number;
  width?: number;
  height?: number;
}

/**
 * A just-finished upload, as Cloudinary returned it. The `signature` is
 * Cloudinary's proof the upload is genuine; the backend checks it once
 * when the image is first saved, then drops it. Send these (not plain
 * `ImageRef`s) wherever a new image is being attached.
 */
export interface UploadedImage extends ImageRef {
  signature: string;
}

/**
 * A single flat shape for every account — the backend's `User` model has
 * no role-specific fields (no separate "business name" vs "company name",
 * no per-role verification flag), so there's nothing to discriminate on.
 */
export interface AppUser {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  companyName: string;
  roles: UserRole[];
  commercialRegistration?: string | null;
  vatNumber?: string | null;
  /** Address ids. `GET /users/:_id` (admin-only) returns these populated as `Address[]` instead. */
  addresses: string[];
  /** Set or removed only by the user themselves (`PATCH /auth/me`). */
  profileImage?: ImageRef | null;
  /** Whether the account's current email address is confirmed. Self-registered
   *  accounts start `false`; joining a pool, requesting supplier access and
   *  creating an offer are refused by the backend until it's `true`. */
  isVerified: boolean;
  status?: UserStatus;
  /** Set once the account was removed: the record stays for its payments and joins. */
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Address {
  _id: string;
  location: string;
  region: string;
  city: string;
  street?: string | null;
}

export type ProductOfferUnit = "PIECE" | "KG" | "BOX" | "CARTON";
export type ProductOfferStatus =
  | "PENDING"
  | "NEGOTIATION"
  | "APPROVED"
  | "REJECTED";

/**
 * A supplier's wholesale listing under admin review. Only visible to its
 * owning SUPPLIER and ADMIN — a RETAILER never sees this directly (see
 * `Pool`'s snapshotted display fields).
 */
export interface ProductOffer {
  _id: string;
  user_ref: string;
  /** The supplier's. Only in lists; null when that account is gone. */
  companyName?: string | null;
  name: string;
  description: string;
  brand?: string | null;
  unit: ProductOfferUnit;
  /** Up to 10, in order — the first is the cover. */
  images: ImageRef[];
  wholeQuantity: number;
  /** OMR for the whole offer (all `wholeQuantity` units): what the supplier is paid. */
  totalWholesalePrice: number;
  status: ProductOfferStatus;
  adminComment?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type PoolStatus =
  | "OPEN"
  | "TARGET_REACHED"
  | "DISTRIBUTING"
  | "COMPLETED"
  | "CANCELLED";

export type SupplierPaymentStatus = "NOT_PAID" | "PAID";

/**
 * A pool is only ever created (by an admin) from an APPROVED
 * `ProductOffer`. Its display fields (`productName`, `productDescription`,
 * `productImages`, `unit`, `supplierName`) are snapshotted from that
 * offer at creation time — a retailer has no read access to `ProductOffer`
 * itself, so this is the only place that data reaches them.
 *
 * `currentQuantity` counts DOWN from `targetQuantity` as participants
 * join (it's the amount still claimable, not the amount collected so
 * far) — render collected progress as `targetQuantity - currentQuantity`.
 */
export interface Pool {
  _id: string;
  productoffer_ref: string;
  productName: string;
  productDescription: string;
  /** Copied from the offer on approval, in order — the first is the cover. */
  productImages: ImageRef[];
  unit: ProductOfferUnit;
  supplierName?: string | null;
  targetQuantity: number;
  /** Quantity still open to join — reserved (not necessarily paid) quantity is already taken out. */
  currentQuantity: number;
  /** Quantity actually paid for. The pool only reaches TARGET_REACHED once this covers targetQuantity. */
  paidQuantity: number;
  /** Joins come in lots of this many units (the last joiner also takes any leftover). */
  minimumContribution: number;
  /** OMR per lot of `minimumContribution` units. Locked once the pool exists. */
  minimumContributionPrice: number;
  startDate: string;
  endDate: string;
  status: PoolStatus;
  supplierPaymentStatus: SupplierPaymentStatus;
  /** Count of participants who have paid (excludes unfinished checkouts and failed/refunded joins). */
  participantCount: number;
  createdAt: string;
  updatedAt: string;
}

export type PoolParticipantStatus =
  | "PENDING_PAYMENT"
  | "WAITING"
  | "PAYMENT_FAILED"
  | "WITHDRAWN"
  | "REFUNDED"
  | "DELIVERED";

/** A retailer's claim on a pool's quantity — created by `POST /participants` (the "join a pool" action). */
export interface PoolParticipant {
  _id: string;
  user_ref: string;
  /** The retailer's. Only in lists; null when that account is gone. */
  companyName?: string | null;
  pool_ref: string;
  payment_ref: string;
  address_ref: string;
  quantity: number;
  status: PoolParticipantStatus;
  createdAt: string;
  updatedAt: string;
}

export type PaymentStatus =
  | "PENDING"
  | "COMPLETED"
  | "FAILED"
  | "REFUND_PENDING"
  | "REFUNDED"
  | "REFUND_FAILED";

/** A Thawani-backed checkout for one participant's contribution. */
export interface Payment {
  _id: string;
  pool_ref: string;
  poolParticipant_ref: string;
  user_ref: string;
  /** The retailer's. Only in lists; null when that account is gone. */
  companyName?: string | null;
  /** Only in lists; null when that pool is gone. */
  productName?: string | null;
  amount: number;
  currency: "OMR";
  /** Null until Thawani has issued the checkout. */
  thawaniSessionId: string | null;
  thawaniPaymentId?: string | null;
  thawaniRefundId?: string | null;
  status: PaymentStatus;
  /** Why it is (being) refunded. */
  refundReason?: "WITHDRAWN" | "POOL_EXPIRED" | "POOL_CANCELLED" | "PAID_LATE" | null;
  /** Set while it has waited too long for the payment provider. */
  attentionAt?: string | null;
  /** Since when it is in this status (or its refund is with the provider). */
  waitingSince: string;
  /**
   * Only present while `status` is `PENDING` — a checkout link re-derived
   * from the already-issued Thawani session (see PaymentController.getById/
   * transformListDoc), for resuming a checkout that was abandoned without
   * hitting success_url/cancel_url.
   */
  checkoutUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export type SupplierPayoutStatus =
  | "PENDING"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED";

/** A manual bank transfer to a supplier for a completed pool's delivery — auto-created once delivery completes. */
export interface SupplierPayout {
  _id: string;
  pool_ref: string;
  /** Only in lists; null when that pool is gone. */
  productName?: string | null;
  amount: number;
  status: SupplierPayoutStatus;
  transactionReference?: string | null;
  paidAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ReviewRequestStatus = "PENDING" | "APPROVED" | "REJECTED";

/** A retailer's request to also become a supplier. Approval `$addToSet`s SUPPLIER onto the user's roles. */
export interface SupplierRequest {
  _id: string;
  user_ref: string;
  /** The requester's. Only in lists; null when that account is gone. */
  companyName?: string | null;
  description: string;
  /** Both are copied onto the user's profile on approval. */
  commercialRegistration: string;
  vatNumber: string | null;
  status: ReviewRequestStatus;
  adminComment?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** A supplier's request to close their account — created as a side effect of `DELETE /auth/remove`, never posted directly. */
export interface SupplierRemoveRequest {
  _id: string;
  user_ref: string;
  /** The requester's. Only in lists; null when that account is gone. */
  companyName?: string | null;
  reason: string;
  status: ReviewRequestStatus;
  adminComment?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type DeliveryStatus = "PENDING" | "DELIVERING" | "DELIVERED";

export interface Delivery {
  _id: string;
  pool_ref: string;
  deliveryStatus: DeliveryStatus;
  /** null until delivered. */
  deliveredAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ComplaintPriority = "LOW" | "MEDIUM" | "HIGH";
export type ComplaintStatus = "OPEN" | "UNDER REVIEW" | "RESOLVED";

/** The backend keeps no timestamps for these. */
export interface Complaint {
  _id: string;
  creator_ref: string;
  /** Of whoever filed it. Only in lists; null when that account is gone. */
  companyName?: string | null;
  pool_ref: string;
  title: string;
  description: string;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  resolution?: string;
}

export type NotificationType =
  | "DELIVERY_ASSIGNED"
  | "PAYMENT_COMPLETED"
  | "PAYMENT_FAILED"
  | "PAYMENT_REFUND_REQUESTED"
  | "PAYMENT_REFUNDED"
  | "SUPPLIER_REQUEST_CREATED"
  | "SUPPLIER_REQUEST_APPROVED"
  | "SUPPLIER_REQUEST_REJECTED"
  | "PRODUCT_OFFER_SUBMITTED"
  | "PRODUCT_OFFER_REVISED"
  | "PRODUCT_OFFER_APPROVED"
  | "PRODUCT_OFFER_CHANGES_REQUESTED"
  | "PRODUCT_OFFER_REJECTED"
  | "POOL_TARGET_REACHED"
  | "POOL_EXPIRED"
  | "POOL_CANCELLED"
  | "PAYMENT_REFUND_FAILED"
  | "PAYMENTS_STUCK"
  | "PAYMENT_REFUND_DELAYED"
  | "PAYOUT_CREATED"
  | "PAYOUT_PAID";

export type NotificationPriority = "LOW" | "NORMAL" | "HIGH";

export interface NotificationRecipient {
  user_ref: string;
  isRead: boolean;
  readAt?: string | null;
}

export type NotificationResourceType = "POOL" | "SUPPLIER_REQUEST" | "PRODUCT_OFFER" | "PAYMENT";

/** What a notification is about. The backend never sends a URL — the
 *  frontend picks the page from the notification's type, this resource and
 *  the active panel, so stored notifications survive a route rename. */
export interface NotificationResource {
  type: NotificationResourceType;
  id: string;
}

/**
 * Mostly system-generated (delivery/payment events), not posted by users.
 * A non-admin caller only ever sees `recipients` redacted down to their
 * own entry — the backend never exposes other recipients or their read
 * state to them.
 */
export interface AppNotification {
  _id: string;
  sender_ref?: string | null;
  recipients: NotificationRecipient[];
  type: NotificationType;
  title: string;
  message: string;
  /** null when there's nothing to open. */
  resource: NotificationResource | null;
  priority: NotificationPriority;
  createdAt: string;
  updatedAt: string;
}
