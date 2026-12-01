"use client";

import {
  Banknote,
  Building2,
  CreditCard,
  Gift,
  QrCode,
  Undo2,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";

const META: Record<string, { key: string; Icon: LucideIcon }> = {
  CASH: { key: "cash", Icon: Banknote },
  CARD: { key: "card", Icon: CreditCard },
  UPI: { key: "upi", Icon: QrCode },
  WALLET: { key: "wallet", Icon: Wallet },
  BANK_TRANSFER: { key: "bank", Icon: Building2 },
  GIFT_CARD: { key: "giftCard", Icon: Gift },
  STORE_CREDIT: { key: "storeCredit", Icon: Undo2 },
  OTHER: { key: "other", Icon: Wallet },
};

/** Localized label for a PaymentMethod enum value; unknown values are shown as given. */
export function paymentMethodLabel(t: (key: string) => string, method: string): string {
  const meta = META[method];
  return meta ? t(`pos.paymentMethods.${meta.key}`) : method;
}

// One-tap payment method picker (replaces the dropdowns): big icon buttons
// that are quick to hit on a touch screen and show every choice at once.
export function PaymentMethodButtons<T extends string>({
  methods,
  value,
  onChange,
  label,
}: {
  methods: readonly T[];
  value: T;
  onChange: (m: T) => void;
  label?: string;
}) {
  const { t } = useI18n();
  const defaultLabel = t("pos.paymentMethods.label");
  return (
    <div
      className={cn("grid gap-2", methods.length > 4 ? "grid-cols-3" : "grid-cols-4")}
      role="radiogroup"
      aria-label={label ?? defaultLabel}
    >
      {methods.map((m) => {
        const meta = META[m];
        const text = meta ? t(`pos.paymentMethods.${meta.key}`) : m;
        const Icon = meta?.Icon ?? Wallet;
        const active = value === m;
        return (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(m)}
            className={cn(
              "flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-medium transition-colors",
              active
                ? "border-primary bg-primary/10 text-foreground shadow-sm"
                : "border-border text-muted-foreground hover:bg-secondary hover:text-foreground",
            )}
          >
            <Icon className="h-[18px] w-[18px]" />
            {text}
          </button>
        );
      })}
    </div>
  );
}
