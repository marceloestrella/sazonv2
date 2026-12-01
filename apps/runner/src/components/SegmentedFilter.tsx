import { Pressable, StyleSheet, Text, View } from "react-native";
import type { QueueFilter } from "../store/queue.store";
import { colors, spacing } from "../theme/colors";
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
  ["table", "Pendientes mesa", "tableCount"],
  ["kitchen", "Pendientes cocina", "kitchenCount"],
  ["all", "Todo", "allCount"]
];

export function SegmentedFilter(props: SegmentedFilterProps) {
  return (
    <View style={styles.row}>
      {options.map(([key, label, countKey]) => (
        <Pressable
          key={key}
          accessibilityRole="button"
          accessibilityState={{ selected: props.value === key }}
          onPress={() => props.onChange(key)}
          style={[styles.button, props.value === key && styles.active]}
        >
          <Text numberOfLines={1} style={[styles.text, props.value === key && styles.selected]}>
            {label}
          </Text>
          <Text style={[styles.count, props.value === key && styles.selected]}>{props[countKey]}</Text>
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
    borderRadius: 8,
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
    fontSize: 15
  },
  selected: {
    color: colors.text
  }
});
