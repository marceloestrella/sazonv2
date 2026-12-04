import { useEffect } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { EmptyState } from "../components/EmptyState";
import { Screen } from "../components/Screen";
import { StatusPill } from "../components/StatusPill";
import { useAuthStore } from "../store/auth.store";
import { useTablesStore } from "../store/tables.store";
import { colors, radii, spacing } from "../theme/colors";
import { fonts } from "../theme/type";

export function TablesScreen({ navigation }: any) {
  const { token } = useAuthStore();
  const { tables, isLoading, fetchTables } = useTablesStore();
  useEffect(() => {
    if (token) void fetchTables(token);
  }, [fetchTables, token]);
  const occupiedCount = tables.filter((table) => table.status !== "available").length;
  const orderedTables = [...tables].sort((a, b) => Number(b.status !== "available") - Number(a.status !== "available"));
  const refresh = () => {
    if (token) void fetchTables(token);
  };

  return (
    <Screen title="Mesas" subtitle={`${tables.length} mesas · ${occupiedCount} ocupadas`} scroll={false}>
      <FlatList
        data={orderedTables}
        keyExtractor={(table) => table.tableId}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={styles.grid}
        refreshing={isLoading}
        onRefresh={refresh}
        ListEmptyComponent={isLoading ? (
          <ActivityIndicator color={colors.action} />
        ) : (
          <EmptyState
            title="Sin mesas disponibles"
            description="No hay mesas para mostrar en este momento."
            actionLabel="Actualizar"
            onAction={refresh}
          />
        )}
        renderItem={({ item: table }) => {
          const occupied = table.status !== "available";
          return <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Mesa ${table.tableNumber}, ${occupied ? "ocupada" : "libre"}`}
            disabled={!occupied}
            onPress={() => navigation.navigate("TableDetail", { tableId: table.tableId })}
            style={[styles.card, !occupied && styles.free, occupied && styles.occupied]}
          >
            <Text style={styles.number}>{table.tableNumber}</Text>
            <StatusPill label={occupied ? "Ocupada" : "Libre"} tone={occupied ? "action" : "neutral"} />
            <Text style={styles.meta}>
              {table.guestCount ? `${table.guestCount} comensales` : "Sin comensales"}
            </Text>
          </Pressable>;
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexGrow: 1,
    gap: spacing.md,
    paddingBottom: spacing.xl
  },
  row: {
    gap: spacing.md
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    flex: 1,
    minHeight: 142,
    padding: spacing.md,
  },
  free: {
    opacity: 0.78
  },
  occupied: {
    borderColor: colors.action
  },
  number: {
    color: colors.text,
    fontFamily: fonts.bodyBold,
    fontSize: 38
  },
  meta: {
    color: colors.muted,
    fontFamily: fonts.body,
    marginTop: spacing.sm
  }
});
