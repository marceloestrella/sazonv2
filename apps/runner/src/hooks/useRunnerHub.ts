import { useEffect, useRef } from "react";
import { Vibration } from "react-native";
import { HubConnectionState } from "@microsoft/signalr";
import { actionTitle, isTableSide } from "../lib/pending";
import { bindStaffHub } from "../lib/hub";
import { createStaffHubConnection } from "../lib/signalr";
import { useAuthStore } from "../store/auth.store";
import { useNotificationsStore } from "../store/notifications.store";
import { useQueueStore } from "../store/queue.store";
import { useRealtimeStore } from "../store/realtime.store";
import { useTablesStore } from "../store/tables.store";
import type { QueueItemDto } from "../types/api";

function queueNotice(item: QueueItemDto) {
  // "Capturar en POS" (kitchen/open) is a table-side task, not a kitchen one.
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

function isInStaffZone(item: QueueItemDto) {
  const zoneId = useAuthStore.getState().staff?.zoneId;
  return zoneId === null || zoneId === undefined || item.zoneId === zoneId;
}

export function useRunnerHub(token: string | null) {
  const connectionRef = useRef<ReturnType<typeof createStaffHubConnection> | null>(null);

  useEffect(() => {
    if (!token) return;
    const connection = createStaffHubConnection(token);
    connectionRef.current = connection;
    const refreshSelectedDetail = (tableId: number) => {
      const tables = useTablesStore.getState();
      if (tables.selectedDetail?.tableId === tableId) {
        void tables.fetchDetail(token, tableId);
      }
    };
    const refreshDetailForQueueItem = (item: QueueItemDto) => {
      const knownItem = useQueueStore.getState().items.find((current) => current.id === item.id);
      const tableId = item.tableId ?? knownItem?.tableId;
      if (tableId !== undefined) refreshSelectedDetail(tableId);
    };

    const unbind = bindStaffHub(connection, {
      onQueueItemAdded(item) {
        if (!isInStaffZone(item)) return;
        useQueueStore.getState().upsertItem(item);
        useNotificationsStore.getState().show(queueNotice(item));
        Vibration.vibrate(120);
        const tables = useTablesStore.getState();
        void tables.fetchTables(token);
        refreshSelectedDetail(item.tableId);
      },
      onQueueItemUpdated(item) {
        if (isInStaffZone(item)) useQueueStore.getState().upsertItem(item);
        else useQueueStore.getState().removeItem(item.id);
        refreshDetailForQueueItem(item);
      },
      onQueueItemAcknowledged(item) {
        if (isInStaffZone(item)) useQueueStore.getState().upsertItem(item);
        else useQueueStore.getState().removeItem(item.id);
        refreshDetailForQueueItem(item);
      },
      onQueueItemResolved(item) {
        refreshDetailForQueueItem(item);
        useQueueStore.getState().removeItem(item.id);
      },
      onPaymentRegistered(payment) {
        refreshSelectedDetail(payment.tableId);
      },
      onTableStatusChanged(event) {
        useTablesStore.getState().applyStatusChange(event);
        void useTablesStore.getState().fetchTables(token);
      },
      onAlert(alert) {
        if (alert.type !== "pending_cash") useRealtimeStore.getState().showAlert(alert);
      },
      onReconnect() {
        useRealtimeStore.getState().setConnected(true);
        void useQueueStore.getState().fetchQueue(token);
      },
      onClose() {
        useRealtimeStore.getState().setConnected(false);
      }
    });
    connection.start()
      .then(() => useRealtimeStore.getState().setConnected(true))
      .catch(() => useRealtimeStore.getState().setConnected(false));
    return () => {
      unbind();
      if (connection.state !== HubConnectionState.Disconnected) void connection.stop();
      useRealtimeStore.getState().setConnected(false);
      connectionRef.current = null;
    };
  }, [token]);
}
