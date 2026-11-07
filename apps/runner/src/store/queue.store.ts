import { create } from "zustand";
import { api } from "../lib/api";
import { sortPending } from "../lib/pending";
import type { QueueItemDto } from "../types/api";

export type QueueFilter = "table" | "kitchen" | "all";

type QueueState = {
  items: QueueItemDto[];
  filter: QueueFilter;
  isLoading: boolean;
  hasLoaded: boolean;
  error: string | null;
  setFilter(filter: QueueFilter): void;
  fetchQueue(token: string): Promise<void>;
  upsertItem(item: QueueItemDto): void;
  removeItem(id: number): void;
  advance(token: string, id: number, expectedStatus: string): Promise<void>;
  resolve(token: string, id: number): Promise<void>;
  collect(token: string, id: number, detailsVersion: string): Promise<void>;
};

export const useQueueStore = create<QueueState>((set, get) => ({
  items: [],
  filter: "table",
  isLoading: false,
  hasLoaded: false,
  error: null,
  setFilter(filter) {
    set({ filter });
  },
  async fetchQueue(token) {
    set({ isLoading: true, error: null });
    try {
      const items = await api.getQueue(token);
      set({ items: sortPending(items), isLoading: false, hasLoaded: true });
    } catch {
      set({ error: "No se pudieron cargar los pendientes", isLoading: false, hasLoaded: true });
    }
  },
  upsertItem(item) {
    const next = get().items.filter((current) => current.id !== item.id);
    if (item.status !== "resolved" && item.status !== "cancelled") next.push(item);
    set({ items: sortPending(next) });
  },
  removeItem(id) {
    set({ items: get().items.filter((item) => item.id !== id) });
  },
  async advance(token, id, expectedStatus) {
    const { item } = await api.advanceQueueItem(token, id, expectedStatus);
    get().upsertItem(item);
  },
  async resolve(token, id) {
    const { item } = await api.resolveQueueItem(token, id);
    get().upsertItem(item);
  },
  async collect(token, id, detailsVersion) {
    await api.collectQueueItem(token, id, detailsVersion);
    get().removeItem(id);
  }
}));
