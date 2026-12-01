import { ActivityIndicator, Pressable, StyleSheet, Text } from "react-native";
import { colors, radii } from "../theme/colors";
import { fonts } from "../theme/type";

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  tone?: "action" | "paid" | "neutral";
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
        (disabled || loading) && styles.disabled
      ]}
    >
      {loading ? <ActivityIndicator color={colors.text} /> : <Text style={styles.label}>{label}</Text>}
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
  disabled: {
    opacity: 0.45
  },
  label: {
    color: colors.text,
    fontFamily: fonts.bodyBold,
    fontSize: 16
  }
});
