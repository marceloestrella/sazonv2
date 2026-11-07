import { useEffect } from "react";
import { Vibration } from "react-native";
import { actionTitle, isLate } from "../lib/pending";
import { useNotificationsStore } from "../store/notifications.store";
import { useQueueStore } from "../store/queue.store";

export function useLateWatcher() {
  useEffect(() => {
    // Only notify when a task crosses 5:00 while we watch; tasks that were
    // already late when they loaded stay red but don't fire a banner.
    const seenOnTime = new Set<string>();
    const checkPendingItems = () => {
      const items = useQueueStore.getState().items;
      for (const item of items) {
        if (!isLate(item)) {
          seenOnTime.add(item.id);
          continue;
        }
        if (!seenOnTime.has(item.id)) continue;
        const notifications = useNotificationsStore.getState();
        if (!notifications.markLate(item.id)) continue;
        notifications.show({
          id: `late-${item.id}-${Date.now()}`,
          itemId: item.id,
          title: `Ya va tarde · Mesa ${item.tableNumber}`,
          detail: `${actionTitle(item)} · lleva 5:00 sin resolverse`,
          color: "late",
          grouped: false
        });
        Vibration.vibrate([0, 180, 120, 180]);
      }
    };

    const timer = setInterval(checkPendingItems, 1000);
    checkPendingItems();
    return () => clearInterval(timer);
  }, []);
}
