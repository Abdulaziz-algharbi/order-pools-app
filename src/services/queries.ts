/**
 * Everything the app reads, as React Query options: the cache key next to
 * the call it stands for. `useQuery(queries.pool(id))` in two places is one
 * request and one copy of the answer.
 *
 * A key holds everything the answer depends on, the panel included where
 * the API narrows to it (panelScope() in services/api/shared.ts).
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

export const queries = {
  pools: (filter?: PoolFilter) =>
    queryOptions({ queryKey: ["pools", "all", activePanel(), filter], queryFn: () => listPools(filter) }),
  poolsPage: (filter: PoolPageFilter, page: number, limit: number) =>
    queryOptions({
      queryKey: ["pools", "page", activePanel(), filter, page, limit],
      queryFn: () => listPoolsPage(filter, page, limit),
    }),
  pool: (id: string) => queryOptions({ queryKey: ["pools", "one", activePanel(), id], queryFn: () => getPool(id) }),
  poolParticipants: (poolId: string) =>
    queryOptions({ queryKey: ["participants", "pool", poolId], queryFn: () => listPoolParticipants(poolId) }),
  myParticipants: () => queryOptions({ queryKey: ["participants", "mine"], queryFn: () => listMyParticipants() }),
  paymentsPage: (page: number, limit: number) =>
    queryOptions({ queryKey: ["payments", "page", page, limit], queryFn: () => listPaymentsPage(page, limit) }),
  paymentsNeedingAttention: () =>
    queryOptions({ queryKey: ["payments", "attention"], queryFn: () => listPaymentsNeedingAttention() }),
  myPayments: () => queryOptions({ queryKey: ["payments", "mine"], queryFn: () => listMyPayments() }),
  payouts: (filter?: PayoutFilter) =>
    queryOptions({ queryKey: ["payouts", "all", filter], queryFn: () => listPayouts(filter) }),
  payoutsPage: (filter: PayoutFilter, page: number, limit: number) =>
    queryOptions({
      queryKey: ["payouts", "page", filter, page, limit],
      queryFn: () => listPayoutsPage(filter, page, limit),
    }),
  deliveries: (filter?: DeliveryFilter) =>
    queryOptions({ queryKey: ["deliveries", activePanel(), filter], queryFn: () => listDeliveries(filter) }),
  offers: (filter?: OfferFilter) =>
    queryOptions({ queryKey: ["offers", "all", filter], queryFn: () => listOffers(filter) }),
  offersPage: (filter: OfferFilter, page: number, limit: number) =>
    queryOptions({
      queryKey: ["offers", "page", filter, page, limit],
      queryFn: () => listOffersPage(filter, page, limit),
    }),
  offer: (id: string) => queryOptions({ queryKey: ["offers", "one", id], queryFn: () => getOffer(id) }),
  complaints: (filter?: ComplaintFilter) =>
    queryOptions({ queryKey: ["complaints", "all", filter], queryFn: () => listComplaints(filter) }),
  complaintsPage: (filter: ComplaintFilter, page: number, limit: number) =>
    queryOptions({
      queryKey: ["complaints", "page", filter, page, limit],
      queryFn: () => listComplaintsPage(filter, page, limit),
    }),
  addresses: () => queryOptions({ queryKey: ["addresses"], queryFn: () => listMyAddresses() }),
  usersPage: (role: UserRole, page: number, limit: number) =>
    queryOptions({ queryKey: ["users", role, page, limit], queryFn: () => listUsersPage(role, page, limit) }),
  supplierRequests: (filter?: ReviewFilter) =>
    queryOptions({ queryKey: ["supplier-requests", "all", filter], queryFn: () => listSupplierRequests(filter) }),
  supplierRequestsPage: (filter: ReviewFilter, page: number, limit: number) =>
    queryOptions({
      queryKey: ["supplier-requests", "page", filter, page, limit],
      queryFn: () => listSupplierRequestsPage(filter, page, limit),
    }),
  supplierRemoveRequests: (filter?: ReviewFilter) =>
    queryOptions({
      queryKey: ["supplier-remove-requests", filter],
      queryFn: () => listSupplierRemoveRequests(filter),
    }),
};
