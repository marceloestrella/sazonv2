import { ApiError } from "@/lib/api";
import { DICTIONARIES } from "@/lib/i18n/dictionaries";
import { getCurrentLocale, tGlobal } from "@/lib/i18n/context";

/** Resolve a backend error code in the active locale, preserving legacy messages as fallback. */
export function apiErrorMessage(error: unknown, fallbackKey?: string): string {
  if (error instanceof ApiError) {
    const key = error.code ? `errors.${error.code}` : "";
    if (key && (Object.prototype.hasOwnProperty.call(DICTIONARIES[getCurrentLocale()], key) || Object.prototype.hasOwnProperty.call(DICTIONARIES.en, key))) {
      return tGlobal(key, localizeParams(error.params));
    }
    if (error.message) return error.message;
  }
  return fallbackKey ? tGlobal(fallbackKey) : error instanceof Error ? error.message : "";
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
