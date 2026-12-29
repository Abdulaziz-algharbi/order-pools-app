import { request } from "@/lib/http";
import { panelScope, type Envelope, getAll } from "./shared";
import type { AppNotification } from "@/types/domain";

// Always scoped to the caller by the backend — there's no userId param to
// pass; a non-admin's `recipients[]` also comes back redacted to just
// their own entry. Also scoped to the current panel (panelScope): each
// panel shows its own notifications plus panel-agnostic ones.
export async function listNotifications(): Promise<AppNotification[]> {
  return getAll<AppNotification>("/notifications", panelScope());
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
