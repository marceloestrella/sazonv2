export type RootStackParamList = {
  ServerScan: undefined;
  Login: undefined;
  AppTabs: undefined;
};

export type RunnerTabsParamList = {
  PendingTab: undefined;
  TablesTab: undefined;
  ProfileTab: undefined;
};

export type QueueStackParamList = {
  Pending: { highlightId?: string; showAll?: boolean } | undefined;
  Collect: { itemId: string; from?: "tables" };
};

export type TablesStackParamList = {
  Tables: undefined;
  TableDetail: { tableId: string };
  Collect: { itemId: string; from?: "tables" };
};
