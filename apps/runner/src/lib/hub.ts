import type { HubConnection } from "@microsoft/signalr";
import type {
  QueueItemDto,
  RegisterPaymentResponse,
  StaffAlert,
  TableStatusChangedEvent
} from "../types/api";

export type StaffHubHandlers = {
  onQueueItemAdded(item: QueueItemDto): void;
  onQueueItemUpdated(item: QueueItemDto): void;
  onQueueItemAcknowledged(item: QueueItemDto): void;
  onQueueItemResolved(item: QueueItemDto): void;
  onPaymentRegistered(payment: RegisterPaymentResponse): void;
  onTableStatusChanged(event: TableStatusChangedEvent): void;
  onAlert(alert: StaffAlert): void;
  onReconnect(): void;
  onClose(): void;
};

export function bindStaffHub(connection: HubConnection, handlers: StaffHubHandlers) {
  connection.on("QueueItemAdded", handlers.onQueueItemAdded);
  connection.on("QueueItemUpdated", handlers.onQueueItemUpdated);
  connection.on("QueueItemAcknowledged", handlers.onQueueItemAcknowledged);
  connection.on("QueueItemResolved", handlers.onQueueItemResolved);
  connection.on("PaymentRegistered", handlers.onPaymentRegistered);
  connection.on("TableStatusChanged", handlers.onTableStatusChanged);
  connection.on("Alert", handlers.onAlert);
  connection.onreconnected(handlers.onReconnect);
  connection.onclose(handlers.onClose);

  return () => {
    connection.off("QueueItemAdded");
    connection.off("QueueItemUpdated");
    connection.off("QueueItemAcknowledged");
    connection.off("QueueItemResolved");
    connection.off("PaymentRegistered");
    connection.off("TableStatusChanged");
    connection.off("Alert");
  };
}
