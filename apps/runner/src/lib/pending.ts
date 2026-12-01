import type { QueueItemDto } from "../types/api";

export type PendingType = "pos" | "bill" | "service" | "deliver";

export function pendingType(item: QueueItemDto): PendingType {
  if (item.kind === "bill") return "bill";
  if (item.kind === "call") return "service";
  return item.status === "open" ? "pos" : "deliver";
}

export function isTableSide(item: QueueItemDto) {
  return item.kind !== "kitchen" || item.status === "open";
}

export function isLate(item: QueueItemDto, now = Date.now()) {
  return isTableSide(item) && now - new Date(item.createdAt).getTime() >= 300_000;
}

export function actionTitle(item: QueueItemDto) {
  const titles: Record<PendingType, string> = {
    pos: "Capturar en POS",
    bill: "Cobrar cuenta",
    service: "Atender servicio",
    deliver: "Llevar a mesa"
  };
  return titles[pendingType(item)];
}

export function buttonLabel(item: QueueItemDto) {
  const labels: Record<PendingType, string> = {
    pos: "Capturado en POS",
    bill: "Cobrar",
    service: "Atendido",
    deliver: "Entregado en mesa"
  };
  return labels[pendingType(item)];
}

export function sortPending(items: QueueItemDto[], now = Date.now()) {
  return [...items].sort((a, b) => {
    const lateOrder = Number(isLate(b, now)) - Number(isLate(a, now));
    if (lateOrder !== 0) return lateOrder;
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });
}
