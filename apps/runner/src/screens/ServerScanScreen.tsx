import { useRef, useState } from "react";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { PrimaryButton } from "../components/PrimaryButton";
import { Screen } from "../components/Screen";
import { useAuthStore } from "../store/auth.store";
import { colors, radii, spacing } from "../theme/colors";
import { fonts } from "../theme/type";

export function ServerScanScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [manualUrl, setManualUrl] = useState("");
  const [scanHandled, setScanHandled] = useState(false);
  const scanLock = useRef(false);
  const { setServer, serverError, isSettingServer } = useAuthStore();

  const connect = async (url: string) => {
    await setServer(url);
  };

  const onBarcodeScanned = (result: { data: string }) => {
    if (scanLock.current || isSettingServer) return;
    scanLock.current = true;
    setScanHandled(true);
    void connect(result.data);
  };

  const retryScan = () => {
    scanLock.current = false;
    setScanHandled(false);
  };

  return (
    <Screen
      title="Conectar servidor"
      subtitle="Escanea el QR del servidor para comenzar. El código debe contener solo la URL."
    >
      {permission?.granted ? (
        <View style={styles.cameraFrame}>
          <CameraView
            style={styles.camera}
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={scanHandled ? undefined : onBarcodeScanned}
          />
        </View>
      ) : permission ? (
        <View style={styles.permissionPanel}>
          <Text style={styles.permissionText}>
            {permission.canAskAgain
              ? "Permite el acceso a la cámara para escanear el QR."
              : "El acceso a la cámara está desactivado. Actívalo en los ajustes del dispositivo."}
          </Text>
          <PrimaryButton
            label={permission.canAskAgain ? "Permitir cámara" : "Abrir ajustes"}
            onPress={() => {
              if (permission.canAskAgain) void requestPermission();
              else void Linking.openSettings();
            }}
          />
        </View>
      ) : (
        <Text style={styles.permissionText}>Preparando cámara…</Text>
      )}

      {scanHandled && !isSettingServer ? (
        <Pressable accessibilityRole="button" onPress={retryScan}>
          <Text style={styles.link}>Reintentar escaneo</Text>
        </Pressable>
      ) : null}

      {isSettingServer ? (
        <Text style={styles.status}>Conectando…</Text>
      ) : serverError ? (
        <Text accessibilityRole="alert" style={styles.error}>{serverError}</Text>
      ) : null}

      <View style={styles.manualSection}>
        <Text style={styles.sectionTitle}>O escribe la URL</Text>
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          onChangeText={setManualUrl}
          placeholder="https://servidor.ejemplo.com"
          placeholderTextColor={colors.muted}
          style={styles.input}
          value={manualUrl}
        />
        <PrimaryButton
          disabled={!manualUrl.trim()}
          label="Conectar"
          loading={isSettingServer}
          onPress={() => void connect(manualUrl)}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  cameraFrame: {
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    height: 260,
    overflow: "hidden"
  },
  camera: {
    flex: 1
  },
  permissionPanel: {
    gap: spacing.md
  },
  permissionText: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: 15
  },
  status: {
    color: colors.action,
    fontFamily: fonts.bodySemi,
    fontSize: 16
  },
  error: {
    color: colors.danger,
    fontFamily: fonts.bodySemi,
    fontSize: 15
  },
  link: {
    color: colors.action,
    fontFamily: fonts.bodySemi,
    fontSize: 15
  },
  manualSection: {
    gap: spacing.sm
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: fonts.bodySemi,
    fontSize: 17
  },
  input: {
    backgroundColor: colors.input,
    borderColor: colors.inputBorder,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 16,
    minHeight: 52,
    paddingHorizontal: spacing.md
  }
});
