import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import { homePathFor } from "./i18n/homeMessages";
import {
  AvailabilityModal,
  SearchModal,
  ServiceDetailModal,
  ToastContainer,
} from "./components/GlobalModals";
import Login from "./pages/Login";
import PublicHome from "./pages/PublicHome";
import Home from "./pages/Home";
import Dashboard from "./pages/Dashboard";
import Chat from "./pages/Chat";
import Saved from "./pages/Saved";
import Events from "./pages/Events";
import EventDetails from "./pages/EventDetails";

// Loaded on demand (kept out of the main bundle)
const ProviderDashboard = lazy(() => import("./pages/ProviderDashboard"));
const Explore = lazy(() => import("./pages/Explore"));
const ListingDetailsPage = lazy(() => import("./pages/ListingDetailsPage"));
const MyBookingsPage = lazy(() => import("./pages/MyBookingsPage"));
const AdminListingsPage = lazy(() => import("./pages/admin/AdminListingsPage"));
const AdminListingDetailPage = lazy(() => import("./pages/admin/AdminListingDetailPage"));
const AdminOverviewPage = lazy(() => import("./pages/admin/AdminOverviewPage"));
const AdminUsersPage = lazy(() => import("./pages/admin/AdminUsersPage"));
const AdminUserDetailPage = lazy(() => import("./pages/admin/AdminUserDetailPage"));
const AdminProvidersPage = lazy(() => import("./pages/admin/AdminProvidersPage"));
const AdminProviderDetailPage = lazy(() => import("./pages/admin/AdminProviderDetailPage"));
const AdminBookingsPage = lazy(() => import("./pages/admin/AdminBookingsPage"));
const AdminBookingDetailPage = lazy(() => import("./pages/admin/AdminBookingDetailPage"));
const AdminCategoriesPage = lazy(() => import("./pages/admin/AdminCategoriesPage"));
const AdminBusinessesPage = lazy(() => import("./pages/admin/AdminBusinessesPage"));
const AdminBusinessDetailPage = lazy(() => import("./pages/admin/AdminBusinessDetailPage"));

// Landing page of each role after login (admin -> /admin, provider -> /provider, others -> /home)
const homeFor = homePathFor;

// Shown while a stored token is being verified with GET /api/auth/me
function SessionLoader() {
  return (
    <div
      className="min-h-[100dvh] w-full flex items-center justify-center bg-gradient-to-b from-[#6036de] to-[#2d2a7c]"
      role="status"
      aria-label="Loading"
    >
      <span className="w-10 h-10 rounded-full border-4 border-white/30 border-t-white animate-spin" />
    </div>
  );
}

// `roles` (optional) limits a page to users whose server-provided role is listed.
// This only decides what to SHOW; the backend enforces every permission on its own.
function ProtectedRoute({ children, roles }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  if (isLoading) {
    return <SessionLoader />;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (roles && !roles.includes(user?.role)) {
    return <Navigate to="/home" replace />;
  }
  return children;
}

function PublicOnlyRoute({ children }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  if (isLoading) {
    return <SessionLoader />;
  }
  if (isAuthenticated) {
    return <Navigate to={homeFor(user?.role)} replace />;
  }
  return children;
}

export default function App() {
  return (
    <>
      <Routes>
        {/* Public homepage: open to everyone (real categories and listings only) */}
        <Route path="/" element={<PublicHome />} />
        {/* Sign in / sign up: signed-in users are sent to their role's landing page */}
        <Route
          path="/login"
          element={
            <PublicOnlyRoute>
              <Login />
            </PublicOnlyRoute>
          }
        />
        <Route
          path="/home"
          element={
            <ProtectedRoute>
              <Home />
            </ProtectedRoute>
          }
        />
        <Route
          path="/explore"
          element={
            <ProtectedRoute>
              <Suspense fallback={<SessionLoader />}>
                <Explore />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route
          path="/explore/:categoryId"
          element={
            <ProtectedRoute>
              <Suspense fallback={<SessionLoader />}>
                <Explore />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route
          path="/saved"
          element={
            <ProtectedRoute>
              <Saved />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/provider"
          element={
            <ProtectedRoute roles={["provider"]}>
              <Suspense fallback={<SessionLoader />}>
                <ProviderDashboard />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route
          path="/chat"
          element={
            <ProtectedRoute>
              <Chat />
            </ProtectedRoute>
          }
        />
        <Route
          path="/events"
          element={
            <ProtectedRoute>
              <Events />
            </ProtectedRoute>
          }
        />
        <Route
          path="/events/:eventId"
          element={
            <ProtectedRoute>
              <EventDetails />
            </ProtectedRoute>
          }
        />
        <Route
          path="/listings/:listingId"
          element={
            <ProtectedRoute>
              <Suspense fallback={<SessionLoader />}>
                <ListingDetailsPage />
              </Suspense>
            </ProtectedRoute>
          }
        />
        {/* Customer booking requests: server-provided role "customer" only (the backend checks too) */}
        <Route
          path="/bookings"
          element={
            <ProtectedRoute roles={["customer"]}>
              <Suspense fallback={<SessionLoader />}>
                <MyBookingsPage />
              </Suspense>
            </ProtectedRoute>
          }
        />
        {/* Admin area: server-provided role "admin" only (the backend checks every request too) */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={["admin"]}>
              <Suspense fallback={<SessionLoader />}>
                <AdminOverviewPage />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/listings"
          element={
            <ProtectedRoute roles={["admin"]}>
              <Suspense fallback={<SessionLoader />}>
                <AdminListingsPage />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/listings/:listingId"
          element={
            <ProtectedRoute roles={["admin"]}>
              <Suspense fallback={<SessionLoader />}>
                <AdminListingDetailPage />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/users"
          element={
            <ProtectedRoute roles={["admin"]}>
              <Suspense fallback={<SessionLoader />}>
                <AdminUsersPage />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/users/:userId"
          element={
            <ProtectedRoute roles={["admin"]}>
              <Suspense fallback={<SessionLoader />}>
                <AdminUserDetailPage />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/providers"
          element={
            <ProtectedRoute roles={["admin"]}>
              <Suspense fallback={<SessionLoader />}>
                <AdminProvidersPage />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/providers/:providerId"
          element={
            <ProtectedRoute roles={["admin"]}>
              <Suspense fallback={<SessionLoader />}>
                <AdminProviderDetailPage />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/bookings"
          element={
            <ProtectedRoute roles={["admin"]}>
              <Suspense fallback={<SessionLoader />}>
                <AdminBookingsPage />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/bookings/:bookingId"
          element={
            <ProtectedRoute roles={["admin"]}>
              <Suspense fallback={<SessionLoader />}>
                <AdminBookingDetailPage />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/categories"
          element={
            <ProtectedRoute roles={["admin"]}>
              <Suspense fallback={<SessionLoader />}>
                <AdminCategoriesPage />
              </Suspense>
            </ProtectedRoute>
          }
        />
        {/* Admin-managed businesses (listed with the owner's permission, no provider account) */}
        <Route
          path="/admin/businesses"
          element={
            <ProtectedRoute roles={["admin"]}>
              <Suspense fallback={<SessionLoader />}>
                <AdminBusinessesPage />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/businesses/:businessId"
          element={
            <ProtectedRoute roles={["admin"]}>
              <Suspense fallback={<SessionLoader />}>
                <AdminBusinessDetailPage />
              </Suspense>
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {/* Global Interactive Overlays */}
      <SearchModal />
      <ServiceDetailModal />
      <AvailabilityModal />
      <ToastContainer />
    </>
  );
}
