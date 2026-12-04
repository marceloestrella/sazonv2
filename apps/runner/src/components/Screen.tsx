import type { ReactNode } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Icon } from "./Icon";
import { colors, spacing } from "../theme/colors";
import { fonts } from "../theme/type";

type ScreenProps = {
  title: string;
  subtitle?: string;
  children: ReactNode;
  scroll?: boolean;
  onBack?: () => void;
  backLabel?: string;
  right?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
};

export function Screen({
  title,
  subtitle,
  children,
  scroll = true,
  onBack,
  backLabel,
  right,
  refreshing = false,
  onRefresh
}: ScreenProps) {
  const content = (
    <View style={styles.content}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          {onBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={backLabel ?? "Volver"}
              hitSlop={8}
              onPress={onBack}
              style={styles.back}
            >
              <Icon name="chevron-left" color={colors.text} size={24} />
              {backLabel ? <Text style={styles.backLabel}>{backLabel}</Text> : null}
            </Pressable>
          ) : null}
          <Text style={styles.title}>{title}</Text>
          {right ? <View style={styles.right}>{right}</View> : null}
        </View>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {children}
    </View>
  );

  return (
    <SafeAreaView style={styles.safe}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={onRefresh ? (
            <RefreshControl
              colors={[colors.action]}
              onRefresh={onRefresh}
              refreshing={refreshing}
              tintColor={colors.action}
            />
          ) : undefined}
        >
          {content}
        </ScrollView>
      ) : content}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg
  },
  scroll: {
    flexGrow: 1
  },
  content: {
    flex: 1,
    padding: spacing.lg,
    gap: spacing.lg
  },
  header: {
    gap: spacing.xs
  },
  titleRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.xs
  },
  back: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    minHeight: 44,
    minWidth: 44
  },
  backLabel: {
    color: colors.text,
    fontFamily: fonts.bodySemi,
    fontSize: 14
  },
  right: {
    alignItems: "center",
    justifyContent: "center",
    marginLeft: "auto",
    minHeight: 44
  },
  title: {
    color: colors.text,
    fontFamily: fonts.bodyBold,
    flexShrink: 1,
    fontSize: 30
  },
  subtitle: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: 15
  }
});
