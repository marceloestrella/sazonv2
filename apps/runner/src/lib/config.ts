// The sazonv2 backend (or the web server in front of it, which proxies /api
// and /socket.io). `localhost` works for the iOS Simulator / Android Emulator;
// a physical device running Expo Go needs the computer's LAN address via
// EXPO_PUBLIC_API_URL.
const DEFAULT_API_URL = "http://localhost:4001";

export function getApiBaseUrl() {
  return process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API_URL;
}

/** Pins the runner to one branch; otherwise the user's first branch is used. */
export function getConfiguredBranchId(): string | null {
  return process.env.EXPO_PUBLIC_BRANCH_ID || null;
}
