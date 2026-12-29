import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ErrorText } from "@/components/ui/ErrorText";
import { PageSpinner } from "@/components/ui/Spinner";
import { apiErrorMessage } from "@/lib/http";
import { useAuth } from "@/context/AuthContext";
import { Avatar } from "@/components/domain/Avatar";
import { useNotifications } from "@/context/NotificationsContext";
import { NotificationItem } from "@/components/domain/NotificationItem";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  BellIcon,
  ChevronDownIcon,
  LayersIcon,
  LogOutIcon,
  MenuIcon,
  UserIcon,
} from "@/components/ui/icons";
import type { AppNotification } from "@/types/domain";
import type { Panel } from "@/lib/panel";
import { PANEL_LABEL, panelsFor } from "@/lib/panel";

// Closes an open menu on a click anywhere else, or Escape (which gives the
// focus back to its button, the first one inside).
function useMenuClose(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      ref.current?.querySelector("button")?.focus();
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, close]);
  return ref;
}

export function Topbar({
  role,
  onMenuClick,
  title,
}: {
  role: Panel;
  onMenuClick: () => void;
  title: string;
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useMenuClose(notifOpen, () => setNotifOpen(false));
  const profileRef = useMenuClose(profileOpen, () => setProfileOpen(false));

  const { notifications, isLoading: notificationsLoading, error: notificationsError, unreadCount, markAllRead, isRead, openNotification } = useNotifications();

  const otherPanels = user ? panelsFor(user).filter((p) => p !== role) : [];

  const displayName = user
    ? user.companyName || `${user.firstName} ${user.lastName}`
    : "";

  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const handleLogout = async () => {
    setSigningOut(true);
    setLogoutError(null);
    try {
      await logout();
    } catch (e) {
      setLogoutError(apiErrorMessage(e, "Please try again."));
    } finally {
      setSigningOut(false);
    }
  };

  const handleNotificationClick = (n: AppNotification) => {
    setNotifOpen(false);
    openNotification(n);
  };

  return (
    <header className="flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
          aria-label="Open navigation menu"
        >
          <MenuIcon className="h-5 w-5" />
        </button>
        <h1 className="font-heading text-lg font-semibold text-primary">{title}</h1>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((o) => !o)}
            className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100"
            aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
            aria-expanded={notifOpen}
          >
            <BellIcon className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-secondary text-[10px] font-semibold text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 z-20 mt-2 max-h-[28rem] w-80 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <p className="font-heading text-sm font-semibold text-primary">Notifications</p>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => markAllRead()}
                    className="text-xs font-medium text-tertiary hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              {notificationsError ? (
                <ErrorText className="px-4 py-6 text-center">
                  {apiErrorMessage(notificationsError, "Couldn't load your notifications.")}
                </ErrorText>
              ) : notificationsLoading ? (
                <PageSpinner />
              ) : notifications.length === 0 ? (
                <EmptyState title="No notifications" description="You're all caught up." className="border-0 py-10" />
              ) : (
                <div className="divide-y divide-slate-100">
                  {notifications.slice(0, 8).map((n) => (
                    <NotificationItem
                      key={n._id}
                      notification={n}
                      isRead={isRead(n)}
                      onClick={handleNotificationClick}
                    />
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  navigate(`/${role}/notifications`);
                  setNotifOpen(false);
                }}
                className="block w-full border-t border-slate-100 py-2.5 text-center text-sm font-medium text-tertiary hover:bg-slate-50"
              >
                View all
              </button>
            </div>
          )}
        </div>

        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setProfileOpen((o) => !o)}
            aria-label={`Account: ${displayName}`}
            aria-expanded={profileOpen}
            className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-100"
          >
            {user ? (
              <Avatar user={user} size="sm" decorative />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-tertiary/10 text-tertiary">
                <UserIcon className="h-4.5 w-4.5" />
              </div>
            )}
            <span className="hidden max-w-[10rem] truncate text-sm font-medium text-primary sm:block">
              {displayName}
            </span>
            <ChevronDownIcon className="hidden h-4 w-4 text-slate-400 sm:block" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 z-20 mt-2 w-52 rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
              <button
                type="button"
                onClick={() => {
                  navigate(`/${role}/profile`);
                  setProfileOpen(false);
                }}
                className="flex w-full items-center gap-2 px-4 py-2 text-sm text-primary hover:bg-slate-50"
              >
                <UserIcon className="h-4 w-4" /> Profile
              </button>
              {otherPanels.map((panel) => (
                <button
                  key={panel}
                  type="button"
                  onClick={() => {
                    navigate(`/${panel}`);
                    setProfileOpen(false);
                  }}
                  className="flex w-full items-center gap-2 px-4 py-2 text-sm text-primary hover:bg-slate-50"
                >
                  <LayersIcon className="h-4 w-4" /> Switch to {PANEL_LABEL[panel]}
                </button>
              ))}
              <button
                type="button"
                onClick={handleLogout}
                disabled={signingOut}
                className="flex w-full items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
              >
                <LogOutIcon className="h-4 w-4" /> {signingOut ? "Signing out…" : "Sign out"}
              </button>
              {logoutError && <ErrorText className="px-4 py-2">{`You're still signed in. ${logoutError}`}</ErrorText>}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
