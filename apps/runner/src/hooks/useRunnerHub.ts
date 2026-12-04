import { useEffect } from "react";
import { Vibration } from "react-native";
import { ensureBranch } from "../lib/api";
import { bindStaffSocket, createStaffSocket } from "../lib/hub";
import { actionTitle, isTableSide } from "../lib/pending";
import { useNotificationsStore } from "../store/notifications.store";
import { useQueueStore } from "../store/queue.store";
import { useRealtimeStore } from "../store/realtime.store";
import { useTablesStore } from "../store/tables.store";
import type { QueueItemDto } from "../types/api";

function queueNotice(item: QueueItemDto) {
  const kitchen = !isTableSide(item);
  return {
    id: item.id,
    itemId: item.id,
    title: kitchen
      ? `Listo en cocina · Mesa ${item.tableNumber}`
      : `Nuevo pendiente · Mesa ${item.tableNumber}`,
    detail: `${actionTitle(item)} · ${item.reason || item.guestName}`,
    color: kitchen ? "kitchen" as const : "table" as const,
    grouped: false
  };
}

// Several events usually arrive together (a ticket and its order): refresh once.
const REFRESH_DEBOUNCE_MS = 300;

export function useRunnerHub(token: string | null, serverUrl: string | null) {
  useEffect(() => {
    if (!token || !serverUrl) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let unbind: (() => void) | undefined;
    let socket: ReturnType<typeof createStaffSocket> | undefined;

    const refresh = async () => {
      const before = new Set(useQueueStore.getState().items.map((item) => item.id));
      const hadLoaded = useQueueStore.getState().hasLoaded;
      await useQueueStore.getState().fetchQueue(token);
      if (!alive) return;
      // Tell the runner about work that just appeared (not the first load).
      if (hadLoaded) {
        const fresh = useQueueStore.getState().items.filter((item) => !before.has(item.id));
        for (const item of fresh) useNotificationsStore.getState().show(queueNotice(item));
        if (fresh.length > 0) Vibration.vibrate(120);
      }
      const tables = useTablesStore.getState();
      void tables.fetchTables(token);
      if (tables.selectedDetail) void tables.fetchDetail(token, tables.selectedDetail.tableId);
    };
    const scheduleRefresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void refresh(), REFRESH_DEBOUNCE_MS);
    };

    void ensureBranch(token)
      .then((branchId) => {
        if (!alive) return;
        socket = createStaffSocket(token, branchId);
        unbind = bindStaffSocket(socket, {
          onChange: scheduleRefresh,
          onNotification() {
            scheduleRefresh();
          },
          onConnect() {
            useRealtimeStore.getState().setConnected(true);
            // Anything missed while disconnected.
            scheduleRefresh();
          },
          onDisconnect() {
            useRealtimeStore.getState().setConnected(false);
          }
        });
        socket.connect();
      })
      .catch(() => useRealtimeStore.getState().setConnected(false));

    return () => {
      alive = false;
      clearTimeout(timer);
      unbind?.();
      socket?.disconnect();
      useRealtimeStore.getState().setConnected(false);
    };
  }, [token, serverUrl]);
}
