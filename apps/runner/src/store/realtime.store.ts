import { create } from "zustand";
import type { StaffAlert } from "../types/api";

type RealtimeState = {
  isConnected: boolean;
  alert: StaffAlert | null;
  setConnected(isConnected: boolean): void;
  showAlert(alert: StaffAlert): void;
  dismissAlert(): void;
};

export const useRealtimeStore = create<RealtimeState>((set) => ({
  isConnected: false,
  alert: null,
  setConnected(isConnected) {
    set({ isConnected });
  },
  showAlert(alert) {
    set({ alert });
  },
  dismissAlert() {
    set({ alert: null });
  }
}));
