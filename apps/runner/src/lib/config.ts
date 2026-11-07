// `localhost` is useful for iOS Simulator / Android Emulator. A physical device
// running Expo Go must use the computer's LAN address via EXPO_PUBLIC_API_URL.
const DEFAULT_API_URL = "http://localhost:5245";

export function getApiBaseUrl() {
  return process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API_URL;
}

export function getHubUrl(path: string) {
  return `${getApiBaseUrl().replace(/\/$/, "")}${path}`;
}
