import { useRef, useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { BrandLogo } from "../components/BrandLogo";
import { Icon } from "../components/Icon";
import { PrimaryButton } from "../components/PrimaryButton";
import { useAuthStore } from "../store/auth.store";
import { colors, radii, spacing } from "../theme/colors";
import { fonts } from "../theme/type";

export function LoginScreen() {
  const { login, isLoading, error, serverUrl, clearServer } = useAuthStore();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const passwordRef = useRef<TextInput>(null);
  const submit = () => {
    if (!isLoading && username && password) void login(username, password);
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
      <View style={styles.panel}>
        <View>
          <BrandLogo height={48} />
          <Text style={styles.title}>Runner</Text>
        </View>
        {serverUrl ? (
          <View style={styles.serverInfo}>
            <View style={styles.serverChip}>
              <Text numberOfLines={1} ellipsizeMode="middle" style={styles.serverLabel}>
                Servidor · {serverUrl}
              </Text>
            </View>
            <Pressable accessibilityRole="button" onPress={() => void clearServer()} style={styles.serverChange}>
              <Text style={styles.link}>Cambiar servidor</Text>
            </Pressable>
          </View>
        ) : null}
        <View style={styles.form}>
          <TextInput
            autoCapitalize="none"
            autoComplete="email"
            accessibilityLabel="Correo o teléfono"
            keyboardType="email-address"
            onChangeText={setUsername}
            onSubmitEditing={() => passwordRef.current?.focus()}
            placeholder="Correo o teléfono"
            placeholderTextColor={colors.muted}
            returnKeyType="next"
            blurOnSubmit={false}
            style={styles.input}
            textContentType="username"
            value={username}
          />
          <View style={styles.passwordField}>
            <TextInput
              ref={passwordRef}
              accessibilityLabel="Contraseña"
              autoComplete="current-password"
              onChangeText={setPassword}
              onSubmitEditing={submit}
              placeholder="Contraseña"
              placeholderTextColor={colors.muted}
              returnKeyType="go"
              secureTextEntry={!showPassword}
              style={[styles.input, styles.passwordInput]}
              textContentType="password"
              value={password}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
              accessibilityState={{ selected: showPassword }}
              onPress={() => setShowPassword((visible) => !visible)}
              style={styles.passwordToggle}
            >
              <Icon color={colors.muted} name={showPassword ? "eye-off" : "eye"} size={21} />
            </Pressable>
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>
        <PrimaryButton
          disabled={!username || !password}
          label="Entrar"
          loading={isLoading}
          onPress={submit}
        />
      </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.bg,
    flex: 1
  },
  content: {
    flexGrow: 1,
    justifyContent: "flex-end",
    padding: spacing.lg
  },
  panel: {
    gap: spacing.xl,
    paddingBottom: spacing.xl
  },
  title: {
    color: colors.text,
    fontFamily: fonts.bodyBold,
    fontSize: 46
  },
  form: {
    gap: spacing.sm
  },
  serverInfo: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.sm
  },
  serverChip: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.full,
    borderWidth: 1,
    flex: 1,
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: spacing.md
  },
  serverLabel: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: 12
  },
  serverChange: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44
  },
  link: {
    color: colors.action,
    fontFamily: fonts.bodySemi,
    fontSize: 15
  },
  input: {
    backgroundColor: colors.input,
    borderColor: colors.inputBorder,
    borderRadius: radii.md,
    borderWidth: 1,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 18,
    minHeight: 54,
    paddingHorizontal: spacing.md
  },
  passwordField: {
    alignItems: "center",
    flexDirection: "row"
  },
  passwordInput: {
    flex: 1,
    paddingRight: 54
  },
  passwordToggle: {
    alignItems: "center",
    justifyContent: "center",
    marginLeft: -48,
    minHeight: 48,
    minWidth: 48
  },
  error: {
    color: colors.danger,
    fontFamily: fonts.bodySemi
  }
});
