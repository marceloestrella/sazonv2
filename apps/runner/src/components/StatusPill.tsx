import { StyleSheet, Text } from "react-native";
import { colors, radii, spacing } from "../theme/colors";
import { fonts } from "../theme/type";

type StatusPillProps = {
  label: string;
  tone?: "action" | "paid" | "danger" | "neutral" | "kitchen";
};

export function StatusPill({ label, tone = "neutral" }: StatusPillProps) {
  return (
    <Text style={[styles.pill, styles[tone]]}>{label}</Text>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: "flex-start",
    borderRadius: radii.full,
    fontFamily: fonts.monoBold,
    fontSize: 12,
    overflow: "hidden",
    paddingHorizontal: spacing.sm,
    paddingVertical: 5
  },
  action: {
    backgroundColor: colors.action,
    color: colors.actionText
  },
  paid: {
    backgroundColor: colors.paid,
    color: colors.onStatus
  },
  danger: {
    backgroundColor: colors.danger,
    color: colors.onStatus
  },
  neutral: {
    backgroundColor: colors.chip,
    color: colors.muted
  },
  kitchen: {
    backgroundColor: colors.kitchen,
    color: colors.onStatus
  }
});
