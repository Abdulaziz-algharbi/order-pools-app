import { Suspense } from "react";
import { createBrowserRouter, type RouteObject } from "react-router-dom";
import { RootRedirect } from "@/routes/RootRedirect";
import { ProtectedRoute } from "@/routes/ProtectedRoute";
import { lazyPages } from "@/routes/lazy-pages";
import { PageSpinner } from "@/components/ui/Spinner";
import { LoginPage } from "@/pages/auth/LoginPage";
import { SignupPage } from "@/pages/auth/SignupPage";
import { VerifyEmailPage } from "@/pages/auth/VerifyEmailPage";
import { CrashPage } from "@/pages/CrashPage";
import { NotFoundPage } from "@/pages/NotFoundPage";

// Each panel's pages are one file, fetched when the panel is first opened:
// a retailer never downloads the admin's. The rest is needed at once.
const shared = lazyPages(() => import("@/pages/shared"));
const retailer = lazyPages(() => import("@/pages/retailer"));
const supplier = lazyPages(() => import("@/pages/supplier"));
const admin = lazyPages(() => import("@/pages/admin"));

const NotificationsPage = shared("NotificationsPage");
const ProfilePage = shared("ProfilePage");
const PaymentResultPage = shared("PaymentResultPage");
const AddressBookPage = shared("AddressBookPage");

const RetailerDashboard = retailer("RetailerDashboard");
const PoolsBrowsePage = retailer("PoolsBrowsePage");
const PoolDetailPage = retailer("PoolDetailPage");
const MyJoinsPage = retailer("MyJoinsPage");
const TrackDeliveryPage = retailer("TrackDeliveryPage");
const ComplaintsPage = retailer("ComplaintsPage");

const SupplierDashboard = supplier("SupplierDashboard");
const SupplierPoolsPage = supplier("SupplierPoolsPage");
const SupplierPoolDetailPage = supplier("SupplierPoolDetailPage");
const SupplierOffersPage = supplier("SupplierOffersPage");
const SupplierOfferDetailPage = supplier("SupplierOfferDetailPage");
const CreateOfferPage = supplier("CreateOfferPage");
const SupplierPoolHistoryPage = supplier("SupplierPoolHistoryPage");
const SupplierPayoutsPage = supplier("SupplierPayoutsPage");

const AdminDashboard = admin("AdminDashboard");
const AdminOffersPage = admin("AdminOffersPage");
const AdminOffersHistoryPage = admin("AdminOffersHistoryPage");
const AdminActivePoolsPage = admin("AdminActivePoolsPage");
const AdminMetPoolsPage = admin("AdminMetPoolsPage");
const AdminPoolHistoryPage = admin("AdminPoolHistoryPage");
const AdminPoolDetailPage = admin("AdminPoolDetailPage");
const AdminTrackPoolsPage = admin("AdminTrackPoolsPage");
const AdminComplaintsPage = admin("AdminComplaintsPage");
const AdminSuppliersPage = admin("AdminSuppliersPage");
const AdminRetailersPage = admin("AdminRetailersPage");
const AdminPayoutsPage = admin("AdminPayoutsPage");
const AdminPaymentsPage = admin("AdminPaymentsPage");

export const routes: RouteObject[] = [
  {
    // Around every page: a crash in one shows CrashPage.
    errorElement: <CrashPage />,
    children: [
      { path: "/", element: <RootRedirect /> },
      { path: "/login", element: <LoginPage /> },
      { path: "/signup", element: <SignupPage /> },
      // Public — opened from the emailed link, possibly signed out or on another device.
      { path: "/verify-email", element: <VerifyEmailPage /> },
      {
        path: "/payments/:paymentId/result",
        element: (
          <Suspense fallback={<PageSpinner />}>
            <PaymentResultPage />
          </Suspense>
        ),
      },

      {
        path: "/retailer",
        element: <ProtectedRoute role="retailer" />,
        children: [
          { index: true, element: <RetailerDashboard />, handle: { title: "Dashboard" } },
          { path: "pools", element: <PoolsBrowsePage />, handle: { title: "Browse Pools" } },
          { path: "pools/:poolId", element: <PoolDetailPage />, handle: { title: "Pool Details" } },
          { path: "joins", element: <MyJoinsPage />, handle: { title: "My Joins" } },
          { path: "track", element: <TrackDeliveryPage />, handle: { title: "Track Deliveries" } },
          { path: "complaints", element: <ComplaintsPage />, handle: { title: "Complaints" } },
          { path: "notifications", element: <NotificationsPage />, handle: { title: "Notifications" } },
          { path: "profile", element: <ProfilePage panel="retailer" />, handle: { title: "Profile" } },
          { path: "addresses", element: <AddressBookPage />, handle: { title: "Addresses" } },
        ],
      },

      {
        path: "/supplier",
        element: <ProtectedRoute role="supplier" />,
        children: [
          { index: true, element: <SupplierDashboard />, handle: { title: "Dashboard" } },
          { path: "pools", element: <SupplierPoolsPage />, handle: { title: "Active Pools" } },
          { path: "pools/:poolId", element: <SupplierPoolDetailPage />, handle: { title: "Pool Details" } },
          { path: "offers", element: <SupplierOffersPage />, handle: { title: "Offers" } },
          { path: "offers/new", element: <CreateOfferPage />, handle: { title: "New Offer" } },
          { path: "offers/:offerId", element: <SupplierOfferDetailPage />, handle: { title: "Offer Details" } },
          { path: "history", element: <SupplierPoolHistoryPage />, handle: { title: "Pool History" } },
          { path: "payouts", element: <SupplierPayoutsPage />, handle: { title: "Payouts" } },
          { path: "notifications", element: <NotificationsPage />, handle: { title: "Notifications" } },
          { path: "profile", element: <ProfilePage panel="supplier" />, handle: { title: "Profile" } },
          { path: "addresses", element: <AddressBookPage />, handle: { title: "Addresses" } },
        ],
      },

      {
        path: "/admin",
        element: <ProtectedRoute role="admin" />,
        children: [
          { index: true, element: <AdminDashboard />, handle: { title: "Dashboard" } },
          { path: "offers", element: <AdminOffersPage />, handle: { title: "Supplier Offers" } },
          { path: "offers-history", element: <AdminOffersHistoryPage />, handle: { title: "Offers History" } },
          { path: "pools", element: <AdminActivePoolsPage />, handle: { title: "Active Pools" } },
          { path: "pools/:poolId", element: <AdminPoolDetailPage />, handle: { title: "Pool Details" } },
          { path: "met-pools", element: <AdminMetPoolsPage />, handle: { title: "Met Pools" } },
          { path: "pool-history", element: <AdminPoolHistoryPage />, handle: { title: "Pool History" } },
          { path: "track", element: <AdminTrackPoolsPage />, handle: { title: "Track Pools" } },
          { path: "complaints", element: <AdminComplaintsPage />, handle: { title: "Complaints" } },
          { path: "payments", element: <AdminPaymentsPage />, handle: { title: "Payments" } },
          { path: "payouts", element: <AdminPayoutsPage />, handle: { title: "Payouts" } },
          { path: "suppliers", element: <AdminSuppliersPage />, handle: { title: "Suppliers" } },
          { path: "retailers", element: <AdminRetailersPage />, handle: { title: "Retailers" } },
          { path: "notifications", element: <NotificationsPage />, handle: { title: "Notifications" } },
          { path: "profile", element: <ProfilePage panel="admin" />, handle: { title: "Profile" } },
        ],
      },

      { path: "*", element: <NotFoundPage /> },
    ],
  },
];

export const router = createBrowserRouter(routes);
