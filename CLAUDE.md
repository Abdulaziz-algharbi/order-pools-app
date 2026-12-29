# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Order Pool is the frontend for a wholesale group-buying platform. Multiple **retailers** jointly fund a **supplier**'s wholesale quantity by joining a **Pool**; once a pool's target quantity is reached, an **administrator** assigns and progresses its delivery through to completion, at which point the supplier is owed a payout. See `docs/design/` for the visual reference (colors, typography) this UI follows.

For more detail than fits here: `docs/project-scope.md` (product spec and terminology), `docs/tech-stack.md` (architecture rationale and conventions), `docs/implementation-plan.md` (phase-by-phase status).

**This is a real client against a real backend** — `order-pools-backend` (a sibling repo; see its own `CLAUDE.md`/`docs/` for the API side). `src/lib/http.ts` is a thin axios wrapper that sends the backend's httpOnly auth cookies (`withCredentials`), echoes the `XSRF-TOKEN` cookie back as the `X-XSRF-TOKEN` CSRF header (`withXSRFToken`), and silently retries once on a 401 after refreshing the session; `src/services/api/`, one file per backend domain behind one `index.ts`, is the *only* place that calls `request()` from `lib/http.ts` and knows a URL or an answer's shape. Pages and components import from `@/services/api`. The backend answers `{ message, data }` (a list adds `total`, `page`, `limit`; `/auth/me` is `{ user }`), and each function returns just what's inside.

## Commands

```bash
npm run dev       # start Vite dev server
npm run build     # tsc -b type-check, then vite build
npm run lint      # eslint .
npm run preview   # preview a production build
npm test          # vitest run (tests/, mirroring src/)
npm run test:watch
```

Tests use Vitest + React Testing Library (jsdom), living in `tests/` mirroring `src/` like the backend's Jest suite. Import `render`/`renderHook` from `tests/render.tsx` for anything that loads data (a fresh React Query cache, no retries). `tests/routes/every-page.test.tsx` opens every page through the real routes, with an empty server and with one that refuses: a new page is covered by adding its route. `tests/pages/failures.test.tsx` (what a page shows when the server refuses or can't be reached) and `refreshing.test.tsx` (what a refresh may change) cover the pages together. HTTP-level tests (`tests/lib/http.test.ts`) use MSW so requests go through axios's real XHR adapter — that's where cookie credentials and the XSRF header are actually applied, so a mocked adapter would bypass what's being tested. The pricing rules are tested with the same table as the backend's (`tests/fixtures/pool-pricing.cases.ts`, an exact copy of the file there: change both). A change to a flow is also tried in a browser against a running backend.

## Architecture

**Stack**: Vite + React 19 + TypeScript + React Router 7 (data router via `createBrowserRouter`) + Tailwind v4. Path alias `@/*` maps to `src/*`.

### Domain model (`src/types/domain.ts`)

Types mirror the backend's actual wire format exactly — field names, Mongo-style `_id` strings, and enum casing (backend enums are `UPPER_SNAKE`, e.g. `Pool.status: "OPEN" | "TARGET_REACHED" | "DISTRIBUTING" | "COMPLETED" | "CANCELLED"`) all match on purpose, so there is no silent renaming layer to keep in sync by hand. **Before inventing a new field or status, check whether `order-pools-backend`'s own model files already define one** — this frontend does not get to decide business rules or shapes; the backend does. `AppUser.roles: UserRole[]` is a real array — a single account can hold more than one role at once (e.g. `RETAILER` + `SUPPLIER`), so don't assume `roles.length === 1` anywhere.

### Auth & routing

`src/context/AuthContext.tsx` holds the signed-in `AppUser`, fetched from a real `GET /auth/me`. Auth is entirely httpOnly-cookie based (set/cleared by the backend) — no token is ever visible to or stored by JS, so on load the app just calls `/auth/me` and treats a 401 as signed out. `login`/`signup` call the real `POST /auth/login` / `POST /auth/register`; `updateProfile`/`removeAccount` call `PATCH` / `DELETE /auth/me` and `/auth/remove` respectively. There is no demo-account shortcut — every session is a real authenticated one.

**Email verification:** `AppUser.isVerified` is `false` for self-registered accounts until they redeem the emailed link at the public `/verify-email` page (`pages/auth/VerifyEmailPage.tsx`, which POSTs the token once and strips it from the URL). While unverified, `EmailVerificationBanner` (in `AppShell`, with a resend button via `useResendVerification`) is shown on every panel, and actions the backend refuses (joining a pool, requesting supplier access, creating an offer) are disabled with an inline `EmailVerificationRequired` note. Any new action the backend gates with `requireVerifiedEmail` should get the same treatment.

`src/routes/router.tsx` defines three parallel route trees under `/retailer`, `/supplier`, `/admin`, each wrapped by `ProtectedRoute` (`src/routes/ProtectedRoute.tsx`), which redirects to `/login` if signed out (keeping the page asked for: `landingPath()` returns there after signing in) or to the user's own role root if the role doesn't match the route (a dual-role user's "own root" is resolved by `src/lib/panel.ts`'s priority order: admin > supplier > retailer). Each leaf route sets `handle: { title }`; `AppShell` reads the deepest match's handle via `useMatches()` to drive the Topbar heading and the browser tab's title — add `handle: { title: "..." }` on any new route rather than hardcoding a page title elsewhere.

Each panel's pages are one file, fetched when the panel is first opened (`lazyPages`, `src/routes/lazy-pages.ts`): export a new page from its folder's `index.ts` and add it to `router.tsx`. After a deploy an open tab may ask for a file that's gone; it then reloads once by itself, and otherwise `CrashPage` says the page couldn't be loaded.

### Layout & navigation

`AppShell` (`src/components/layout/`) renders `Sidebar` + `Topbar` + `<Outlet />`, with a desktop-fixed sidebar and a slide-in drawer on mobile. Sidebar nav items per role live in `src/config/nav.ts` (`NAV_ITEMS`) — add a new nav entry there when adding a page that belongs in the sidebar (a few pages, like the address book, are deliberately reached only via a link on the Profile page instead of cluttering the sidebar — that's fine too), using an icon from `src/components/ui/icons.tsx` (hand-rolled inline SVGs, no icon package dependency).

### Components

- `components/ui/` — generic, role-agnostic primitives (Button, LinkButton, Card, Modal, DataTable, StatusBadge, Field inputs, EmptyState/ErrorState/Spinner, Pagination). `Button` and `LinkButton` share class generation via `buttonClasses()` exported from `Button.tsx` (react-router `<Link>` can't be a real `<button>`, so this avoids an `asChild`/Slot dependency).
- `components/domain/` — Order-Pool-specific presentational pieces reused across roles: `PoolCard` (grid/list card), `PoolOverview` (the full pool detail layout, shared by retailer/supplier/admin pool-detail pages — each adds its own action slot as `children`, e.g. the retailer's join button or the admin's assign-delivery/expire-pool buttons), `NotificationItem`, `ProfileCard`, `ProfileActions` (edit-profile/address-book-link/account-removal on the shared `pages/shared/ProfilePage`, which every panel's `/profile` route renders with its `panel`), `Avatar`/`ProfilePhoto` (a user's photo or initials; the photo upload control), `ImageUploader`/`ImageGallery` (product images, uploaded straight to Cloudinary via `uploadImage()` in `services/api/` and drawn with `cldUrl()` from `lib/cloudinary.ts`), `AddressFields` (the location/region/city/street form, shared by signup, the join-a-pool flow, and the address book), `AccountFields` and `OfferFields` (the forms for an account and an offer; what they send is in `lib/account-forms.ts` and `lib/offer-form.ts`).
- A page's own sections and dialogs live in a folder next to it (`pages/admin/suppliers/`, `pages/admin/offers/`, …); each section loads its own data.
- `DataTable` renders a `<table>` on `sm:` and up and auto-generates stacked cards below that from the same `Column[]` definition — pass `rowHref` when a row opens a page (the first column becomes the link, a click anywhere else in the row follows it), `renderMobileTitle` to control the card heading, and `hideOnMobileCard` on columns that would duplicate it.
- `StatusBadge` has one shared label/color map covering every status across pools, offers, complaints, deliveries, participants, payments, and payouts (`src/components/ui/StatusBadge.tsx`) — add new statuses there rather than creating a parallel badge component. A `domain` prop disambiguates only where a bare status string would otherwise collide across entities (e.g. `OPEN` means "still collecting" for a Pool but "not yet addressed" for a Complaint).

### Data: reading and changing it

Server data lives in **React Query** (`@tanstack/react-query`), nowhere else: don't copy it into state or a store. What's truly global in the browser is a React Context (`AuthContext`: who is signed in; `NotificationsContext`: this panel's inbox). There's no other global state library.

- **Reading:** `useQuery(queries.pool(id))`. Every read has one entry in `src/services/queries.ts`, its cache key next to its `services/api/` call; the key holds everything the answer depends on, the panel included: an account can hold several roles, so every list is narrowed to the panel it's shown in (`?as=`, added by `getPage()` in `services/api/shared.ts`; a single read, and a write that means something else for an ADMIN, passes `panelScope()` itself). Wrap its `queryFn` in `inThisPanel()`, so a retry after a panel switch is never kept as this panel's. Filtering, counting and names are the backend's: never load a whole list to pick from it, to count it (use a page's `total`) or to look up a name (list items carry `companyName`/`productName`, null when that account or pool is gone). `getAll()` is only for a list a screen shows complete. Work that waits for someone is never left on a later page: ask for it by status and list it complete, above the paged list of the rest (`AdminPaymentsPage`, `AdminPayoutsPage`, `AdminComplaintsPage`). A list that keeps growing goes through `usePagedList((page) => queries.poolsPage(…, page, SIZE))`, which keeps the page in the URL.
- **Loading and failing:** pass every query the page can't do without to `loadState(...)` (`src/hooks/loadState.ts`) and show `<ErrorState error={error} onRetry={retry} />`, which gives the server's reason. A count or a list that failed must never look like `0` or "nothing here". When a page has data but couldn't refresh it, `StaleNotice` (in `AppShell`) says so for every page.
- **Changing:** `useAction(apiCall, { failed, onDone })` (`src/hooks/useAction.ts`). Afterwards everything on screen is read again (`src/lib/query-client.ts`), so a page never lists what else changed. Always show its `error`: `ErrorText` next to a button, `ConfirmDialog` for "are you sure?" (it stays open on a failure). After a refusal the item itself may be gone from the page (another admin was first), so show the error outside the list. What changes who is signed in, or leaves the site (sign-in, sign-up, profile, joining), calls the API directly.
- **A form must not follow the data:** pages refresh by themselves (back to the tab, after an action), so a dialog works on what it opened with. Make it its own component, mounted only while it's open (`{editing && <EditComplaintDialog complaint={editing} … />}`): it then starts fresh each time.
- Each signed-in user gets a new cache (`QueryProvider`); `ProtectedRoute` and `AppShell` remount pages when the user or the path changes. An action made offline fails at once; it is never sent later.
- `useLinkedItem` gets `null` until `isSettled`, so a link from a notification is never judged on an old list.

### Accessibility

Everything works from the keyboard and has a name a screen reader can say; keep it so:

- What opens over the page (`Modal`, the mobile menu) uses `useDialogFocus`: focus goes in, the page behind is `inert`, Escape closes, and focus returns to what opened it.
- Something to click is a `<button>` or a link, never a `div` with `onClick`; one with only an icon has an `aria-label`.
- Every field has a visible label (`FieldWrapper`; a placeholder isn't one), a group of them a `fieldset` with a `legend`.
- Why something failed is `ErrorText` or `ErrorState`, which are read out. A form's field errors appear on the first try to send it and go as each is put right.

### The payment redirect flow

Joining a pool (`PoolDetailPage`) gets back a `checkoutUrl` and hard-redirects the browser to Thawani's hosted checkout (`window.location.assign`) — this leaves the SPA entirely. Thawani redirects back to `/payments/:paymentId/result?outcome=success|cancelled`, handled by `PaymentResultPage`, which never trusts that query param as proof of anything — it always calls the real `confirmPayment`/`cancelPayment` endpoint to reconcile. `MyJoinsPage` also surfaces a "Resume checkout" / "Cancel" action for any `PENDING` payment (using a `checkoutUrl` the backend re-derives on `GET /payments`), covering a retailer who closed the tab mid-checkout instead of landing back on that page.

### Styling

Tailwind v4, configured via `@theme` in `src/index.css` (no `tailwind.config.js`) — brand tokens are `primary`/`secondary`/`tertiary`/`neutral` plus `-hover` variants, matching `docs/design/order-pool-design-system.png`. Headings use Geist Sans, body text uses Inter, both self-hosted via `@fontsource/*` (no external font requests).
