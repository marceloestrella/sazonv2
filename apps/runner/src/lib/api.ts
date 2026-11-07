import { getApiBaseUrl } from "./config";
import type {
  LoginResponse,
  QueueActionResponse,
  QueueItemDto,
  CollectResponse,
  CollectQueueItemRequest,
  RunnerTableDto,
  StaffMeResponse,
  TableSessionDetailDto
} from "../types/api";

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

async function request<T>(path: string, options: RequestOptions & { method?: string } = {}) {
  const response = await fetch(`${getApiBaseUrl().replace(/\/$/, "")}${path}`, {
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
    throw new ApiError(`Request failed: ${response.status}`, response.status, code);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  login(username: string, password: string) {
    return request<LoginResponse>("/api/auth/login", {
      method: "POST",
      body: { username, password }
    });
  },
  me(token: string) {
    return request<StaffMeResponse>("/api/auth/me", { token });
  },
  getQueue(token: string) {
    return request<QueueItemDto[]>("/api/runner/queue", { token });
  },
  advanceQueueItem(token: string, id: number, expectedStatus: string) {
    return request<QueueActionResponse>(`/api/runner/queue/${id}/advance`, {
      method: "POST",
      token,
      body: { expectedStatus }
    });
  },
  resolveQueueItem(token: string, id: number) {
    return request<QueueActionResponse>(`/api/runner/queue/${id}/resolve`, {
      method: "POST",
      token
    });
  },
  getTables(token: string) {
    return request<RunnerTableDto[]>("/api/runner/tables", { token });
  },
  getTableDetail(token: string, tableId: number) {
    return request<TableSessionDetailDto>(`/api/runner/tables/${tableId}/detail`, { token });
  },
  collectQueueItem(token: string, id: number, detailsVersion: string) {
    return request<CollectResponse>(`/api/runner/queue/${id}/collect`, {
      method: "POST",
      token,
      body: { detailsVersion } satisfies CollectQueueItemRequest
    });
  },
};

export { ApiError };
