import { getApiBaseUrl, getConfiguredBranchId } from "./config";
import type {
  DinerBillDetails,
  RunnerQueueItem,
  RunnerTable,
  RunnerTableDetail,
  SessionUser
} from "@nodedr-restaurant/types";
import type {
  BillRequestDetails,
  CollectResponse,
  LoginResponse,
  QueueActionResponse,
  QueueItemDto,
  RunnerTableDto,
  StaffDto,
  StaffMeResponse,
  TableSessionDetailDto
} from "../types/api";

// The sazonv2 backend's runner API (/api/v1/runner) and token login, mapped
// onto the shapes the screens already use (money in cents, staff flags).

type RequestOptions = {
  token?: string | null;
  body?: unknown;
};

class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string
  ) {
    super(message);
  }
}

// The backend answers a stale action with these codes; the screens know the
// Sazón names for them.
const CODE_ALIASES: Record<string, string> = {
  already_resolved: "already_paid"
};

async function request<T>(path: string, options: RequestOptions & { method?: string } = {}) {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) throw new Error("No hay un servidor configurado");

  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? "GET",
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  if (!response.ok) {
    let code: string | undefined;
    try {
      code = ((await response.json()) as { code?: string }).code;
    } catch {
      // Error responses may have no JSON body.
    }
    throw new ApiError(
      `Request failed: ${response.status}`,
      response.status,
      code ? CODE_ALIASES[code] ?? code : undefined
    );
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

// --- Branch ----------------------------------------------------------------

let branchId: string | null = getConfiguredBranchId();

/** The branch this runner works in: EXPO_PUBLIC_BRANCH_ID, else the first one. */
export async function ensureBranch(token: string): Promise<string> {
  if (branchId) return branchId;
  const branches = await request<{ id: string }[]>("/api/v1/branches", { token });
  if (branches.length === 0) throw new ApiError("No branch", 403);
  branchId = branches[0].id;
  return branchId;
}

export function currentBranchId() {
  return branchId;
}

export function resetBranch() {
  branchId = getConfiguredBranchId();
}

async function runner<T>(token: string, path: string, init: { method?: string; body?: unknown } = {}) {
  const branch = await ensureBranch(token);
  const sep = path.includes("?") ? "&" : "?";
  return request<T>(`/api/v1/runner${path}${sep}branchId=${encodeURIComponent(branch)}`, {
    token,
    ...init
  });
}

// --- Mapping ---------------------------------------------------------------

const cents = (amount: number) => Math.round(amount * 100);

function toStaff(user: SessionUser): StaffDto {
  const can = (key: string) => user.permissions.includes(key as never);
  return {
    id: user.id,
    username: user.name,
    displayName: user.name,
    role: user.roleName,
    zoneId: null,
    permissions: {
      canCollectCash: can("bills.print"),
      canManageStaff: can("users.manage"),
      canCloseTill: can("reports.access"),
      canTakePayments: can("bills.print")
    },
    status: "active"
  };
}

function toBill(bill: DinerBillDetails | null): BillRequestDetails | null {
  if (!bill) return null;
  return {
    payerName: bill.payerName,
    guestNames: bill.guestNames,
    method: bill.method,
    tipPercent: bill.tipPercent,
    subtotalCents: cents(bill.subtotal),
    tipCents: cents(bill.tip),
    totalCents: cents(bill.total),
    shares: bill.shares.map((s) => ({ name: s.name, color: s.color, subtotalCents: cents(s.subtotal) })),
    version: bill.version
  };
}

function toQueueItem(item: RunnerQueueItem): QueueItemDto {
  const started = new Date(item.stageStartedAt).getTime();
  return {
    id: item.id,
    tableSessionId: item.orderId,
    roundId: item.roundId,
    tableId: item.tableId,
    tableNumber: item.tableNumber,
    zoneId: null,
    kind: item.kind,
    // Food in the queue is already cooked: the runner's job is to take it over.
    status: item.kind === "kitchen" ? "ready" : item.status,
    reason: item.reason,
    guestName: item.guestName,
    createdAt: item.createdAt,
    waitSeconds: item.waitSeconds,
    isLate: false,
    stage: item.kind === "kitchen" ? "kitchen" : "response",
    stageStartedAt: item.stageStartedAt,
    stageSeconds: Math.max(0, Math.round((Date.now() - started) / 1000)),
    stage1Seconds: null,
    acknowledgedAt: null,
    bill: toBill(item.bill),
    items: item.items ?? [],
    billLabel: item.kind === "bill" && item.bill
      ? `${item.tableName} · ${item.bill.guestNames.join(" + ")}`
      : null
  };
}

function tableStatus(table: RunnerTable) {
  if (table.status === "free") return "available";
  return table.status;
}

function toTable(table: RunnerTable): RunnerTableDto {
  return {
    tableId: table.tableId,
    tableNumber: table.tableNumber,
    zoneId: null,
    tableSessionId: table.orderId,
    status: tableStatus(table),
    outstandingCents: cents(table.outstanding),
    guestCount: table.guestCount
  };
}

function toDetail(detail: RunnerTableDetail): TableSessionDetailDto {
  return {
    tableSessionId: detail.orderId,
    tableId: detail.tableId,
    tableNumber: detail.tableNumber,
    status: tableStatus(detail),
    outstandingCents: cents(detail.outstanding),
    guests: detail.guests,
    rounds: detail.rounds,
    payments: detail.payments.map((p) => ({
      id: p.id,
      tableSessionId: detail.orderId,
      shiftId: null,
      staffId: null,
      method: p.method.toLowerCase(),
      subtotalCents: cents(p.amount),
      tipPercent: 0,
      tipCents: 0,
      totalCents: cents(p.amount),
      cashReceivedCents: 0,
      changeCents: 0,
      guestNames: p.guestNames,
      createdAt: p.createdAt
    })),
    requests: detail.requests.map((r) => ({
      id: r.id,
      kind: r.kind,
      reason: r.reason,
      guestName: r.guestName,
      createdAt: r.createdAt,
      status: r.status,
      bill: toBill(r.bill)
    }))
  };
}

// --- Calls -----------------------------------------------------------------

export const api = {
  async login(email: string, password: string): Promise<LoginResponse> {
    resetBranch();
    const res = await request<{ token: string; expiresAt: string | null; user: SessionUser }>(
      "/api/v1/auth/token",
      { method: "POST", body: { email, password } }
    );
    return { token: res.token, expiresAt: res.expiresAt ?? "", staff: toStaff(res.user) };
  },
  async me(token: string): Promise<StaffMeResponse> {
    const user = await request<SessionUser>("/api/v1/auth/me", { token });
    // sazonv2 has no runner shifts: cash is closed from the back office.
    return { staff: toStaff(user), activeShift: null };
  },
  async getQueue(token: string): Promise<QueueItemDto[]> {
    return (await runner<RunnerQueueItem[]>(token, "/queue")).map(toQueueItem);
  },
  /** Food taken to the table: marks the kitchen ticket served. */
  async advanceQueueItem(token: string, id: string, _expectedStatus: string): Promise<QueueActionResponse> {
    await runner<unknown>(token, `/kots/${encodeURIComponent(id)}/served`, { method: "POST" });
    return { item: { ...placeholder(id), kind: "kitchen", status: "resolved" } };
  },
  async resolveQueueItem(token: string, id: string): Promise<QueueActionResponse> {
    await runner<unknown>(token, `/requests/${encodeURIComponent(id)}/resolve`, { method: "POST" });
    return { item: { ...placeholder(id), status: "resolved" } };
  },
  async getTables(token: string): Promise<RunnerTableDto[]> {
    return (await runner<RunnerTable[]>(token, "/tables")).map(toTable);
  },
  async getTableDetail(token: string, tableId: string): Promise<TableSessionDetailDto> {
    return toDetail(await runner<RunnerTableDetail>(token, `/tables/${encodeURIComponent(tableId)}`));
  },
  async collectQueueItem(token: string, id: string, version: string): Promise<CollectResponse> {
    await runner<unknown>(token, `/requests/${encodeURIComponent(id)}/collect`, {
      method: "POST",
      body: { version }
    });
    return { item: { ...placeholder(id), kind: "bill", status: "resolved" } };
  }
};

// The queue item an action finished: only id and status matter to the store,
// which drops resolved items.
function placeholder(id: string): QueueItemDto {
  return {
    id,
    tableSessionId: null,
    roundId: null,
    tableId: "",
    tableNumber: "",
    zoneId: null,
    kind: "call",
    status: "resolved",
    reason: "",
    guestName: "",
    createdAt: new Date().toISOString(),
    waitSeconds: 0,
    isLate: false,
    stage: "response",
    stageStartedAt: new Date().toISOString(),
    stageSeconds: 0,
    stage1Seconds: null,
    acknowledgedAt: null,
    bill: null,
    items: []
  };
}

export { ApiError };
