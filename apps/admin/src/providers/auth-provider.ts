import type { AuthProvider } from "@refinedev/core";
import { http, TOKEN_KEY, REFRESH_KEY, PROFILE_KEY } from "../lib/api";

export const authProvider: AuthProvider = {
  async login({ email, password }: { email: string; password: string }) {
    try {
      const { data } = await http.post("/auth/login", {
        email, password,
        scopes: ["admin.full", "mobile.read"],
      });
      localStorage.setItem(TOKEN_KEY, data.accessToken);
      localStorage.setItem(REFRESH_KEY, data.refreshToken);
      localStorage.setItem(PROFILE_KEY, JSON.stringify({
        userId: data.userId, schoolId: data.schoolId,
        roles: data.roles, scopes: data.scopes,
      }));
      return { success: true, redirectTo: "/" };
    } catch (e: any) {
      return {
        success: false,
        error: { name: "LoginFailed", message: e?.response?.data?.message ?? "Invalid credentials" },
      };
    }
  },

  async logout() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(PROFILE_KEY);
    return { success: true, redirectTo: "/login" };
  },

  async check() {
    return localStorage.getItem(TOKEN_KEY)
      ? { authenticated: true }
      : { authenticated: false, redirectTo: "/login" };
  },

  async onError(error) {
    if (error?.response?.status === 401) {
      return { logout: true, redirectTo: "/login", error };
    }
    return { error };
  },

  async getIdentity() {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  },

  async getPermissions() {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return [];
    const p = JSON.parse(raw);
    return [...p.roles, ...p.scopes];
  },
};
