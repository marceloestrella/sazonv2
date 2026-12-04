let serverUrl: string | null = null;

export function normalizeServerUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;

  try {
    const parsed = new URL(value);
    if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || !parsed.hostname) {
      return null;
    }
    return value.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

export function setApiBaseUrl(url: string | null) {
  serverUrl = url ? normalizeServerUrl(url) : null;
}

export function getApiBaseUrl(): string | null {
  return serverUrl ?? normalizeServerUrl(process.env.EXPO_PUBLIC_API_URL ?? "");
}

/** Pins the runner to one branch; otherwise the user's first branch is used. */
export function getConfiguredBranchId(): string | null {
  return process.env.EXPO_PUBLIC_BRANCH_ID || null;
}
