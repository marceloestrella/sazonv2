import { Pressable, StyleSheet, Text, View } from "react-native";
import type { PendingNotice } from "../store/notifications.store";
import { colors, radii, spacing } from "../theme/colors";
import { fonts } from "../theme/type";

type PendingBannerProps = {
  notification: PendingNotice;
  onDismiss(): void;
  onView(): void;
};

export function PendingBanner({ notification, onDismiss, onView }: PendingBannerProps) {
  const backgroundColor = notification.color === "kitchen"
    ? colors.kitchen
    : notification.color === "late"
      ? colors.danger
      : colors.action;
  const textColor = notification.color === "table" ? colors.actionText : colors.onStatus;

  return (
    <View accessibilityLiveRegion="polite" style={[styles.banner, { backgroundColor }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ver pendiente"
        onPress={onView}
        style={styles.message}
      >
        <Text numberOfLines={1} style={[styles.title, { color: textColor }]}>
          {notification.title}
        </Text>
        <Text numberOfLines={1} style={[styles.detail, { color: textColor }]}>
          {notification.detail}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Cerrar aviso"
        onPress={onDismiss}
        style={styles.close}
      >
        <Text style={[styles.title, { color: textColor }]}>×</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    alignItems: "center",
    borderRadius: radii.sm,
    flexDirection: "row",
    height: 68,
    left: 14,
    paddingHorizontal: spacing.md,
    position: "absolute",
    right: 14,
    top: 46,
    zIndex: 50
  },
  message: {
    flex: 1,
    justifyContent: "center",
    minHeight: 44
  },
  title: {
    color: colors.text,
    fontFamily: fonts.bodyBold,
    fontSize: 15
  },
  detail: {
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 13
  },
  close: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    minWidth: 44
  }
});
