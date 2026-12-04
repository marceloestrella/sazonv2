import Constants from "expo-constants";
import { StyleSheet, Text, View } from "react-native";
import { PrimaryButton } from "../components/PrimaryButton";
import { Screen } from "../components/Screen";
import { StatusPill } from "../components/StatusPill";
import { confirm } from "../lib/confirm";
import { formatClock } from "../lib/time";
import { useAuthStore } from "../store/auth.store";
import { colors, radii, spacing } from "../theme/colors";
import { fonts } from "../theme/type";

const ROLE_LABELS: Record<string, string> = {
  runner: "Runner",
  cashier: "Cajero",
  manager: "Gerente",
  admin: "Administrador"
};
const STATUS_LABELS: Record<string, string> = {
  active: "Activo",
  inactive: "Inactivo",
  suspended: "Suspendido",
  disabled: "Desactivado"
};

function getVersionLabel() {
  const version = Constants.expoConfig?.version;
  if (!version) return null;
  const build = Constants.expoConfig?.android?.versionCode ?? Constants.expoConfig?.ios?.buildNumber;
  return build ? `Versión ${version} (${build})` : `Versión ${version}`;
}

export function ProfileScreen() {
  const versionLabel = getVersionLabel();
  const { staff, activeShift, logout, clearServer, serverUrl, isLoading } = useAuthStore();

  const changeServer = async () => {
    await logout();
    await clearServer();
  };

  return (
    <Screen title="Perfil">
      {staff ? (
        <View style={styles.card}>
          <View style={styles.identity}>
            <View style={styles.avatar}>
              <Text style={styles.initials}>{initials(staff.displayName)}</Text>
            </View>
            <View style={styles.person}>
              <Text style={styles.name}>{staff.displayName}</Text>
              <Text style={styles.username}>@{staff.username}</Text>
              <StatusPill
                label={STATUS_LABELS[staff.status.toLowerCase()] ?? staff.status}
                tone={staff.status.toLowerCase() === "active" ? "paid" : "neutral"}
              />
            </View>
          </View>
          <View style={styles.row}>
            <InfoItem label="Rol" value={ROLE_LABELS[staff.role] ?? staff.role} />
          </View>
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Turno</Text>
        {activeShift ? (
          <View style={styles.row}>
            <InfoItem label="Turno" value={activeShift.name} />
            <InfoItem label="Abierto" value={formatClock(activeShift.openedAt)} />
          </View>
        ) : (
          <Text style={styles.empty}>Sin turno activo</Text>
        )}
      </View>

      <PrimaryButton
        label="Cerrar sesión"
        onPress={() => confirm("Cerrar sesión", "¿Quieres cerrar la sesión actual?", () => void logout(), {
          confirmLabel: "Cerrar sesión",
          destructive: true
        })}
        tone="danger"
        loading={isLoading}
      />
      <PrimaryButton
        label="Cambiar servidor"
        onPress={() => confirm("Cambiar servidor", "Se cerrará la sesión actual. ¿Quieres continuar?", () => void changeServer(), {
          confirmLabel: "Cambiar",
          destructive: true
        })}
        tone="danger"
        disabled={!serverUrl}
      />
      {versionLabel ? <Text style={styles.version}>{versionLabel}</Text> : null}
    </Screen>
  );
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toLocaleUpperCase("es-MX") || "?";
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoItem}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    gap: spacing.md,
    padding: spacing.lg
  },
  name: {
    color: colors.text,
    fontFamily: fonts.bodyBold,
    fontSize: 22
  },
  identity: {
    alignItems: "center",
    flexDirection: "row",
    gap: spacing.md
  },
  avatar: {
    alignItems: "center",
    backgroundColor: colors.chip,
    borderColor: colors.action,
    borderRadius: radii.full,
    borderWidth: 1,
    height: 64,
    justifyContent: "center",
    width: 64
  },
  initials: {
    color: colors.action,
    fontFamily: fonts.bodyBold,
    fontSize: 23
  },
  person: {
    flex: 1,
    gap: spacing.xs
  },
  username: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: 15
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: fonts.bodySemi,
    fontSize: 17
  },
  row: {
    flexDirection: "row",
    gap: spacing.lg
  },
  infoItem: {
    gap: spacing.xs
  },
  infoLabel: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: 13
  },
  infoValue: {
    color: colors.text,
    fontFamily: fonts.bodySemi,
    fontSize: 16
  },
  version: {
    color: colors.muted,
    fontFamily: fonts.body,
    fontSize: 12,
    textAlign: "center"
  },
  empty: {
    color: colors.muted,
    fontFamily: fonts.body
  }
});
