/**
 * Everything the app reads, as React Query options: the cache key next to
 * the call it stands for. `useQuery(queries.pool(id))` in two places is one
 * request and one copy of the answer.
 *
 * A key holds everything the answer depends on, the panel included: every
 * list is narrowed to it (panelScope() in services/api/shared.ts).
 */
import { queryOptions } from "@tanstack/react-query";
import { activePanel } from "@/lib/panel";
import {
  type ComplaintFilter,
  type DeliveryFilter,
  type OfferFilter,
  type PayoutFilter,
  type PoolFilter,
  type PoolPageFilter,
  type ReviewFilter,
  getOffer,
  getPool,
  listComplaints,
  listComplaintsPage,
  listDeliveries,
  listMyAddresses,
  listMyParticipants,
  listMyPayments,
  listOffers,
  listOffersPage,
  listPaymentsNeedingAttention,
  listPaymentsPage,
  listPayouts,
  listPayoutsPage,
  listPoolParticipants,
  listPools,
  listPoolsPage,
  listSupplierRemoveRequests,
  listSupplierRequests,
  listSupplierRequestsPage,
  listUsersPage,
} from "@/services/api";
import type { UserRole } from "@/types/domain";

/**
 * Reads only while the panel it was made in is open. A retry after the user
 * went to another one would be answered for that panel, and kept as this one's.
 */
function inThisPanel<T>(read: () => Promise<T>) {
  const panel = activePanel();
  return async () => {
    if (activePanel() !== panel) throw new Error("Left the panel before this was loaded.");
    return read();
  };
}

export const queries = {
  pools: (filter?: PoolFilter) =>
    queryOptions({ queryKey: ["pools", "all", activePanel(), filter], queryFn: inThisPanel(() => listPools(filter)) }),
  poolsPage: (filter: PoolPageFilter, page: number, limit: number) =>
    queryOptions({
      queryKey: ["pools", "page", activePanel(), filter, page, limit],
      queryFn: inThisPanel(() => listPoolsPage(filter, page, limit)),
    }),
  pool: (id: string) => queryOptions({ queryKey: ["pools", "one", activePanel(), id], queryFn: inThisPanel(() => getPool(id)) }),
  poolParticipants: (poolId: string) =>
    queryOptions({
      queryKey: ["participants", "pool", activePanel(), poolId],
      queryFn: inThisPanel(() => listPoolParticipants(poolId)),
    }),
  myParticipants: () => queryOptions({
    queryKey: ["participants", "mine", activePanel()],
    queryFn: inThisPanel(() => listMyParticipants()),
  }),
  paymentsPage: (page: number, limit: number) =>
    queryOptions({
      queryKey: ["payments", "page", activePanel(), page, limit],
      queryFn: inThisPanel(() => listPaymentsPage(page, limit)),
    }),
  paymentsNeedingAttention: () =>
    queryOptions({ queryKey: ["payments", "attention", activePanel()], queryFn: inThisPanel(() => listPaymentsNeedingAttention()) }),
  myPayments: () => queryOptions({ queryKey: ["payments", "mine", activePanel()], queryFn: inThisPanel(() => listMyPayments()) }),
  payouts: (filter?: PayoutFilter) =>
    queryOptions({ queryKey: ["payouts", "all", activePanel(), filter], queryFn: inThisPanel(() => listPayouts(filter)) }),
  payoutsPage: (filter: PayoutFilter, page: number, limit: number) =>
    queryOptions({
      queryKey: ["payouts", "page", activePanel(), filter, page, limit],
      queryFn: inThisPanel(() => listPayoutsPage(filter, page, limit)),
    }),
  deliveries: (filter?: DeliveryFilter) =>
    queryOptions({ queryKey: ["deliveries", activePanel(), filter], queryFn: inThisPanel(() => listDeliveries(filter)) }),
  offers: (filter?: OfferFilter) =>
    queryOptions({ queryKey: ["offers", "all", activePanel(), filter], queryFn: inThisPanel(() => listOffers(filter)) }),
  offersPage: (filter: OfferFilter, page: number, limit: number) =>
    queryOptions({
      queryKey: ["offers", "page", activePanel(), filter, page, limit],
      queryFn: inThisPanel(() => listOffersPage(filter, page, limit)),
    }),
  offer: (id: string) => queryOptions({ queryKey: ["offers", "one", activePanel(), id], queryFn: inThisPanel(() => getOffer(id)) }),
  complaints: (filter?: ComplaintFilter) =>
    queryOptions({ queryKey: ["complaints", "all", activePanel(), filter], queryFn: inThisPanel(() => listComplaints(filter)) }),
  complaintsPage: (filter: ComplaintFilter, page: number, limit: number) =>
    queryOptions({
      queryKey: ["complaints", "page", activePanel(), filter, page, limit],
      queryFn: inThisPanel(() => listComplaintsPage(filter, page, limit)),
    }),
  addresses: () => queryOptions({ queryKey: ["addresses", activePanel()], queryFn: inThisPanel(() => listMyAddresses()) }),
  usersPage: (role: UserRole, page: number, limit: number) =>
    queryOptions({
      queryKey: ["users", activePanel(), role, page, limit],
      queryFn: inThisPanel(() => listUsersPage(role, page, limit)),
    }),
  supplierRequests: (filter?: ReviewFilter) =>
    queryOptions({
      queryKey: ["supplier-requests", "all", activePanel(), filter],
      queryFn: inThisPanel(() => listSupplierRequests(filter)),
    }),
  supplierRequestsPage: (filter: ReviewFilter, page: number, limit: number) =>
    queryOptions({
      queryKey: ["supplier-requests", "page", activePanel(), filter, page, limit],
      queryFn: inThisPanel(() => listSupplierRequestsPage(filter, page, limit)),
    }),
  supplierRemoveRequests: (filter?: ReviewFilter) =>
    queryOptions({
      queryKey: ["supplier-remove-requests", activePanel(), filter],
      queryFn: inThisPanel(() => listSupplierRemoveRequests(filter)),
    }),
};
