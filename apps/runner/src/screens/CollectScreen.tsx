import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { EmptyState } from "../components/EmptyState";
import { PrimaryButton } from "../components/PrimaryButton";
import { Screen } from "../components/Screen";
import { ApiError } from "../lib/api";
import { confirm, notify } from "../lib/confirm";
import { formatMoney } from "../lib/money";
import { useAuthStore } from "../store/auth.store";
import { useQueueStore } from "../store/queue.store";
import { colors, radii, spacing } from "../theme/colors";
import { fonts } from "../theme/type";

export function CollectScreen({ navigation, route }: any) {
  const { token } = useAuthStore();
  const item = useQueueStore((state) => state.items.find((current) => current.id === route.params.itemId));
  const collect = useQueueStore((state) => state.collect);
  const fetchQueue = useQueueStore((state) => state.fetchQueue);
  const backLabel = route.params.from === "tables" ? "Mesa" : "Pendientes";
  const [busy, setBusy] = useState(false);
  const [displayedBill, setDisplayedBill] = useState(item?.bill ?? null);
  const [billChanged, setBillChanged] = useState(false);

  useEffect(() => {
    if (!item?.bill) return;
    if (!displayedBill) {
      setDisplayedBill(item.bill);
    } else if (displayedBill.version !== item.bill.version) {
      setBillChanged(true);
    }
  }, [displayedBill, item?.bill]);

  async function submit() {
    if (!token || !item) return;
    setBusy(true);
    try {
      if (!displayedBill?.version) return;
      await collect(token, item.id, displayedBill.version);
      navigation.goBack();
    } catch (error) {
      if (error instanceof ApiError && error.code === "no_open_shift") {
        notify("No hay turno abierto", "Pide al administrador que abra un turno para registrar cobros.");
      } else if (error instanceof ApiError && error.code === "bill_changed") {
        setBillChanged(true);
        notify("La cuenta cambió", "La cuenta cambió, revisa los montos.");
        await fetchQueue(token);
      } else if (error instanceof ApiError && error.code === "already_paid") {
        navigation.goBack();
      } else if (error instanceof ApiError && error.code === "bill_cancelled") {
        notify(
          "Solicitud cancelada",
          "Las cuentas de esta solicitud ya no tienen consumo pendiente.",
          () => navigation.goBack(),
          { buttonLabel: route.params.from === "tables" ? "Volver a la mesa" : "Volver a pendientes" }
        );
      } else {
        notify("No se pudo cobrar", "Actualiza los pendientes e intenta de nuevo.");
      }
    } finally {
      setBusy(false);
    }
  }

  if (!item?.bill) {
    return (
      <Screen title="Cobrar cuenta" onBack={() => navigation.goBack()} backLabel={backLabel}>
        <EmptyState
          title="Este pendiente ya no está disponible"
          description="Regresa a pendientes para revisar la lista actualizada."
          actionLabel="Volver"
          onAction={() => navigation.goBack()}
        />
      </Screen>
    );
  }

  const bill = displayedBill ?? item.bill;
  if (!bill) return null;
  return (
    <Screen title="Cobrar cuenta" subtitle={`Mesa ${item.tableNumber}`} onBack={() => navigation.goBack()} backLabel={backLabel}>
      <View style={styles.totalCard}>
        <Text style={styles.label}>Total a cobrar</Text>
        <Text style={styles.total}>{formatMoney(bill.totalCents)}</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.label}>Paga</Text>
        <Text style={styles.value}>{bill.payerName}</Text>
        <Text style={styles.label}>Cuentas que cubre</Text>
        {bill.shares.map((share) => (
          <View key={share.name} style={styles.row}>
            <View style={[styles.dot, { backgroundColor: share.color }]} />
            <Text style={[styles.text, styles.flex]}>{share.name}</Text>
            <Text style={styles.text}>{formatMoney(share.subtotalCents)}</Text>
          </View>
        ))}
        <Text style={styles.label}>Método</Text>
        <Text style={styles.value}>{bill.method === "cash" ? "Efectivo" : "Tarjeta"}</Text>
        <View style={styles.rule} />
        <SummaryLine label="Subtotal" value={bill.subtotalCents} />
        <SummaryLine label={`Propina ${bill.tipPercent}%`} value={bill.tipCents} />
      </View>
      <Text style={styles.note}>Al confirmar, estas cuentas se cierran y salen del saldo de la mesa.</Text>
      {billChanged ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setDisplayedBill(item.bill);
            setBillChanged(false);
          }}
          style={styles.changed}
        >
          <Text style={styles.changedText}>La cuenta cambió. Revisa los montos actualizados.</Text>
          {item.bill?.shares.map((share) => (
            <Text key={share.name} style={styles.changedAmount}>
              {share.name}: {formatMoney(share.subtotalCents)}
            </Text>
          ))}
          <Text style={styles.changedAmount}>
            Nuevo total: {formatMoney(item.bill?.totalCents ?? 0)}
          </Text>
          <Text style={styles.changedAction}>Actualizar montos</Text>
        </Pressable>
      ) : null}
      <PrimaryButton
        label="Cobrado"
        tone="paid"
        loading={busy || billChanged}
        disabled={billChanged}
        onPress={() => confirm(
          "Confirmar cobro",
          `¿Registrar el cobro de ${formatMoney(bill.totalCents)}?`,
          () => void submit(),
          { confirmLabel: "Cobrar", destructive: false }
        )}
      />
    </Screen>
  );
}

function SummaryLine({ label, value, strong = false }: { label: string; value: number; strong?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.text, strong && styles.strong, styles.flex]}>{label}</Text>
      <Text style={[styles.text, strong && styles.strong]}>{formatMoney(value)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  totalCard: {
    backgroundColor: colors.chip,
    borderColor: colors.action,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.lg
  },
  total: {
    color: colors.text,
    fontFamily: fonts.bodyBold,
    fontSize: 36
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.lg
  },
  label: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: 13,
    marginTop: spacing.xs
  },
  value: {
    color: colors.text,
    fontFamily: fonts.bodyBold,
    fontSize: 17
  },
  row: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    minHeight: 36
  },
  dot: {
    borderRadius: radii.sm,
    height: 14,
    width: 14
  },
  text: {
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 15
  },
  flex: {
    flex: 1
  },
  strong: {
    fontFamily: fonts.bodyBold,
    fontSize: 18
  },
  rule: {
    borderTopColor: colors.border,
    borderTopWidth: 1,
    marginVertical: spacing.xs
  },
  note: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: 13
  },
  changed: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.md,
    gap: spacing.xs,
    padding: spacing.md
  },
  changedText: {
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 14
  },
  changedAction: {
    color: colors.action,
    fontFamily: fonts.bodyBold,
    minHeight: 44,
    paddingTop: spacing.sm
  },
  changedAmount: {
    color: colors.text,
    fontFamily: fonts.mono,
    fontSize: 13
  }
});
