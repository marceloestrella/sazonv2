import { z } from "zod";

// Guest table app (apps/diner) and runner app (apps/runner) contract.
// A table is always addressed by its opaque QR token, never by its id.

// --- Guest -> server -------------------------------------------------------

export const dinerJoinSchema = z.object({
  name: z.string().trim().min(1).max(40),
  color: z.string().trim().min(1).max(40),
  guestId: z.number().int().positive().nullish(),
});
export type DinerJoinDto = z.infer<typeof dinerJoinSchema>;

// One line of the shared cart, as the guest app shows it. Money fields are
// only for display: the server prices every line again from the menu.
export const dinerCartItemSchema = z.object({
  dishId: z.string().min(1).max(64),
  name: z.string().max(200),
  tone: z.string().max(40).default(""),
  qty: z.number().int().positive().max(50),
  unitPrice: z.number().nonnegative(),
  lineTotal: z.number().nonnegative(),
  options: z.array(z.string().max(120)).max(30).default([]),
  removals: z.array(z.string().max(120)).max(30).default([]),
  notes: z.string().max(300).default(""),
  who: z.string().trim().min(1).max(40),
  whoColor: z.string().max(40).default(""),
  // The modifiers behind `options`, used for pricing and the kitchen ticket.
  modifierIds: z.array(z.string().max(64)).max(30).default([]),
});
export type DinerCartItemDto = z.infer<typeof dinerCartItemSchema>;

export const dinerSendOrderSchema = z
  .object({
    items: z.array(dinerCartItemSchema).max(50),
    who: z.string().trim().min(1).max(40),
    // Same key for every retry of the same send, so a dropped connection never
    // turns into a second round.
    requestId: z.string().min(8).max(64).optional(),
    keys: z.array(z.string().min(1).max(500)).max(50).optional(),
  })
  .refine((dto) => dto.keys !== undefined || dto.items.length > 0, {
    message: "items must not be empty without keys",
  });
export type DinerSendOrderDto = z.infer<typeof dinerSendOrderSchema>;

export const dinerPaymentMethodSchema = z.enum(["cash", "card"]);
export type DinerPaymentMethod = z.infer<typeof dinerPaymentMethodSchema>;

export const dinerPaymentRequestSchema = z.object({
  guestNames: z.array(z.string().trim().min(1).max(40)).min(1).max(30),
  method: dinerPaymentMethodSchema,
  tipPercent: z.number().int().min(0).max(100),
});
export type DinerPaymentRequestDto = z.infer<typeof dinerPaymentRequestSchema>;

// --- Server -> guest -------------------------------------------------------

export interface DinerModifierOption {
  id: string;
  label: string;
  price: number;
}

export interface DinerModifierGroup {
  id: string;
  label: string;
  type: "radio" | "check";
  required: boolean;
  options: DinerModifierOption[];
}

export interface DinerDish {
  id: string;
  name: string;
  description: string;
  price: number;
  categoryId: string;
  tone: string;
  tags: string[];
  mods: DinerModifierGroup[];
  remove: string[];
  image: string | null;
  menuGroup: "comida" | "bebida";
  subcategory: string | null;
  availableFrom: string | null;
  availableTo: string | null;
  adultsOnly: boolean;
}

export interface DinerCategory {
  id: string;
  label: string;
  emoji: string | null;
  menuGroup: "comida" | "bebida";
}

export interface DinerMenu {
  branchName: string;
  currency: string;
  categories: DinerCategory[];
  dishes: DinerDish[];
  featured: string[];
  popularDrinks: string[];
}

export interface DinerWifiDto {
  ssid: string;
  password: string;
}

export interface DinerTable {
  tableId: string; // the QR token
  number: string;
  name: string;
  branchName: string;
}

export interface DinerGuest {
  id: number;
  name: string;
  color: string;
}

export interface DinerJoinResult {
  guestId: number;
  tableId: string;
  created: boolean;
}

export interface DinerSessionState {
  tableId: string;
  guests: DinerGuest[];
  paidGuestNames: string[];
  wholeTablePaid: boolean;
}

export interface DinerRoundItem {
  dishId: string;
  name: string;
  tone: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  options: string[];
  removals: string[];
  notes: string;
  who: string;
  whoColor: string;
}

export interface DinerRound {
  id: number;
  items: DinerRoundItem[];
  time: string; // HH:mm in the branch's timezone
  who: string;
}

// Per round: open = sent, acknowledged = the kitchen has it,
// on_the_way = ready to be brought over, resolved = at the table.
export type DinerTrackingStatus =
  "open" | "acknowledged" | "on_the_way" | "resolved" | "cancelled";

export interface DinerOrderTracking {
  eventId: number;
  roundId: number | null;
  status: DinerTrackingStatus;
  createdAt: string;
  updatedAt: string | null;
}

export interface DinerServiceRequest {
  eventId: string;
  kind: "call" | "bill";
  reason: string;
  guestName: string;
  status: "open" | "resolved";
  createdAt: string;
  guestNames: string[] | null;
  method: DinerPaymentMethod | null;
  tipPercent: number | null;
}

export interface DinerPaymentRegistered {
  tableId: string;
  payerName: string | null;
  payment: { guestNames: string[] };
  outstanding: number;
  tableSessionStatus: "consuming" | "settled";
}

// --- Runner app ------------------------------------------------------------

export interface GuestShare {
  name: string;
  color: string;
  subtotal: number;
}

// What a bill request asks the runner to collect. `version` changes whenever
// the figures do, so a runner never charges a stale amount.
export interface DinerBillDetails {
  payerName: string;
  guestNames: string[];
  method: DinerPaymentMethod;
  tipPercent: number;
  subtotal: number;
  tip: number;
  total: number;
  shares: GuestShare[];
  version: string;
}

export type RunnerQueueKind = "kitchen" | "call" | "bill";

export interface RunnerQueueItem {
  id: string; // kot id (kitchen) or table request id (call / bill)
  kind: RunnerQueueKind;
  status: string;
  tableId: string;
  tableNumber: string;
  tableName: string;
  floorName: string | null;
  orderId: string | null;
  orderNumber: string | null;
  roundId: number | null;
  reason: string;
  guestName: string;
  createdAt: string;
  // When the current wait started: ready time for food, request time for calls.
  stageStartedAt: string;
  waitSeconds: number;
  items: DinerRoundItem[] | null;
  bill: DinerBillDetails | null;
}

export interface RunnerTable {
  tableId: string;
  tableNumber: string;
  tableName: string;
  floorName: string | null;
  status: "free" | "consuming" | "settled";
  orderId: string | null;
  orderNumber: string | null;
  outstanding: number;
  guestCount: number;
  openRequests: number;
}

export interface RunnerPayment {
  id: string;
  method: string;
  amount: number;
  createdAt: string;
  guestNames: string[];
}

export interface RunnerTableDetail extends RunnerTable {
  guests: DinerGuest[];
  rounds: DinerRound[];
  payments: RunnerPayment[];
  requests: RunnerQueueItem[];
  total: number;
  paid: number;
}

export const runnerCollectSchema = z.object({
  version: z.string().min(1).max(64),
  // Cash handed over, when more than the total (change is given back).
  tendered: z.number().positive().optional(),
});
export type RunnerCollectDto = z.infer<typeof runnerCollectSchema>;
