import { NavigationContainer, useNavigation } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { View } from "react-native";
import { AlertBanner } from "../components/AlertBanner";
import { PendingBanner } from "../components/PendingBanner";
import { useLateWatcher } from "../hooks/useLateWatcher";
import { useRunnerHub } from "../hooks/useRunnerHub";
import { CollectScreen } from "../screens/CollectScreen";
import { LoginScreen } from "../screens/LoginScreen";
import { PendingScreen } from "../screens/PendingScreen";
import { ProfileScreen } from "../screens/ProfileScreen";
import { TableDetailScreen } from "../screens/TableDetailScreen";
import { TablesScreen } from "../screens/TablesScreen";
import { useAuthStore } from "../store/auth.store";
import { useNotificationsStore } from "../store/notifications.store";
import { useQueueStore } from "../store/queue.store";
import { useRealtimeStore } from "../store/realtime.store";
import { colors } from "../theme/colors";
import { fonts } from "../theme/type";
import type {
  QueueStackParamList,
  RootStackParamList,
  RunnerTabsParamList,
  TablesStackParamList
} from "./types";

const RootStack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator<RunnerTabsParamList>();
const PendingStack = createNativeStackNavigator<QueueStackParamList>();
const TablesStack = createNativeStackNavigator<TablesStackParamList>();

function PendingNavigator() {
  return (
    <PendingStack.Navigator screenOptions={{ headerShown: false }}>
      <PendingStack.Screen name="Pending" component={PendingScreen} />
      <PendingStack.Screen name="Collect" component={CollectScreen} />
    </PendingStack.Navigator>
  );
}

function TablesNavigator() {
  return (
    <TablesStack.Navigator screenOptions={{ headerShown: false }}>
      <TablesStack.Screen name="Tables" component={TablesScreen} />
      <TablesStack.Screen name="TableDetail" component={TableDetailScreen} />
    </TablesStack.Navigator>
  );
}

function AppTabs() {
  const count = useQueueStore((state) => state.items.length);
  return (
    <Tabs.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          minHeight: 64
        },
        tabBarIcon: () => <View />,
        tabBarLabelStyle: { color: colors.muted, fontFamily: fonts.bodySemi }
      }}
    >
      <Tabs.Screen
        name="PendingTab"
        component={PendingNavigator}
        options={{
          tabBarLabel: "Pendientes",
          tabBarBadge: count || undefined,
          tabBarBadgeStyle: { backgroundColor: colors.action, color: colors.text }
        }}
      />
      <Tabs.Screen name="TablesTab" component={TablesNavigator} options={{ tabBarLabel: "Mesas" }} />
      <Tabs.Screen name="ProfileTab" component={ProfileScreen} options={{ tabBarLabel: "Perfil" }} />
    </Tabs.Navigator>
  );
}

function openPending(navigation: any, notification: { itemId: number | null; grouped: boolean }) {
  navigation.navigate("AppTabs", {
    screen: "PendingTab",
    params: {
      screen: "Pending",
      params: {
        highlightId: notification.itemId ?? undefined,
        showAll: notification.grouped
      }
    }
  });
}

function RootContent() {
  const { token } = useAuthStore();
  const { alert, dismissAlert } = useRealtimeStore();
  const notifications = useNotificationsStore();
  const navigation = useNavigation<any>();
  useRunnerHub(token);
  useLateWatcher();

  return (
    <>
      <RootStack.Navigator screenOptions={{ headerShown: false }}>
        {token ? (
          <RootStack.Screen name="AppTabs" component={AppTabs} />
        ) : (
          <RootStack.Screen name="Login" component={LoginScreen} />
        )}
      </RootStack.Navigator>
      {notifications.current ? (
        <PendingBanner
          notification={notifications.current}
          onDismiss={notifications.dismiss}
          onView={() => {
            const notice = notifications.current;
            notifications.dismiss();
            if (notice) openPending(navigation, notice);
          }}
        />
      ) : null}
      {alert ? (
        <AlertBanner
          alert={alert}
          onDismiss={dismissAlert}
          onGo={() => navigation.navigate("AppTabs")}
        />
      ) : null}
    </>
  );
}

export function RootNavigator() {
  return (
    <NavigationContainer>
      <RootContent />
    </NavigationContainer>
  );
}
