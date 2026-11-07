import type { TableSessionDetailDto } from "../types/api";
import { formatMoney } from "./money";

const methodLabel = (method: string) => method === "cash" ? "Efectivo" : "Tarjeta";

export type HistoryEntry = {
  id: string;
  at: string;
  guest: string;
  guests: string[];
  label: string;
  status: string;
  detail: string;
};

// The API sends round times as "HH:mm" in UTC (the latest one at or before now).
function roundTimestamp(time: string) {
  const now = new Date();
  const timestamp = new Date(now);
  const [hour = "0", minute = "0"] = time.split(":");
  timestamp.setUTCHours(Number(hour), Number(minute), 0, 0);
  if (timestamp.getTime() > now.getTime()) timestamp.setUTCDate(timestamp.getUTCDate() - 1);
  return timestamp.toISOString();
}

export function tableHistory(detail: TableSessionDetailDto): HistoryEntry[] {
  const entries: HistoryEntry[] = [];
  for (const round of detail.rounds) {
    entries.push({
      id: `round-${round.id}`,
      at: roundTimestamp(round.time),
      guest: round.who,
      guests: [round.who],
      label: "Pedido",
      status: "",
      detail: round.items.map((item) => `${item.qty}× ${item.name}`).join(", ")
    });
  }
  for (const request of detail.requests ?? []) {
    // A collected bill already shows up as its payment below.
    if (request.kind === "bill" && request.status === "resolved") continue;
    const status = request.status === "cancelled"
      ? "Cancelado"
      : request.status === "resolved" ? "Atendido" : "Pendiente";
    const guests = request.bill?.guestNames ?? [request.guestName];
    const requestDetail = request.bill
      ? `${request.bill.guestNames.join(", ")} · ${methodLabel(request.bill.method)} · ${formatMoney(request.bill.totalCents)}`
      : request.reason;
    entries.push({
      id: `request-${request.id}`,
      at: request.createdAt,
      guest: guests.join(", "),
      guests,
      label: request.kind === "bill" ? "Cobro" : "Servicio",
      status,
      detail: requestDetail
    });
  }
  for (const payment of detail.payments) {
    entries.push({
      id: `payment-${payment.id}`,
      at: payment.createdAt,
      guest: payment.guestNames.join(", ") || "Mesa",
      guests: payment.guestNames,
      label: "Cobro",
      status: "Cobrado",
      detail: `${methodLabel(payment.method)} · ${formatMoney(payment.totalCents)}`
    });
  }
  return entries.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}
