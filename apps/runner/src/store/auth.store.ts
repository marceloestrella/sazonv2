import { create } from "zustand";
import { api, resetBranch } from "../lib/api";
import { getApiBaseUrl, normalizeServerUrl, setApiBaseUrl } from "../lib/config";
import {
  clearStoredServerUrl,
  clearStoredToken,
  getStoredServerUrl,
  getStoredToken,
  storeServerUrl,
  storeToken
} from "../lib/secureStore";
import type { ShiftDto, StaffDto } from "../types/api";

type AuthState = {
  token: string | null;
  serverUrl: string | null;
  staff: StaffDto | null;
  activeShift: ShiftDto | null;
  isBootstrapping: boolean;
  isLoading: boolean;
  isSettingServer: boolean;
  error: string | null;
  serverError: string | null;
  bootstrap(): Promise<void>;
  setServer(url: string): Promise<boolean>;
  clearServer(): Promise<void>;
  login(username: string, password: string): Promise<void>;
  refreshMe(): Promise<void>;
  logout(): Promise<void>;
};

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  serverUrl: null,
  staff: null,
  activeShift: null,
  isBootstrapping: true,
  isLoading: false,
  isSettingServer: false,
  error: null,
  serverError: null,
  async bootstrap() {
    let storedServerUrl: string | null = null;
    try {
      storedServerUrl = await getStoredServerUrl();
    } catch {
      // Continue with the configured server if storage is unavailable.
    }

    const normalizedStoredUrl = storedServerUrl ? normalizeServerUrl(storedServerUrl) : null;
    if (storedServerUrl && !normalizedStoredUrl) {
      try {
        await clearStoredServerUrl();
      } catch {
        // Ignore storage cleanup failures during bootstrap.
      }
    }
    setApiBaseUrl(normalizedStoredUrl);
    const serverUrl = normalizedStoredUrl ?? getApiBaseUrl();
    set({ serverUrl });

    if (!serverUrl) {
      set({ isBootstrapping: false });
      return;
    }

    let token: string | null = null;
    try {
      token = await getStoredToken();
    } catch {
      // Continue without a saved token if storage is unavailable.
    }

    if (!token) {
      set({ isBootstrapping: false });
      return;
    }

    try {
      const me = await api.me(token);
      set({ token, staff: me.staff, activeShift: me.activeShift, isBootstrapping: false });
    } catch {
      try {
        await clearStoredToken();
      } catch {
        // Ignore storage cleanup failures during bootstrap.
      }
      set({ token: null, staff: null, activeShift: null, isBootstrapping: false });
    }
  },
  async setServer(url) {
    const serverUrl = normalizeServerUrl(url);
    if (!serverUrl) {
      set({ serverError: "QR inválido", isSettingServer: false });
      return false;
    }

    set({ isSettingServer: true, serverError: null });
    try {
      const response = await fetch(`${serverUrl}/api/health`);
      if (!response.ok) throw new Error("Health check failed");

      await storeServerUrl(serverUrl);
      await clearStoredToken();
      setApiBaseUrl(serverUrl);
      resetBranch();
      set({
        serverUrl,
        token: null,
        staff: null,
        activeShift: null,
        isSettingServer: false,
        serverError: null
      });
      return true;
    } catch {
      set({ isSettingServer: false, serverError: "No se pudo conectar al servidor" });
      return false;
    }
  },
  async clearServer() {
    await clearStoredServerUrl();
    await clearStoredToken();
    setApiBaseUrl(null);
    resetBranch();
    set({
      serverUrl: null,
      token: null,
      staff: null,
      activeShift: null,
      error: null,
      serverError: null,
      isSettingServer: false
    });
  },
  async login(username, password) {
    set({ isLoading: true, error: null });
    try {
      const response = await api.login(username, password);
      await storeToken(response.token);
      set({
        token: response.token,
        staff: response.staff,
        activeShift: null,
        isLoading: false
      });
      await get().refreshMe();
    } catch {
      set({ error: "Correo o contraseña incorrectos", isLoading: false });
    }
  },
  async refreshMe() {
    const token = get().token;
    if (!token) return;
    const me = await api.me(token);
    set({ staff: me.staff, activeShift: me.activeShift });
  },
  async logout() {
    await clearStoredToken();
    set({ token: null, staff: null, activeShift: null, error: null });
  }
}));
