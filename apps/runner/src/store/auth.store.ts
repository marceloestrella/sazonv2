import { create } from "zustand";
import { api } from "../lib/api";
import { clearStoredToken, getStoredToken, storeToken } from "../lib/secureStore";
import type { ShiftDto, StaffDto } from "../types/api";

type AuthState = {
  token: string | null;
  staff: StaffDto | null;
  activeShift: ShiftDto | null;
  isBootstrapping: boolean;
  isLoading: boolean;
  error: string | null;
  bootstrap(): Promise<void>;
  login(username: string, password: string): Promise<void>;
  refreshMe(): Promise<void>;
  logout(): Promise<void>;
};

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  staff: null,
  activeShift: null,
  isBootstrapping: true,
  isLoading: false,
  error: null,
  async bootstrap() {
    const token = await getStoredToken();
    if (!token) {
      set({ isBootstrapping: false });
      return;
    }

    try {
      const me = await api.me(token);
      set({ token, staff: me.staff, activeShift: me.activeShift, isBootstrapping: false });
    } catch {
      await clearStoredToken();
      set({ token: null, staff: null, activeShift: null, isBootstrapping: false });
    }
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
      set({ error: "Usuario o contrasena incorrectos", isLoading: false });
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
