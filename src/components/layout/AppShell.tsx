import { Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Outlet, useLocation, useMatches } from "react-router-dom";
import { Sidebar } from "@/components/layout/Sidebar";
import { StaleNotice } from "@/components/layout/StaleNotice";
import { Topbar } from "@/components/layout/Topbar";
import { EmailVerificationBanner } from "@/components/domain/EmailVerification";
import { NotificationsProvider } from "@/context/NotificationsContext";
import { PageSpinner } from "@/components/ui/Spinner";
import { CloseIcon } from "@/components/ui/icons";
import { useDialogFocus } from "@/hooks/useDialogFocus";
import type { Panel } from "@/lib/panel";

interface RouteHandle {
  title?: string;
}

export function AppShell({ role }: { role: Panel }) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { pathname } = useLocation();
  const matches = useMatches();
  const title =
    matches.map((m) => (m.handle as RouteHandle | undefined)?.title).filter(Boolean).at(-1) ?? "Order Pool";
  const menu = useDialogFocus<HTMLDivElement>(mobileNavOpen, () => setMobileNavOpen(false));
  const main = useRef<HTMLElement>(null);
  const openedPath = useRef(pathname);

  // The browser tab's name.
  useEffect(() => {
    document.title = title === "Order Pool" ? title : `${title} · Order Pool`;
    return () => {
      document.title = "Order Pool";
    };
  }, [title]);

  // A new page starts at its top. What was clicked may be gone with the old
  // page: the keyboard then goes on from the new one, not from the menu.
  useEffect(() => {
    if (openedPath.current === pathname) return;
    openedPath.current = pathname;
    main.current?.scrollTo?.({ top: 0 });
    if (document.activeElement === document.body) main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <NotificationsProvider panel={role}>
      <button
        type="button"
        onClick={() => main.current?.focus()}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary focus:shadow-lg"
      >
        Skip to content
      </button>
      <div className="flex h-dvh bg-neutral">
        {/* Desktop sidebar */}
        <aside className="hidden w-64 shrink-0 lg:block">
          <Sidebar role={role} />
        </aside>

        {/* Mobile drawer */}
        {mobileNavOpen && createPortal(
          <div className="fixed inset-0 z-40">
            <div
              className="absolute inset-0 bg-slate-900/50"
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />
            <div
              ref={menu}
              role="dialog"
              aria-modal="true"
              aria-label="Navigation menu"
              tabIndex={-1}
              className="relative z-10 h-full w-72 max-w-[80vw] outline-none"
            >
              <Sidebar role={role} onNavigate={() => setMobileNavOpen(false)} />
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
                aria-label="Close navigation menu"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>
          </div>,
          document.body,
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar
            role={role}
            onMenuClick={() => setMobileNavOpen(true)}
            title={title}
          />
          {/* relative: what's absolute in it (sr-only text) scrolls with it, instead of stretching the page. */}
          <main ref={main} tabIndex={-1} className="relative flex-1 outline-none overflow-y-auto p-4 sm:p-6 lg:p-8">
            <EmailVerificationBanner />
            <StaleNotice />
            {/* From one pool (or offer) to another the router keeps the page's
                component: without the key an open form or an error of the
                first would show on the second. */}
            <Suspense fallback={<PageSpinner />}>
              <Outlet key={pathname} />
            </Suspense>
          </main>
        </div>
      </div>
    </NotificationsProvider>
  );
}
