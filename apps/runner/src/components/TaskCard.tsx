import { Pressable, StyleSheet, Text, View } from "react-native";
import { actionTitle, buttonLabel, isLate, pendingType } from "../lib/pending";
import { formatMoney } from "../lib/money";
import { formatClock, formatWait, secondsSince } from "../lib/time";
import { colors, radii, spacing } from "../theme/colors";
import { fonts } from "../theme/type";
import type { QueueItemDto } from "../types/api";

type TaskCardProps = {
  item: QueueItemDto;
  onAction(): void;
  onCollect(): void;
  canCollect: boolean;
  busy: boolean;
};

export function TaskCard({ item, onAction, onCollect, canCollect, busy }: TaskCardProps) {
  const type = pendingType(item);
  const late = isLate(item);
  const seconds = secondsSince(item.createdAt);
  const kitchen = type === "deliver";
  const accent = kitchen ? colors.kitchen : colors.action;
  const legacyBill = type === "bill" && item.bill === null;
  const collectDisabled = type === "bill" && !legacyBill && !canCollect;
  const action = type === "bill" && !legacyBill ? onCollect : onAction;
  const actionLabel = legacyBill ? "Atendido" : buttonLabel(item);

  return (
    <View style={[styles.card, late && styles.late]}>
      <View style={[styles.header, { backgroundColor: accent }]}>
        <Text style={[styles.headerText, kitchen && styles.darkText]}>{actionTitle(item)}</Text>
        <Text style={[styles.headerText, kitchen && styles.darkText]}>Mesa {item.tableNumber}</Text>
      </View>
      <View style={styles.body}>
        {type === "bill" && !item.bill ? (
          <Text style={styles.detail}>Solicitud de cuenta antigua</Text>
        ) : null}
        {type === "bill" && item.bill ? <BillSummary item={item} /> : null}
        {item.kind === "kitchen" ? <KitchenItems item={item} /> : null}
        {type === "service" ? (
          <Text style={styles.main}>{item.reason || "Atención solicitada"}</Text>
        ) : null}
        <Text style={styles.detail}>Pidió: {item.guestName} · {formatClock(item.createdAt)}</Text>
      </View>
      <View style={styles.footer}>
        <Text style={[styles.timer, late && styles.lateText]}>
          {timerLabel(item, late, seconds)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          onPress={action}
          disabled={busy || collectDisabled}
          style={[
            styles.action,
            type === "bill" && !legacyBill && styles.collect,
            (busy || collectDisabled) && styles.disabled
          ]}
        >
          <Text style={styles.actionText}>{busy ? "Procesando…" : actionLabel}</Text>
        </Pressable>
      </View>
      {collectDisabled ? (
        <Text style={styles.permission}>No tienes permiso para cobrar.</Text>
      ) : null}
    </View>
  );
}

function BillSummary({ item }: { item: QueueItemDto }) {
  const bill = item.bill;
  if (!bill) return null;
  const payees = bill.guestNames.length === 1 && bill.guestNames[0] === bill.payerName
    ? "cubre su cuenta"
    : `cubre ${bill.guestNames.join(" y ")}`;
  return (
    <>
      {item.billLabel ? <Text style={styles.main}>{item.billLabel}</Text> : null}
      <Text style={styles.main}>
        {formatMoney(bill.totalCents)} · {bill.method === "cash" ? "Efectivo" : "Tarjeta"}
      </Text>
      <Text style={styles.detail}>Paga {bill.payerName} · {payees}</Text>
      {item.tableTotalCents != null ? (
        <Text style={styles.detail}>Total de la mesa: {formatMoney(item.tableTotalCents)}</Text>
      ) : null}
    </>
  );
}

function KitchenItems({ item }: { item: QueueItemDto }) {
  return (
    <>
      {(item.items ?? []).map((dish, index) => {
        const details = [
          ...dish.options,
          ...dish.removals.map((removal) => `Sin ${removal}`)
        ];
        return (
          <View key={`${dish.dishId}-${index}`}>
            <Text style={styles.main}>{dish.qty}× {dish.name}</Text>
            {details.length > 0 ? (
              <Text style={styles.detail}>{details.join(" · ")}</Text>
            ) : null}
            {dish.notes ? <Text style={styles.detail}>Nota: {dish.notes}</Text> : null}
          </View>
        );
      })}
    </>
  );
}

function timerLabel(item: QueueItemDto, late: boolean, seconds: number) {
  if (item.kind === "kitchen" && item.status !== "open") return "Sin timer";
  if (late) return `TARDE ${formatWait(seconds)}`;
  return `Esperando ${formatWait(seconds)}`;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    overflow: "hidden"
  },
  late: {
    borderColor: colors.danger,
    borderWidth: 2
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 48,
    paddingHorizontal: spacing.md
  },
  headerText: {
    color: colors.text,
    fontFamily: fonts.bodyBold,
    fontSize: 16
  },
  darkText: {
    color: colors.bg
  },
  body: {
    gap: 5,
    padding: spacing.md
  },
  main: {
    color: colors.text,
    fontFamily: fonts.bodySemi,
    fontSize: 15
  },
  detail: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: 13
  },
  footer: {
    alignItems: "center",
    borderTopColor: colors.border,
    borderTopWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 58,
    paddingHorizontal: spacing.md
  },
  timer: {
    color: colors.text,
    fontFamily: fonts.mono,
    fontSize: 14
  },
  lateText: {
    color: colors.danger,
    fontFamily: fonts.monoBold
  },
  action: {
    alignItems: "center",
    backgroundColor: colors.paid,
    borderRadius: 8,
    justifyContent: "center",
    minHeight: 44,
    minWidth: 120,
    paddingHorizontal: 14
  },
  collect: {
    backgroundColor: colors.action
  },
  disabled: {
    opacity: 0.5
  },
  permission: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: 12,
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.md
  },
  actionText: {
    color: colors.text,
    fontFamily: fonts.bodyBold
  }
});
