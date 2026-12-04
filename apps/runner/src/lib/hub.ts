import { io, type Socket } from "socket.io-client";
import { getApiBaseUrl } from "./config";

// Staff live channel of the sazonv2 backend (socket.io, default namespace),
// joined to the branch room. Events are the back office's own: any change to
// tickets, orders or table requests means "the queue may have changed".
export const BRANCH_EVENTS = [
  "kot.created",
  "kot.updated",
  "order.created",
  "order.updated",
  "order.deleted",
  "table.request",
  "table.updated"
] as const;

export function createStaffSocket(token: string, branchId: string): Socket {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) throw new Error("No hay un servidor configurado");

  return io(baseUrl, {
    auth: { token },
    query: { branchId },
    // React Native has no cookies to send; websocket avoids long-polling.
    transports: ["websocket"],
    autoConnect: false
  });
}

export type StaffSocketHandlers = {
  onChange(event: string): void;
  onNotification(payload: { title?: string; body?: string; type?: string }): void;
  onConnect(): void;
  onDisconnect(): void;
};

export function bindStaffSocket(socket: Socket, handlers: StaffSocketHandlers) {
  const listeners = BRANCH_EVENTS.map((event) => {
    const listener = () => handlers.onChange(event);
    socket.on(event, listener);
    return [event, listener] as const;
  });
  socket.on("notification.created", handlers.onNotification);
  socket.on("connect", handlers.onConnect);
  socket.on("disconnect", handlers.onDisconnect);
  socket.on("connect_error", handlers.onDisconnect);

  return () => {
    for (const [event, listener] of listeners) socket.off(event, listener);
    socket.off("notification.created", handlers.onNotification);
    socket.off("connect", handlers.onConnect);
    socket.off("disconnect", handlers.onDisconnect);
    socket.off("connect_error", handlers.onDisconnect);
  };
}
