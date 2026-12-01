import { useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from "react-native";
import { PrimaryButton } from "../components/PrimaryButton";
import { useAuthStore } from "../store/auth.store";
import { colors, radii, spacing } from "../theme/colors";
import { fonts } from "../theme/type";

export function LoginScreen() {
  const { login, isLoading, error } = useAuthStore();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.screen}>
      <View style={styles.panel}>
        <View>
          <Text style={styles.brand}>Sazon</Text>
          <Text style={styles.title}>Runner</Text>
        </View>
        <View style={styles.form}>
          <TextInput
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            onChangeText={setUsername}
            placeholder="Correo o teléfono"
            placeholderTextColor={colors.muted}
            style={styles.input}
            value={username}
          />
          <TextInput
            onChangeText={setPassword}
            placeholder="Contraseña"
            placeholderTextColor={colors.muted}
            secureTextEntry
            style={styles.input}
            value={password}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
        <PrimaryButton
          disabled={!username || !password}
          label="Entrar"
          loading={isLoading}
          onPress={() => void login(username, password)}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.bg,
    flex: 1,
    justifyContent: "flex-end",
    padding: spacing.lg
  },
  panel: {
    gap: spacing.xl,
    paddingBottom: spacing.xl
  },
  brand: {
    color: colors.action,
    fontFamily: fonts.monoBold,
    fontSize: 18,
    textTransform: "uppercase"
  },
  title: {
    color: colors.text,
    fontFamily: fonts.bodyBold,
    fontSize: 46
  },
  form: {
    gap: spacing.sm
  },
  input: {
    backgroundColor: colors.input,
    borderColor: colors.border,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 18,
    minHeight: 54,
    paddingHorizontal: spacing.md
  },
  error: {
    color: colors.danger,
    fontFamily: fonts.bodySemi
  }
});
