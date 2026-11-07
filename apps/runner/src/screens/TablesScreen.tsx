import { useEffect } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Screen } from "../components/Screen";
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

  return (
    <Screen title="Mesas" subtitle={`${tables.length} mesas · ${occupiedCount} ocupadas`}>
      {isLoading ? <ActivityIndicator color={colors.action} /> : null}
      <View style={styles.grid}>
        {tables.map((table) => {
          const occupied = table.status !== "available";
          return (
            <Pressable
              key={table.tableId}
              accessibilityRole="button"
              accessibilityLabel={`Mesa ${table.tableNumber}, ${occupied ? "ocupada" : "libre"}`}
              disabled={!occupied}
              onPress={() => navigation.navigate("TableDetail", { tableId: table.tableId })}
              style={[
                styles.card,
                !occupied && styles.free,
                occupied && styles.occupied
              ]}
            >
              <Text style={styles.number}>{table.tableNumber}</Text>
              <Text style={[styles.pill, occupied ? styles.busyPill : styles.freePill]}>
                {occupied ? "Ocupada" : "Libre"}
              </Text>
              <Text style={styles.meta}>
                {table.guestCount ? `${table.guestCount} comensales` : "Sin comensales"}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    minHeight: 142,
    padding: spacing.md,
    width: "47%"
  },
  free: {
    opacity: 0.5
  },
  occupied: {
    borderColor: colors.action
  },
  number: {
    color: colors.text,
    fontFamily: fonts.bodyBold,
    fontSize: 38
  },
  pill: {
    alignSelf: "flex-start",
    borderRadius: 20,
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 5,
    fontFamily: fonts.monoBold,
    fontSize: 12
  },
  busyPill: {
    backgroundColor: colors.action,
    color: colors.text
  },
  freePill: {
    backgroundColor: colors.chip,
    color: colors.muted
  },
  meta: {
    color: colors.muted,
    fontFamily: fonts.body,
    marginTop: spacing.sm
  }
});
