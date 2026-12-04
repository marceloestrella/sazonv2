import { Alert, Platform } from "react-native";

type NotifyOptions = { buttonLabel?: string };
type ConfirmOptions = { confirmLabel?: string; cancelLabel?: string; destructive?: boolean };

export function notify(title: string, message: string, onClose?: () => void, options: NotifyOptions = {}) {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") window.alert(`${title}\n\n${message}`);
    onClose?.();
    return;
  }
  Alert.alert(title, message, [{ text: options.buttonLabel ?? "Aceptar", onPress: onClose }]);
}

export function confirm(title: string, message: string, onOk: () => void, options: ConfirmOptions = {}) {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined" && window.confirm(`${title}\n\n${message}`)) onOk();
    return;
  }
  Alert.alert(title, message, [
    { text: options.cancelLabel ?? "Cancelar", style: "cancel" },
    {
      text: options.confirmLabel ?? "Confirmar",
      style: options.destructive ? "destructive" : "default",
      onPress: onOk
    }
  ]);
}
