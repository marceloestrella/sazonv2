"use client";

import type { ReservationStatusDto } from "@nodedr-restaurant/types";
import { Check, X, Users } from "lucide-react";
import { useState } from "react";
import { AddReservationDialog } from "@/components/reservations/add-reservation-dialog";
import { ChannelBadge } from "@/components/orders/channel-badges";
import { ReservationManageDialog } from "@/components/reservations/reservation-manage-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useBranch } from "@/hooks/use-branch";
import { useReservations, useUpdateReservationStatus, type Reservation } from "@/hooks/use-reservations";
import { useFloors } from "@/hooks/use-tables";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";

const STATUS_STYLES: Record<ReservationStatusDto, string> = {
  RESERVED: "bg-secondary text-muted-foreground",
  CONFIRMED: "bg-primary/10 text-primary",
  ARRIVED: "bg-success/10 text-success",
  COMPLETED: "bg-muted text-muted-foreground",
  CANCELLED: "bg-destructive/10 text-destructive",
  NO_SHOW: "bg-destructive/10 text-destructive",
};

const STATUS_FLOW: ReservationStatusDto[] = [
  "RESERVED",
  "CONFIRMED",
  "ARRIVED",
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
];

export default function ReservationsPage() {
  const { t } = useI18n();
  const { branchId } = useBranch();
  const { data: reservations, isLoading } = useReservations(branchId);
  const { data: floors } = useFloors(branchId);
  const tables = floors?.flatMap((f) => f.tables) ?? [];
  const updateStatus = useUpdateReservationStatus(branchId);
  const [selected, setSelected] = useState<Reservation | null>(null);
  const [channel, setChannel] = useState<"all" | "ONLINE" | "STAFF">("all");
  const visible = reservations?.filter((r) => channel === "all" || r.channel === channel);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[32px] font-semibold tracking-tight text-foreground">
            {t("reservations.page.title")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("reservations.page.subtitle")}</p>
        </div>
        <AddReservationDialog branchId={branchId} tables={tables} />
      </div>

      <ReservationManageDialog
        branchId={branchId}
        reservation={selected}
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}
      />

      <div className="flex flex-wrap gap-2">
        {(
          [
            ["all", t("reservations.page.channel.all")],
            ["ONLINE", t("reservations.page.channel.online")],
            ["STAFF", t("reservations.page.channel.staff")],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setChannel(key)}
            className={cn(
              "rounded-full border px-3.5 py-1 text-xs transition-colors",
              channel === key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:bg-secondary",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <Card className="flex flex-col divide-y divide-border p-2">
        {isLoading ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-14 rounded-lg" />
            ))}
          </div>
        ) : visible && visible.length > 0 ? (
          visible.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <button
                type="button"
                onClick={() => setSelected(r)}
                className="flex flex-col text-left transition hover:opacity-80"
                title={t("reservations.page.manageBooking")}
              >
                <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                  {r.customerName}
                  <ChannelBadge channel={r.channel} />
                </span>
                <span className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Users className="h-3 w-3" />
                  {t("reservations.page.guests", { count: r.guestCount })}
                  {r.table && <> · {r.table.name ?? t("reservations.page.table", { number: r.table.number })}</>}
                  {r.phone && <> · {r.phone}</>}
                </span>
              </button>
              <div className="flex items-center gap-3">
                <span className="text-sm tabular-nums text-muted-foreground">
                  {new Date(r.reservedAt).toLocaleString(undefined, {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </span>
                {r.status === "RESERVED" && (
                  <div className="flex items-center gap-1">
                    <Button
                      variant="secondary"
                      size="icon-sm"
                      className="text-success hover:bg-success/10"
                      title={t("reservations.page.acceptReservation")}
                      onClick={() => updateStatus.mutate({ id: r.id, status: "CONFIRMED" })}
                    >
                      <Check className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="secondary"
                      size="icon-sm"
                      className="text-destructive hover:bg-destructive/10"
                      title={t("reservations.page.rejectReservation")}
                      onClick={() => updateStatus.mutate({ id: r.id, status: "CANCELLED" })}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                )}
                <DropdownMenu>
                  <DropdownMenuTrigger
                    className={cn(
                      "rounded-full px-2.5 py-1 text-xs font-medium",
                      STATUS_STYLES[r.status],
                    )}
                  >
                    {t(`reservations.page.status.${r.status.toLowerCase()}`)}
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {STATUS_FLOW.map((status) => (
                      <DropdownMenuItem
                        key={status}
                        disabled={status === r.status}
                        onClick={() => updateStatus.mutate({ id: r.id, status })}
                      >
                        {t(`reservations.page.status.${status.toLowerCase()}`)}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          ))
        ) : (
          <div className="flex flex-col items-center gap-2 py-16 text-center">
            <p className="text-sm font-medium text-foreground">{t("reservations.page.empty.title")}</p>
            <p className="text-sm text-muted-foreground">
              {t("reservations.page.empty.description")}
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}
