import { Pressable, StyleSheet, Text, View } from "react-native";
import { formatMoney } from "../lib/money";
import { colors, radii, spacing } from "../theme/colors";
import { fonts } from "../theme/type";
import type { StaffAlert } from "../types/api";

type AlertBannerProps = {
  alert: StaffAlert;
  onGo: () => void;
  onDismiss: () => void;
};

export function AlertBanner({ alert, onGo, onDismiss }: AlertBannerProps) {
  const message =
    alert.type === "pending_cash"
      ? `Efectivo pendiente ${formatMoney(alert.amountCents ?? 0)}`
      : `${alert.count ?? 0} tareas tarde`;

  return (
    <View style={styles.banner}>
      <Text style={styles.text}>{message}</Text>
      <Pressable onPress={onGo} style={styles.go}>
        <Text style={styles.goLabel}>Ir</Text>
      </Pressable>
      <Pressable onPress={onDismiss} style={styles.close}>
        <Text style={styles.closeLabel}>x</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    alignItems: "center",
    backgroundColor: colors.danger,
    borderRadius: radii.md,
    flexDirection: "row",
    gap: spacing.sm,
    left: spacing.lg,
    minHeight: 52,
    paddingHorizontal: spacing.md,
    position: "absolute",
    right: spacing.lg,
    top: 54,
    zIndex: 20
  },
  text: {
    color: colors.onStatus,
    flex: 1,
    fontFamily: fonts.bodyBold,
    fontSize: 14
  },
  go: {
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 8
  },
  goLabel: {
    color: colors.onStatus,
    fontFamily: fonts.bodyBold
  },
  close: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    minWidth: 44
  },
  closeLabel: {
    color: colors.onStatus,
    fontFamily: fonts.bodyBold,
    fontSize: 18
  }
});
