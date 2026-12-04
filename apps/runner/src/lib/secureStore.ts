import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const TOKEN_KEY = "sazon.runner.jwt";
const SERVER_URL_KEY = "sazon.runner.serverUrl";

function getWebStorage() {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

async function getItem(key: string) {
  if (Platform.OS === "web") {
    try {
      return getWebStorage()?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  return SecureStore.getItemAsync(key);
}

async function setItem(key: string, value: string) {
  if (Platform.OS === "web") {
    try {
      getWebStorage()?.setItem(key, value);
    } catch {
      // Browser storage may be unavailable or disabled.
    }
    return;
  }

  await SecureStore.setItemAsync(key, value);
}

async function deleteItem(key: string) {
  if (Platform.OS === "web") {
    try {
      getWebStorage()?.removeItem(key);
    } catch {
      // Browser storage may be unavailable or disabled.
    }
    return;
  }

  await SecureStore.deleteItemAsync(key);
}

export async function getStoredServerUrl() {
  return getItem(SERVER_URL_KEY);
}

export async function storeServerUrl(url: string) {
  await setItem(SERVER_URL_KEY, url);
}

export async function clearStoredServerUrl() {
  await deleteItem(SERVER_URL_KEY);
}

export async function getStoredToken() {
  return getItem(TOKEN_KEY);
}

export async function storeToken(token: string) {
  await setItem(TOKEN_KEY, token);
}

export async function clearStoredToken() {
  await deleteItem(TOKEN_KEY);
}
