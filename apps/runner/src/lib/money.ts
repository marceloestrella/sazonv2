export function formatMoney(cents: number) {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  }).format(cents / 100);
}

export function pesosToCents(value: string) {
  const normalized = value.replace(/[^\d.]/g, "");
  if (!normalized) return 0;
  return Math.round(Number(normalized) * 100);
}

export function centsToPesosInput(cents: number) {
  return cents ? String(cents / 100) : "";
}
