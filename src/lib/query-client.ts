import { MutationCache, QueryClient } from "@tanstack/react-query";
import { ApiError } from "@/lib/http";

/** Worth asking again by itself: no answer, or a server failure. A 4xx is an answer. */
export function isTemporary(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 0 || error.status >= 500);
}

/**
 * The cache of what the server answered, shared by every page. Data counts
 * as old at once (React Query's default): a page shows what's cached and
 * asks again when it opens or its tab regains focus.
 *
 * After an action everything on screen is read again, so no page has to
 * know what else it changed. A success waits for that (the button stays
 * busy until the page is right); a failure shows its reason at once.
 */
export function createQueryClient(): QueryClient {
  const client: QueryClient = new QueryClient({
    mutationCache: new MutationCache({
      onSuccess: () => client.invalidateQueries(),
      onError: () => void client.invalidateQueries(),
    }),
    defaultOptions: {
      queries: {
        retry: (failures, error) => failures < 1 && isTemporary(error),
        // By default a request made offline waits, silently, for the
        // connection. Fail and say so instead.
        networkMode: "always",
        refetchOnReconnect: true,
      },
      // The same, and more important: an action (joining a pool, a refund)
      // must never be sent later, by itself, when the connection returns.
      mutations: { networkMode: "always", retry: false },
    },
  });
  return client;
}
