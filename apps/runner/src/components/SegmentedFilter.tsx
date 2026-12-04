import { Pressable, StyleSheet, Text, View } from "react-native";
import type { QueueFilter } from "../store/queue.store";
import { colors, radii, spacing } from "../theme/colors";
import { fonts } from "../theme/type";

type SegmentedFilterProps = {
  value: QueueFilter;
  onChange(value: QueueFilter): void;
  tableCount: number;
  kitchenCount: number;
  allCount: number;
};

type CountKey = "tableCount" | "kitchenCount" | "allCount";
const options: [QueueFilter, string, CountKey][] = [
  ["table", "Mesa", "tableCount"],
  ["kitchen", "Cocina", "kitchenCount"],
  ["all", "Todo", "allCount"]
];

export function SegmentedFilter(props: SegmentedFilterProps) {
  return (
    <View style={styles.row}>
      {options.map(([key, label, countKey]) => (
        <Pressable
          key={key}
          accessibilityRole="tab"
          accessibilityState={{ selected: props.value === key }}
          onPress={() => props.onChange(key)}
          style={[styles.button, props.value === key && styles.active]}
        >
          <Text numberOfLines={1} style={[styles.text, props.value === key && styles.selected]}>
            {label}
          </Text>
          <View style={[styles.countBadge, props.value === key && styles.activeCountBadge]}>
            <Text style={[styles.count, props.value === key && styles.activeCount]}>{props[countKey]}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: spacing.xs
  },
  button: {
    alignItems: "center",
    backgroundColor: colors.chip,
    borderRadius: radii.sm,
    flex: 1,
    justifyContent: "center",
    minHeight: 44,
    paddingHorizontal: 5
  },
  active: {
    backgroundColor: colors.action
  },
  text: {
    color: colors.muted,
    fontFamily: fonts.bodySemi,
    fontSize: 11
  },
  count: {
    color: colors.muted,
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    textAlign: "center"
  },
  countBadge: {
    alignItems: "center",
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.full,
    justifyContent: "center",
    minHeight: 20,
    minWidth: 24,
    paddingHorizontal: 4
  },
  activeCountBadge: {
    backgroundColor: colors.actionText
  },
  activeCount: {
    color: colors.action
  },
  selected: {
    color: colors.actionText
  }
});
