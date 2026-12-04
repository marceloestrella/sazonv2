import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { colors, radii } from "../theme/colors";
import { fonts } from "../theme/type";

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  tone?: "action" | "paid" | "neutral" | "danger";
};

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  loading = false,
  tone = "action"
}: PrimaryButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={[
        styles.button,
        tone === "paid" && styles.paid,
        tone === "neutral" && styles.neutral,
        tone === "danger" && styles.danger,
        (disabled || loading) && styles.disabled
      ]}
    >
      {loading ? (
        <ActivityIndicator color={tone === "neutral" ? colors.text : tone === "action" ? colors.actionText : colors.onStatus} />
      ) : (
        <Text
          style={[
            styles.label,
            tone === "neutral" ? styles.neutralLabel : tone === "action" ? styles.actionLabel : styles.statusLabel
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    backgroundColor: colors.action,
    borderRadius: radii.md,
    justifyContent: "center",
    minHeight: 52,
    paddingHorizontal: 18
  },
  paid: {
    backgroundColor: colors.paid
  },
  neutral: {
    backgroundColor: colors.surfaceRaised
  },
  danger: {
    backgroundColor: colors.danger
  },
  disabled: {
    opacity: 0.45
  },
  label: {
    fontFamily: fonts.bodyBold,
    fontSize: 16
  },
  actionLabel: {
    color: colors.actionText
  },
  statusLabel: {
    color: colors.onStatus
  },
  neutralLabel: {
    color: colors.text
  }
});
