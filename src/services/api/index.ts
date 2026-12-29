/**
 * API layer: thin, typed wrappers around the real backend
 * (order-pools-backend `/api/v1/*`), one file per domain. Pages and
 * components import from here ("@/services/api") and never call `lib/http`
 * themselves, so this is the one place that knows each endpoint's shape.
 *
 * A success answers `{ message, data }`, a list adds `total`, `page` and
 * `limit`, a delete answers 204 with nothing. The exceptions are the
 * backend's older ones: `/auth/me` (`{ user }`) and the upload signatures.
 */
export * from "./auth";
export * from "./addresses";
export * from "./pools";
export * from "./participants";
export * from "./payments";
export * from "./deliveries";
export * from "./offers";
export * from "./complaints";
export * from "./notifications";
export * from "./users";
export * from "./supplier-requests";
export * from "./payouts";
export * from "./images";
export type { Paged } from "./shared";
