import { useCallback, useSyncExternalStore } from "react";
import { useQueryClient, type Query } from "@tanstack/react-query";

// On screen from an earlier answer, while the latest try to read it failed.
const isOutdated = (query: Query) => query.state.status === "error" && query.state.data !== undefined;

/**
 * Says so when something on the page couldn't be read again: after an
 * action that worked, the page would otherwise quietly show how things were
 * before it. For every page at once, so none has to remember.
 */
export function StaleNotice() {
  const client = useQueryClient();
  const subscribe = useCallback((onChange: () => void) => client.getQueryCache().subscribe(onChange), [client]);
  const outdated = useSyncExternalStore(
    subscribe,
    () => client.getQueryCache().findAll({ type: "active", predicate: isOutdated }).length > 0,
  );
  if (!outdated) return null;

  return (
    <div
      role="status"
      className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
    >
      <span>This page couldn't be refreshed, so it may be out of date.</span>
      <button
        type="button"
        className="font-medium underline"
        onClick={() => void client.refetchQueries({ type: "active", predicate: isOutdated })}
      >
        Refresh
      </button>
    </div>
  );
}
