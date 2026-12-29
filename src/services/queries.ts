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
  type OfferFilter,
  type PoolFilter,
  type PoolPageFilter,
  getOffer,
  getPool,
  listComplaints,
  listDeliveries,
  listMyAddresses,
  listMyParticipants,
  listMyPayments,
  listOffers,
  listOffersPage,
  listPayments,
  listPayouts,
  listPoolParticipants,
  listPools,
  listPoolsPage,
  listRetailers,
  listSupplierRemoveRequests,
  listSupplierRequests,
  listSuppliers,
} from "@/services/api";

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
  payments: () => queryOptions({ queryKey: ["payments", "all"], queryFn: () => listPayments() }),
  myPayments: () => queryOptions({ queryKey: ["payments", "mine"], queryFn: () => listMyPayments() }),
  payouts: () => queryOptions({ queryKey: ["payouts"], queryFn: () => listPayouts() }),
  deliveries: () => queryOptions({ queryKey: ["deliveries", activePanel()], queryFn: () => listDeliveries() }),
  offers: (filter?: OfferFilter) =>
    queryOptions({ queryKey: ["offers", "all", filter], queryFn: () => listOffers(filter) }),
  offersPage: (filter: OfferFilter, page: number, limit: number) =>
    queryOptions({
      queryKey: ["offers", "page", filter, page, limit],
      queryFn: () => listOffersPage(filter, page, limit),
    }),
  offer: (id: string) => queryOptions({ queryKey: ["offers", "one", id], queryFn: () => getOffer(id) }),
  complaints: (filter?: ComplaintFilter) =>
    queryOptions({ queryKey: ["complaints", filter], queryFn: () => listComplaints(filter) }),
  addresses: () => queryOptions({ queryKey: ["addresses"], queryFn: () => listMyAddresses() }),
  suppliers: () => queryOptions({ queryKey: ["users", "suppliers"], queryFn: () => listSuppliers() }),
  retailers: () => queryOptions({ queryKey: ["users", "retailers"], queryFn: () => listRetailers() }),
  supplierRequests: () =>
    queryOptions({ queryKey: ["supplier-requests"], queryFn: () => listSupplierRequests() }),
  supplierRemoveRequests: () =>
    queryOptions({ queryKey: ["supplier-remove-requests"], queryFn: () => listSupplierRemoveRequests() }),
};
