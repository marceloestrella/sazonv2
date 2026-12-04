import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon, type IconName } from "./Icon";
import { colors, radii, spacing } from "../theme/colors";
import { fonts } from "../theme/type";

type EmptyStateProps = {
  icon?: IconName;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function EmptyState({
  icon = "list",
  title,
  description,
  actionLabel,
  onAction
}: EmptyStateProps) {
  return (
    <View style={styles.container}>
      <View style={styles.icon}>
        <Icon color={colors.action} name={icon} size={28} />
      </View>
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {actionLabel && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} style={styles.action}>
          <Icon color={colors.action} name="refresh" size={18} />
          <Text style={styles.actionText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    flex: 1,
    gap: spacing.sm,
    justifyContent: "center",
    padding: spacing.lg
  },
  icon: {
    alignItems: "center",
    backgroundColor: colors.chip,
    borderRadius: radii.full,
    height: 56,
    justifyContent: "center",
    width: 56
  },
  title: {
    color: colors.text,
    fontFamily: fonts.bodyBold,
    fontSize: 17,
    textAlign: "center"
  },
  description: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: 14,
    textAlign: "center"
  },
  action: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.xs,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: spacing.sm
  },
  actionText: {
    color: colors.action,
    fontFamily: fonts.bodySemi,
    fontSize: 15
  }
});
