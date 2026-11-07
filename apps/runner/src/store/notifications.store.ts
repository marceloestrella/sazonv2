import { create } from "zustand";

export type PendingNotice = {
  id: number;
  itemId: number | null;
  title: string;
  detail: string;
  color: "table" | "kitchen" | "late";
  grouped: boolean;
};

type NotificationsState = {
  current: PendingNotice | null;
  notifiedLate: number[];
  show(notice: PendingNotice): void;
  dismiss(): void;
  markLate(id: number): boolean;
};

let hideTimer: ReturnType<typeof setTimeout> | undefined;
let groupTimer: ReturnType<typeof setTimeout> | undefined;
let pendingNotices: PendingNotice[] = [];

function showImmediately(set: (value: Partial<NotificationsState>) => void, notice: PendingNotice) {
  set({ current: notice });
  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = setTimeout(() => set({ current: null }), 6000);
}

export const useNotificationsStore = create<NotificationsState>((set, get) => ({
  current: null,
  notifiedLate: [],
  show(notice) {
    if (notice.color === "late") {
      pendingNotices = [];
      if (groupTimer) clearTimeout(groupTimer);
      groupTimer = undefined;
      showImmediately(set, { ...notice, grouped: false });
      return;
    }

    if (!groupTimer) {
      showImmediately(set, notice);
      pendingNotices = [notice];
      groupTimer = setTimeout(() => {
        groupTimer = undefined;
        pendingNotices = [];
      }, 3000);
      return;
    }

    pendingNotices.push(notice);
    showImmediately(set, {
      id: notice.id,
      itemId: null,
      title: `${pendingNotices.length} pendientes nuevos`,
      detail: "Toca Ver para abrir todos",
      color: "table",
      grouped: true
    });
  },
  dismiss() {
    if (hideTimer) clearTimeout(hideTimer);
    set({ current: null });
  },
  markLate(id) {
    if (get().notifiedLate.includes(id)) return false;
    set((state) => ({ notifiedLate: [...state.notifiedLate, id] }));
    return true;
  }
}));
