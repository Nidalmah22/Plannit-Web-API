import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import {
  AvailabilityModal,
  SearchModal,
  ServiceDetailModal,
  ToastContainer,
} from "./components/GlobalModals";
import Login from "./pages/Login";
import Home from "./pages/Home";
import Explore from "./pages/Explore";
import Dashboard from "./pages/Dashboard";
import ProviderDashboard from "./pages/ProviderDashboard";
import Chat from "./pages/Chat";
import Saved from "./pages/Saved";
import Events from "./pages/Events";
import EventDetails from "./pages/EventDetails";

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
    return <Navigate to="/" replace />;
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
    return <Navigate to={user?.role === "provider" ? "/provider" : "/home"} replace />;
  }
  return children;
}

export default function App() {
  return (
    <>
      <Routes>
        <Route
          path="/"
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
              <Explore />
            </ProtectedRoute>
          }
        />
        <Route
          path="/explore/:categoryId"
          element={
            <ProtectedRoute>
              <Explore />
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
              <ProviderDashboard />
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
