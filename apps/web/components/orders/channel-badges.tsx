"use client";

import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

// Online = guest ordered via website/QR; Offline = entered by staff.
export function ChannelBadge({ channel }: { channel: "STAFF" | "ONLINE" }) {
  const { t } = useI18n();
  const online = channel === "ONLINE";
  return (
    <Badge
      variant="secondary"
      className={cn(
        "font-normal",
        online ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground",
      )}
    >
      {online ? t("ui.channel.online") : t("ui.channel.offline")}
    </Badge>
  );
}

const ORDER_TYPES = new Set(["DINE_IN", "TAKEAWAY", "DELIVERY", "DRIVE_THRU", "QR_ORDER", "KIOSK", "PHONE"]);

/** Localized label for an OrderType enum value; unknown values are shown readably as given. */
export function orderTypeLabel(t: (key: string) => string, type: string): string {
  return ORDER_TYPES.has(type) ? t(`ui.orderType.${type}`) : type.replace("_", " ");
}

export function TypeBadge({ type }: { type: string }) {
  const { t } = useI18n();
  return (
    <Badge variant="secondary" className="font-normal">
      {orderTypeLabel(t, type)}
    </Badge>
  );
}
