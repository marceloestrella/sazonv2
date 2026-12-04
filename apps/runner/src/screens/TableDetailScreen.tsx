import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { EmptyState } from "../components/EmptyState";
import { PrimaryButton } from "../components/PrimaryButton";
import { Screen } from "../components/Screen";
import { formatMoney } from "../lib/money";
import { tableHistory } from "../lib/tableHistory";
import { useAuthStore } from "../store/auth.store";
import { useQueueStore } from "../store/queue.store";
import { useTablesStore } from "../store/tables.store";
import { colors, radii, spacing } from "../theme/colors";
import { fonts } from "../theme/type";

export function TableDetailScreen({ navigation, route }: any) {
  const { token } = useAuthStore();
  const { tables, selectedDetail, detailLoading, fetchDetail } = useTablesStore();
  const [selectedGuest, setSelectedGuest] = useState<string | null>(null);
  const canCollect = useAuthStore((state) => state.staff?.permissions.canTakePayments ?? false);
  const queueItems = useQueueStore((state) => state.items);
  const fetchQueue = useQueueStore((state) => state.fetchQueue);
  useFocusEffect(
    useCallback(() => {
      if (!token) return;
      void fetchDetail(token, route.params.tableId);
      void fetchQueue(token);
    }, [fetchDetail, fetchQueue, route.params.tableId, token])
  );
  const billRequests = useMemo(
    () => queueItems.filter((item) =>
      item.kind === "bill" && item.bill && item.tableId === route.params.tableId &&
      item.status !== "resolved" && item.status !== "cancelled"),
    [queueItems, route.params.tableId]
  );

  const detail = selectedDetail?.tableId === route.params.tableId ? selectedDetail : null;
  const table = tables.find((current) => current.tableId === route.params.tableId);
  const history = useMemo(() => detail ? tableHistory(detail) : [], [detail]);
  const visibleHistory = selectedGuest
    ? history.filter((entry) => entry.guests.includes(selectedGuest))
    : history;
  const refresh = () => {
    if (token) {
      void fetchDetail(token, route.params.tableId);
      void fetchQueue(token);
    }
  };

  return (
    <Screen
      title={detail || table ? `Mesa ${detail?.tableNumber ?? table?.tableNumber}` : "Mesa"}
      subtitle={detail ? `${detail.guests.length} comensales` : undefined}
      onBack={() => navigation.goBack()}
      backLabel="Mesas"
      refreshing={detailLoading}
      onRefresh={refresh}
    >
      {detailLoading ? <ActivityIndicator color={colors.action} /> : null}
      {detail ? (
        <>
          <View style={styles.card}>
            <Text style={styles.muted}>Saldo</Text>
            <Text style={styles.balance}>{formatMoney(detail.outstandingCents)}</Text>
          </View>
          {canCollect ? billRequests.map((request) => {
            const names = request.bill?.shares.map((share) => share.name).join(", ")
              || request.billLabel || request.guestName;
            return (
              <PrimaryButton
                key={request.id}
                label={billRequests.length > 1 && names ? `Cobrar cuenta · ${names}` : "Cobrar cuenta"}
                tone="paid"
                onPress={() => navigation.navigate("Collect", { itemId: request.id, from: "tables" })}
              />
            );
          }) : null}
          <View style={styles.section}>
            <Text style={styles.heading}>Comensales</Text>
            {detail.guests.map((guest) => {
              const cents = detail.rounds
                .flatMap((round) => round.items)
                .filter((item) => item.who === guest.name)
                .reduce((sum, item) => sum + Math.round(item.lineTotal * 100), 0);
              return (
                <Pressable
                  key={guest.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: selectedGuest === guest.name }}
                  onPress={() => setSelectedGuest(selectedGuest === guest.name ? null : guest.name)}
                  style={[styles.guest, selectedGuest === guest.name && styles.selectedGuest]}
                >
                  <View style={[styles.dot, { backgroundColor: guest.color }]} />
                  <Text style={[styles.text, styles.flex]}>{guest.name}</Text>
                  <Text style={styles.text}>{formatMoney(cents)}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.section}>
            <View style={styles.row}>
              <Text style={styles.heading}>Historial</Text>
              {selectedGuest ? <Text style={styles.muted}>Filtrado: {selectedGuest}</Text> : null}
            </View>
            <View style={styles.chips}>
              <GuestFilter
                label="Ver todo"
                selected={selectedGuest === null}
                onPress={() => setSelectedGuest(null)}
              />
              {detail.guests.map((guest) => (
                <GuestFilter
                  key={guest.id}
                  label={guest.name}
                  selected={selectedGuest === guest.name}
                  onPress={() => setSelectedGuest(selectedGuest === guest.name ? null : guest.name)}
                />
              ))}
            </View>
            {visibleHistory.length > 0 ? visibleHistory.map((entry) => (
              <View key={entry.id} style={styles.entry}>
                <View style={styles.row}>
                  <Text style={styles.text}>{entry.label} · {entry.guest}</Text>
                  <Text style={styles.muted}>
                    {new Date(entry.at).toLocaleTimeString("es-MX", {
                      hour: "numeric",
                      minute: "2-digit"
                    })}
                  </Text>
                </View>
                <Text style={styles.muted}>
                  {[entry.status, entry.detail].filter(Boolean).join(" · ")}
                </Text>
              </View>
            )) : (
              <EmptyState
                icon="list"
                title={selectedGuest ? "Sin historial para este comensal" : "Sin historial todavía"}
                description="Los consumos y movimientos aparecerán aquí."
              />
            )}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

function GuestFilter({ label, selected, onPress }: {
  label: string;
  selected: boolean;
  onPress(): void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.selected]}
    >
      <Text style={[styles.text, selected && styles.selectedText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.action,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.lg
  },
  muted: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: 13
  },
  balance: {
    color: colors.text,
    fontFamily: fonts.bodyBold,
    fontSize: 34,
    marginTop: 5
  },
  section: {
    gap: spacing.sm
  },
  heading: {
    color: colors.text,
    fontFamily: fonts.bodyBold,
    fontSize: 18
  },
  guest: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.sm
  },
  selectedGuest: {
    backgroundColor: colors.chip,
    borderRadius: radii.sm
  },
  dot: {
    borderRadius: radii.sm,
    height: 14,
    width: 14
  },
  text: {
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 14
  },
  flex: {
    flex: 1
  },
  row: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between"
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs
  },
  chip: {
    backgroundColor: colors.chip,
    borderRadius: radii.full,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 12
  },
  selected: {
    backgroundColor: colors.action
  },
  selectedText: {
    color: colors.actionText
  },
  entry: {
    backgroundColor: colors.surface,
    borderRadius: radii.sm,
    gap: 4,
    padding: spacing.md
  },
});
