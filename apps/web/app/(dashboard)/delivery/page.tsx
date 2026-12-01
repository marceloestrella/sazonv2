"use client";

import { useState } from "react";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useBranch } from "@/hooks/use-branch";
import {
  useDeliveries,
  useDeliveryActions,
  useDrivers,
  useZoneActions,
  useZones,
  type DeliveryOrder,
  type DeliveryStatus,
} from "@/hooks/use-delivery";
import { ApiError } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });


function DeliveryCard({ order, branchId }: { order: DeliveryOrder; branchId: string | null }) {
  const { t } = useI18n();
  const { data: drivers } = useDrivers(branchId);
  const { assign, setStatus } = useDeliveryActions(branchId);
  const status = order.deliveryStatus ?? "UNASSIGNED";
  const move = (next: DeliveryStatus) =>
    setStatus.mutate({ orderId: order.id, status: next }, { onError: (e) => toast.error(e instanceof ApiError ? e.message : t("delivery.page.somethingWentWrong")) });

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground">
            #{order.orderNumber} · {order.guestName ?? t("delivery.card.guest")}
          </p>
          <p className="text-xs text-muted-foreground">
            {order.deliveryAddress ?? t("delivery.card.addressInNotes")}
            {order.deliveryPincode && ` · ${order.deliveryPincode}`}
          </p>
          {order.deliveryPlace && <p className="text-xs text-foreground">{t("delivery.card.landmark", { place: order.deliveryPlace })}</p>}
          {order.deliveryLat != null && order.deliveryLng != null && (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${order.deliveryLat},${order.deliveryLng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="block text-xs text-primary underline underline-offset-2"
            >
              {t("delivery.card.openMap")}
            </a>
          )}
          {order.deliveryFailedReason && <p className="text-xs text-destructive">{t("delivery.card.notDelivered", { reason: order.deliveryFailedReason })}</p>}
          {order.deliveryPhone && (
            <a href={`tel:${order.deliveryPhone}`} className="text-xs text-primary underline underline-offset-2">
              {order.deliveryPhone}
            </a>
          )}
        </div>
        <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-foreground">
          {t(`delivery.status.${status.toLowerCase()}`)}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">
        {formatCurrency(order.totalAmount)} + {formatCurrency(order.deliveryFee)} {t("delivery.card.deliveryFee")}
        {order.deliveryZone && ` · ${order.deliveryZone.name}`}
        {order.deliveryEtaAt && ` · ${t("delivery.card.eta", { time: time(order.deliveryEtaAt) })}`}
        {order.scheduledFor && ` · ${t("delivery.card.scheduled", { time: time(order.scheduledFor) })}`}
      </p>
      {order.notes && <p className="text-xs italic text-muted-foreground">{order.notes}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {(status === "UNASSIGNED" || status === "ASSIGNED") && (
          <select
            aria-label={t("delivery.card.driver")}
            value={order.driver?.id ?? ""}
            onChange={(e) =>
              e.target.value &&
              assign.mutate(
                { orderId: order.id, driverId: e.target.value },
                { onError: (err) => toast.error(err instanceof ApiError ? err.message : t("delivery.page.somethingWentWrong")) },
              )
            }
            className="rounded-lg border border-border bg-background px-2 py-1.5 text-sm"
          >
            <option value="">{t("delivery.card.assignDriver")}</option>
            {drivers?.map((d) => (
              <option key={d.id} value={d.id}>
                {d.riderOnline ? `● ${t("delivery.status.online")}` : `○ ${t("delivery.status.offline")}`} · {d.name}
                {d.activeDeliveries > 0 ? ` (${t("delivery.card.activeCount", { count: d.activeDeliveries })})` : ""}
              </option>
            ))}
          </select>
        )}
        {status === "PICKED_UP" && order.driver && (
          <span className="text-xs text-muted-foreground">{t("delivery.card.driverName", { name: order.driver.name })}</span>
        )}
        {status === "ASSIGNED" && <Button size="sm" onClick={() => move("PICKED_UP")}>{t("delivery.card.pickedUp")}</Button>}
        {status === "PICKED_UP" && <Button size="sm" onClick={() => move("DELIVERED")}>{t("delivery.status.delivered")}</Button>}
        {status !== "DELIVERED" && status !== "FAILED" && (
          <Button size="sm" variant="outline" onClick={() => move("FAILED")}>
            {t("delivery.card.markFailed")}
          </Button>
        )}
      </div>
    </Card>
  );
}

function ZonesTab({ branchId }: { branchId: string | null }) {
  const { t } = useI18n();
  const { data: zones, isLoading } = useZones(branchId);
  const { create, remove, update } = useZoneActions(branchId);
  const [form, setForm] = useState({ name: "", fee: "40", minOrderAmount: "0", etaMinutes: "45", pincodes: "" });

  const submit = () => {
    const pincodes = form.pincodes.split(/[\s,]+/).filter(Boolean);
    if (!form.name.trim() || pincodes.length === 0) return toast.error(t("delivery.zones.nameAndPincodeRequired"));
    create.mutate(
      {
        name: form.name.trim(),
        fee: form.fee,
        minOrderAmount: form.minOrderAmount,
        etaMinutes: Number(form.etaMinutes),
        pincodes,
        isActive: true,
      },
      {
        onSuccess: () => {
          toast.success(t("delivery.zones.zoneAdded"));
          setForm({ ...form, name: "", pincodes: "" });
        },
        onError: (e) => toast.error(e instanceof ApiError ? e.message : t("delivery.page.somethingWentWrong")),
      },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <Input placeholder={t("delivery.zones.zoneName")} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <Input placeholder={t("delivery.zones.fee")} inputMode="decimal" value={form.fee} onChange={(e) => setForm({ ...form, fee: e.target.value })} />
        <Input placeholder={t("delivery.zones.minOrder")} inputMode="decimal" value={form.minOrderAmount} onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })} />
        <Input placeholder={t("delivery.zones.etaMinutes")} inputMode="numeric" value={form.etaMinutes} onChange={(e) => setForm({ ...form, etaMinutes: e.target.value })} />
        <Input placeholder={t("delivery.zones.pincodesPlaceholder")} value={form.pincodes} onChange={(e) => setForm({ ...form, pincodes: e.target.value })} />
        <div className="sm:col-span-2 lg:col-span-5">
          <Button onClick={submit} disabled={create.isPending}>{t("delivery.zones.addZone")}</Button>
          <p className="mt-2 text-xs text-muted-foreground">
            {t("delivery.zones.zoneHelp")}
          </p>
        </div>
      </Card>
      <Card className="flex flex-col divide-y divide-border p-2">
        {isLoading ? (
          <Skeleton className="m-4 h-12" />
        ) : zones && zones.length > 0 ? (
          zones.map((z) => (
            <div key={z.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
              <div>
                <p className={cn("font-medium", !z.isActive && "text-muted-foreground line-through")}>{z.name}</p>
                <p className="text-xs text-muted-foreground">
                  {formatCurrency(z.fee)} {t("delivery.zones.fee")} · {t("delivery.zones.minimum")} {formatCurrency(z.minOrderAmount)} · {z.etaMinutes} min ·{" "}
                  {z.pincodes.join(", ")}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => update.mutate({ id: z.id, dto: { isActive: !z.isActive } }, { onError: (e) => toast.error(e instanceof ApiError ? e.message : t("delivery.page.somethingWentWrong")) })}
                >
                  {z.isActive ? t("delivery.zones.disable") : t("delivery.zones.enable")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => confirm(t("delivery.zones.confirmDelete", { name: z.name })) && remove.mutate(z.id)}
                >
                  {t("delivery.zones.delete")}
                </Button>
              </div>
            </div>
          ))
        ) : (
          <p className="p-6 text-center text-sm text-muted-foreground">{t("delivery.zones.empty")}</p>
        )}
      </Card>
    </div>
  );
}

function RidersPanel({ branchId }: { branchId: string | null }) {
  const { t } = useI18n();
  const { data: drivers, dataUpdatedAt } = useDrivers(branchId);
  if (!drivers || drivers.length === 0) return null;
  const ago = (iso: string | null) => {
    if (!iso) return t("delivery.riders.noLocation");
    const m = Math.max(Math.round((dataUpdatedAt - new Date(iso).getTime()) / 60_000), 0);
    return m < 1 ? t("delivery.riders.justNow") : m < 60 ? t("delivery.riders.minutesAgo", { count: m }) : t("delivery.riders.hoursAgo", { count: Math.round(m / 60) });
  };
  return (
    <section aria-labelledby="riders-h" className="flex flex-col gap-2">
      <h2 id="riders-h" className="text-sm font-medium text-foreground">
        {t("delivery.riders.title", { count: drivers.filter((d) => d.riderOnline).length })}
      </h2>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {drivers.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 text-sm">
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">
                <span className={d.riderOnline ? "text-success" : "text-muted-foreground"} aria-hidden>
                  ●
                </span>{" "}
                {d.name}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {d.riderOnline ? t("delivery.status.online") : t("delivery.status.offline")} · {t("delivery.card.activeCount", { count: d.activeDeliveries })}
                {d.riderOnline && ` · ${ago(d.riderLocationAt)}`}
              </p>
            </div>
            {d.riderOnline && d.riderLat != null && d.riderLng != null && (
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${d.riderLat},${d.riderLng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 text-xs text-primary underline underline-offset-2"
              >
                {t("delivery.riders.map")}
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function DeliveryPage() {
  const { t } = useI18n();
  const { branchId } = useBranch();
  const [tab, setTab] = useState<"active" | "history" | "zones">("active");
  const { data: orders, isLoading } = useDeliveries(branchId, tab === "history");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[32px] font-semibold tracking-tight text-foreground">{t("delivery.page.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("delivery.page.description")}</p>
      </div>
      <RidersPanel branchId={branchId} />
      <div className="flex gap-2">
        {(["active", "history", "zones"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              "rounded-full border px-3.5 py-1 text-xs capitalize transition-colors",
              tab === t ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:bg-secondary",
            )}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "zones" ? (
        <ZonesTab branchId={branchId} />
      ) : isLoading ? (
        <Skeleton className="h-24" />
      ) : orders && orders.length > 0 ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {orders.map((o) => (
            <DeliveryCard key={o.id} order={o} branchId={branchId} />
          ))}
        </div>
      ) : (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          {tab === "active" ? t("delivery.page.noActive") : t("delivery.page.noCompleted")}
        </Card>
      )}
    </div>
  );
}
