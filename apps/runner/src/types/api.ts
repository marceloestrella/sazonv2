export type StaffPermissionsDto = {
  canCollectCash: boolean;
  canManageStaff: boolean;
  canCloseTill: boolean;
  canTakePayments: boolean;
};

export type StaffDto = {
  id: string;
  username: string;
  displayName: string;
  role: string;
  zoneId: string | null;
  permissions: StaffPermissionsDto;
  status: string;
};

export type ShiftDto = {
  id: string;
  name: string;
  status: string;
  openedAt: string;
  closedAt: string | null;
};

export type LoginResponse = {
  token: string;
  expiresAt: string;
  staff: StaffDto;
};

export type StaffMeResponse = {
  staff: StaffDto;
  activeShift: ShiftDto | null;
};

export type GuestShare = {
  name: string;
  color: string;
  subtotalCents: number;
};

export type BillRequestDetails = {
  payerName: string;
  guestNames: string[];
  method: "cash" | "card";
  tipPercent: number;
  subtotalCents: number;
  tipCents: number;
  totalCents: number;
  shares: GuestShare[];
  version: string | null;
};

export type CartItemDto = {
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
};

export type QueueItemDto = {
  // kot id (food ready to take over) or table request id (call / bill)
  id: string;
  tableSessionId: string | null;
  roundId: number | null;
  tableId: string;
  tableNumber: string;
  zoneId: string | null;
  kind: string;
  status: string;
  reason: string;
  guestName: string;
  createdAt: string;
  waitSeconds: number;
  isLate: boolean;
  stage: string;
  stageStartedAt: string;
  stageSeconds: number;
  stage1Seconds: number | null;
  acknowledgedAt: string | null;
  bill: BillRequestDetails | null;
  items: CartItemDto[];
  // Cuentas parciales: "Mesa 6 · cuenta 1 de 2: Claudio + Ana $680" y el total de la mesa de referencia.
  billIndex?: number | null;
  billCount?: number | null;
  tableTotalCents?: number | null;
  billLabel?: string | null;
};

export type TableRequestDto = {
  id: string;
  kind: string;
  reason: string;
  guestName: string;
  createdAt: string;
  status: string;
  bill: BillRequestDetails | null;
};

export type QueueActionResponse = {
  item: QueueItemDto;
};

export type RunnerTableDto = {
  tableId: string;
  tableNumber: string;
  zoneId: string | null;
  tableSessionId: string | null;
  status: string;
  outstandingCents: number;
  guestCount: number;
};

export type GuestDto = {
  id: number;
  name: string;
  color: string;
};

export type RoundDto = {
  id: number;
  items: CartItemDto[];
  time: string;
  who: string;
};

export type PaymentDto = {
  id: string;
  tableSessionId: string | null;
  shiftId: string | null;
  staffId: string | null;
  method: string;
  subtotalCents: number;
  tipPercent: number;
  tipCents: number;
  totalCents: number;
  cashReceivedCents: number;
  changeCents: number;
  guestNames: string[];
  createdAt: string;
};

export type TableSessionDetailDto = {
  tableSessionId: string | null;
  tableId: string;
  tableNumber: string;
  status: string;
  outstandingCents: number;
  guests: GuestDto[];
  rounds: RoundDto[];
  payments: PaymentDto[];
  requests: TableRequestDto[];
};

export type CollectResponse = {
  item: QueueItemDto;
};

export type CollectQueueItemRequest = {
  version: string;
};

export type RegisterPaymentResponse = {
  payment: PaymentDto;
  tableId: string;
  outstandingCents: number;
  tableSessionStatus: string;
};

export type StaffAlert = {
  type: "late_queue" | "pending_cash" | string;
  count?: number;
  amountCents?: number;
  createdAt: string;
};

export type TableStatusChangedEvent = {
  tableId?: string;
  tableSessionId: string | null;
  outstandingCents: number;
  status: string;
};
