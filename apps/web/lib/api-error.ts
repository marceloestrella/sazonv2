import { ApiError } from "@/lib/api";
import { DICTIONARIES } from "@/lib/i18n/dictionaries";
import { getCurrentLocale, tGlobal } from "@/lib/i18n/context";

/** Resolve a backend error code in the active locale, preserving legacy messages as fallback. */
export function apiErrorMessage(error: unknown, fallbackKey?: string): string {
  if (error instanceof ApiError) {
    const translated = codeMessage(error.code, error.params);
    if (translated) return translated;
    if (error.message) return error.message;
  }
  return fallbackKey ? tGlobal(fallbackKey) : error instanceof Error ? error.message : "";
}

/** Translate a `{ code, params, message }` shape (an error body or a result object) in the active locale, falling back to its message. */
export function localizedBackendMessage(body: { code?: unknown; params?: unknown; message?: unknown } | null | undefined): string {
  if (!body) return "";
  const translated = typeof body.code === "string" ? codeMessage(body.code, body.params) : "";
  if (translated) return translated;
  return typeof body.message === "string" ? body.message : "";
}

function codeMessage(code: string | undefined, params: unknown): string {
  const key = code ? `errors.${code}` : "";
  if (key && (Object.prototype.hasOwnProperty.call(DICTIONARIES[getCurrentLocale()], key) || Object.prototype.hasOwnProperty.call(DICTIONARIES.en, key))) {
    return tGlobal(key, localizeParams(params));
  }
  return "";
}

/** Translate enum-like string params (e.g. a ticket status) via `errors.values.<value>` when present. */
function localizeParams(params: unknown): Record<string, string | number> | undefined {
  if (!params || typeof params !== "object") return undefined;
  const out: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(params as Record<string, string | number>)) {
    const key = typeof value === "string" ? `errors.values.${value}` : "";
    out[name] = key && Object.prototype.hasOwnProperty.call(DICTIONARIES.en, key) ? tGlobal(key) : value;
  }
  return out;
}
