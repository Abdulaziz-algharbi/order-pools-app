import { useMemo, type ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { createQueryClient } from "@/lib/query-client";

/** A new, empty cache for every signed-in user: nobody sees the last one's data. */
export function QueryProvider({ children }: { children: ReactNode }) {
  const userId = useAuth().user?._id;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a new client per user is the point
  const client = useMemo(() => createQueryClient(), [userId]);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
