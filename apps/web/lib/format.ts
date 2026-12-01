let defaultCurrency = "INR";
let defaultLocale = "en-IN";
const listeners = new Set<() => void>();

export function setDefaultCurrency(currency: string, locale: string) {
  if (defaultCurrency === currency && defaultLocale === locale) return;
  defaultCurrency = currency;
  defaultLocale = locale;
  listeners.forEach((listener) => listener());
}

export function getDefaultLocale() {
  return defaultLocale;
}

export function getDefaultCurrency() {
  return defaultCurrency;
}

export function subscribeToFormatDefaults(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function formatCurrency(
  value: number | string,
  currency = defaultCurrency,
  locale = defaultLocale,
): string {
  const amount = typeof value === "string" ? Number(value) : value;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}
