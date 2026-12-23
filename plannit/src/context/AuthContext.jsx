import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { authApi } from "../services/authApi";
import { usersApi } from "../services/usersApi";
import { setUnauthorizedHandler, tokenStorage } from "../services/http";
import { setBlockedNotice } from "../i18n/authMessages";

const AuthContext = createContext(null);

// Old simulated session key from the demo version. Removed on startup.
const LEGACY_SESSION_KEY = "plannit_user_session";

// The backend user is { id, name, email, phone, city, role, createdAt, updatedAt },
// where role is "CUSTOMER" | "PROVIDER" | "ADMIN" from the database.
// The frontend keeps it lower-case ("customer" | "provider" | "admin") so existing screens
// can compare it as before. It is only used to choose what to SHOW (navigation, redirects):
// every permission is enforced by the backend, which never trusts a role sent by the client.
const KNOWN_ROLES = ["customer", "provider", "admin"];

function toSessionUser(apiUser) {
  const role = String(apiUser?.role || "").toLowerCase();
  return { ...apiUser, role: KNOWN_ROLES.includes(role) ? role : "customer" };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // "checking" while a stored token is being verified with GET /api/auth/me
  const [status, setStatus] = useState(() => (tokenStorage.get() ? "checking" : "ready"));

  const clearSession = useCallback(() => {
    tokenStorage.clear();
    setUser(null);
  }, []);

  // Remove the old fake session from the demo version
  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Any API call rejected with 401 (expired or invalid token) logs the user out
  useEffect(() => {
    setUnauthorizedHandler((error) => {
      // Suspended by an admin: tell the user why on the login page
      if (error?.code === "ACCOUNT_BLOCKED") setBlockedNotice();
      clearSession();
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  // Restore the session on page load: verify the stored token with the backend
  useEffect(() => {
    if (!tokenStorage.get()) {
      setStatus("ready");
      return undefined;
    }

    let cancelled = false;
    authApi
      .me()
      .then((data) => {
        if (!cancelled) setUser(toSessionUser(data.user));
      })
      .catch((err) => {
        // 401: token invalid/expired -> clear it.
        // Network error: keep the token so the next reload can retry; user stays logged out for now.
        // 403 ACCOUNT_BLOCKED: the account was suspended -> clear it too.
        if (!cancelled && (err?.status === 401 || err?.code === "ACCOUNT_BLOCKED")) {
          if (err?.code === "ACCOUNT_BLOCKED") setBlockedNotice();
          clearSession();
        }
      })
      .finally(() => {
        if (!cancelled) setStatus("ready");
      });

    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  const completeAuth = (data) => {
    tokenStorage.set(data.token);
    const sessionUser = toSessionUser(data.user);
    setUser(sessionUser);
    return sessionUser;
  };

  // Throws ApiError on failure (handled by the Login page)
  const signIn = async ({ email, password }) => {
    const data = await authApi.login({ email: email.trim(), password });
    return completeAuth(data);
  };

  // Throws ApiError on failure (handled by the Login page).
  // accountType "provider" asks the server to create a PROVIDER account; the role in the
  // response is what the server actually stored.
  const signUp = async ({ name, email, password, accountType = "customer", businessName }) => {
    const data = await authApi.register({
      name: name.trim(),
      email: email.trim(),
      password,
      accountType,
      businessName: typeof businessName === "string" ? businessName.trim() : undefined,
    });
    return completeAuth(data);
  };

  // Replaces the current user with the fresh one from the backend (including its real role)
  const mergeApiUser = (apiUser) => setUser(toSessionUser(apiUser));

  /**
   * Saves name / phone / city with PATCH /api/users/me and refreshes the current user.
   * The token is unchanged. Throws ApiError on failure (handled by the settings form).
   * @param {{ name?: string, phone?: string|null, city?: string|null }} patch
   */
  const updateProfile = async (patch) => {
    const data = await usersApi.updateMe(patch);
    mergeApiUser(data.user);
    return data.user;
  };

  /**
   * Changes the password with PATCH /api/users/me/password.
   * The backend signs out every other device and returns a fresh token for this one,
   * which replaces the stored token. Throws ApiError on failure.
   */
  const changePassword = async ({ currentPassword, newPassword }) => {
    const data = await usersApi.changePassword({ currentPassword, newPassword });
    tokenStorage.set(data.token);
    mergeApiUser(data.user);
    return data.user;
  };

  const logout = () => clearSession();

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading: status === "checking",
      signIn,
      signUp,
      updateProfile,
      changePassword,
      logout,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, status]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
