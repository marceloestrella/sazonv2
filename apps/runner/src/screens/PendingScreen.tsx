import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text } from "react-native";
import { Screen } from "../components/Screen";
import { SegmentedFilter } from "../components/SegmentedFilter";
import { TaskCard } from "../components/TaskCard";
import { isTableSide, sortPending } from "../lib/pending";
import { ApiError } from "../lib/api";
import { useAuthStore } from "../store/auth.store";
import { useQueueStore } from "../store/queue.store";
import { colors, spacing } from "../theme/colors";
import { fonts } from "../theme/type";
import type { QueueItemDto } from "../types/api";

export function PendingScreen({ navigation, route }: any) {
  const { token } = useAuthStore();
  const { items, filter, isLoading, hasLoaded, setFilter, fetchQueue } = useQueueStore();
  const [busyItemId, setBusyItemId] = useState<number | null>(null);
  const [highlightedItemId, setHighlightedItemId] = useState<number | null>(null);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const canCollect = useAuthStore((state) => state.staff?.permissions.canTakePayments ?? false);
  useEffect(() => {
    if (token) void fetchQueue(token);
  }, [fetchQueue, token]);
  useEffect(() => () => {
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
  }, []);
  useFocusEffect(
    useCallback(() => {
      const timer = setInterval(() => {
        useQueueStore.setState((state) => ({ items: sortPending(state.items) }));
      }, 1000);
      return () => clearInterval(timer);
    }, [])
  );
  useEffect(() => {
    const highlightId = route.params?.highlightId;
    if (route.params?.showAll) {
      setFilter("all");
      setHighlightedItemId(null);
      navigation.setParams({ highlightId: undefined, showAll: undefined });
    } else if (highlightId) {
      const highlighted = items.find((item) => item.id === Number(highlightId));
      if (highlighted) {
        setFilter(isTableSide(highlighted) ? "table" : "kitchen");
        setHighlightedItemId(highlighted.id);
        if (highlightTimer.current) clearTimeout(highlightTimer.current);
        highlightTimer.current = setTimeout(() => setHighlightedItemId(null), 5000);
        navigation.setParams({ highlightId: undefined, showAll: undefined });
      } else if (hasLoaded && !isLoading) {
        navigation.setParams({ highlightId: undefined, showAll: undefined });
      }
    }
  }, [
    hasLoaded,
    items,
    isLoading,
    navigation,
    route.params?.highlightId,
    route.params?.showAll,
    setFilter
  ]);
  const tableItems = items.filter(isTableSide);
  const kitchenItems = items.filter((item) => !isTableSide(item));
  const filtered = filter === "table"
    ? tableItems
    : filter === "kitchen" ? kitchenItems : items;
  const sorted = sortPending(filtered);
  const ordered = highlightedItemId
    ? [...sorted].sort((a, b) => Number(b.id === highlightedItemId) - Number(a.id === highlightedItemId))
    : sorted;

  return (
    <Screen title="Pendientes" subtitle={`${tableItems.length} de mesa · ${kitchenItems.length} de cocina`}>
      <SegmentedFilter
        value={filter}
        onChange={setFilter}
        tableCount={tableItems.length}
        kitchenCount={kitchenItems.length}
        allCount={items.length}
      />
      {isLoading ? <ActivityIndicator color={colors.action} /> : null}
      <ScrollView contentContainerStyle={styles.list}>
        {ordered.map((item) => (
          <TaskCard
            key={item.id}
            item={item}
            busy={busyItemId === item.id}
            canCollect={canCollect}
            onAction={() => runAction(item, setBusyItemId)}
            onCollect={() => navigation.navigate("Collect", { itemId: item.id })}
          />
        ))}
        {!isLoading && ordered.length === 0 ? (
          <Text style={styles.empty}>Sin pendientes por ahora</Text>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

async function runAction(item: QueueItemDto, setBusyItemId: (id: number | null) => void) {
  const { token } = useAuthStore.getState();
  if (!token) return;
  setBusyItemId(item.id);
  try {
    if (item.kind === "call" || (item.kind === "bill" && item.bill === null)) {
      await useQueueStore.getState().resolve(token, item.id);
    } else {
      await useQueueStore.getState().advance(token, item.id, item.status);
    }
  } catch (error) {
    if (error instanceof ApiError && error.code === "no_open_shift") {
      Alert.alert("No hay turno abierto", "Pide al administrador que abra un turno.");
    } else {
      Alert.alert("No se pudo actualizar", "El pendiente cambió. Actualiza la lista e intenta de nuevo.");
      await useQueueStore.getState().fetchQueue(token);
    }
  } finally {
    setBusyItemId(null);
  }
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.md,
    paddingTop: spacing.md
  },
  empty: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: 16,
    paddingTop: 35,
    textAlign: "center"
  }
});
