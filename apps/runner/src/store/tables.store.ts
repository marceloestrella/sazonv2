import { create } from "zustand";
import { api } from "../lib/api";
import type { RunnerTableDto, TableSessionDetailDto, TableStatusChangedEvent } from "../types/api";

type TablesState = {
  tables: RunnerTableDto[];
  selectedDetail: TableSessionDetailDto | null;
  isLoading: boolean;
  detailLoading: boolean;
  fetchTables(token: string): Promise<void>;
  fetchDetail(token: string, tableId: string): Promise<TableSessionDetailDto | null>;
  applyStatusChange(event: TableStatusChangedEvent): void;
};

export const useTablesStore = create<TablesState>((set, get) => ({
  tables: [],
  selectedDetail: null,
  isLoading: false,
  detailLoading: false,
  async fetchTables(token) {
    set({ isLoading: true });
    try {
      const tables = await api.getTables(token);
      set({ tables, isLoading: false });
    } catch {
      set({ isLoading: false });
    }
  },
  async fetchDetail(token, tableId) {
    set({ detailLoading: true });
    try {
      const detail = await api.getTableDetail(token, tableId);
      set({ selectedDetail: detail, detailLoading: false });
      return detail;
    } catch {
      set({ selectedDetail: null, detailLoading: false });
      return null;
    }
  },
  applyStatusChange(event) {
    const currentDetail = get().selectedDetail;
    const matches = (table: { tableId: string; tableSessionId: string | null }) =>
      event.tableId !== undefined
        ? table.tableId === event.tableId
        : event.tableSessionId !== null && table.tableSessionId === event.tableSessionId;
    set({
      tables: get().tables.map((table) =>
        matches(table)
          ? { ...table, status: event.status, outstandingCents: event.outstandingCents,
              ...(event.status === "available" ? { tableSessionId: null, guestCount: 0 } : {}) }
          : table
      ),
      selectedDetail:
        currentDetail && matches(currentDetail)
          ? event.status === "available" ? null : {
              ...currentDetail,
              status: event.status,
              outstandingCents: event.outstandingCents
            }
          : currentDetail
    });
  }
}));
