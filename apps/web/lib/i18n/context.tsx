"use client";

// How to translate a screen:
// - Name keys <area>.<screen>.<thing>; add English to en/<area>.json and Mexican Spanish to es/<area>.json.
// - In client components use const { t } = useI18n(); use tGlobal elsewhere.
// - Interpolate with {vars}; use separate .one/.other keys for plurals.
// - Use Mexican Spanish: Agregar, Órdenes, Reportes, Reservaciones, mesero,
//   celular, computadora, ustedes, and "el menú" (no vosotros).

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { DEFAULT_LOCALE, isLocale, type Locale } from "./locales";
import { DICTIONARIES } from "./dictionaries";
const STORAGE_KEY = "nodedr-locale";
let currentLocale: Locale = DEFAULT_LOCALE;

export function translate(locale: Locale, key: string, vars?: Record<string, string | number>): string {
  return interpolate(DICTIONARIES[locale][key] ?? DICTIONARIES[DEFAULT_LOCALE][key] ?? DICTIONARIES.en[key] ?? key, vars);
}

export function tGlobal(key: string, vars?: Record<string, string | number>): string {
  return translate(currentLocale, key, vars);
}

export function getCurrentLocale(): Locale {
  return currentLocale;
}

function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return Object.entries(vars).reduce((out, [name, value]) => out.replaceAll(`{${name}}`, String(value)), template);
}

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({
  children,
  fixedLocale,
}: {
  children: React.ReactNode;
  /**
   * Pins the starting language and never reads or writes the saved choice or
   * the browser language — for a shared public screen (the kiosk), where one
   * customer's language pick must not leak into the staff UI or stick for the
   * next customer.
   */
  fixedLocale?: Locale;
}) {
  // Starts at the fixed default on both server and first client render
  // (so hydration matches), then swaps to the saved/browser locale right
  // after mount — the same pattern the QR page already uses for
  // sessionStorage reads.
  const [locale, setLocaleState] = useState<Locale>(fixedLocale ?? DEFAULT_LOCALE);

  useEffect(() => { currentLocale = locale; }, [locale]);

  useEffect(() => {
    if (fixedLocale) return;
    const saved = localStorage.getItem(STORAGE_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLocaleState(isLocale(saved) ? saved : DEFAULT_LOCALE);
  }, [fixedLocale]);

  const setLocale = useCallback(
    (next: Locale) => {
      if (!fixedLocale) localStorage.setItem(STORAGE_KEY, next);
      currentLocale = next;
      setLocaleState(next);
    },
    [fixedLocale],
  );

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => {
      return translate(locale, key, vars);
    },
    [locale],
  );

  const value = useMemo(() => ({ locale, setLocale, t }), [locale, setLocale, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within I18nProvider");
  return ctx;
}

export { LOCALES, LOCALE_LABELS } from "./locales";
export type { Locale } from "./locales";
