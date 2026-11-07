export type RootStackParamList = {
  Login: undefined;
  AppTabs: undefined;
};

export type RunnerTabsParamList = {
  PendingTab: undefined;
  TablesTab: undefined;
  ProfileTab: undefined;
};

export type QueueStackParamList = {
  Pending: { highlightId?: number; showAll?: boolean } | undefined;
  Collect: { itemId: number };
};

export type TablesStackParamList = {
  Tables: undefined;
  TableDetail: { tableId: number };
};
