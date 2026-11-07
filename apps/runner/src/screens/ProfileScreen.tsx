import { StyleSheet, Text, View } from "react-native";
import { PrimaryButton } from "../components/PrimaryButton";
import { Screen } from "../components/Screen";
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

export function ProfileScreen() {
  const { staff, activeShift, logout, isLoading } = useAuthStore();

  return (
    <Screen title="Perfil">
      {staff ? (
        <View style={styles.card}>
          <Text style={styles.name}>{staff.displayName}</Text>
          <Text style={styles.username}>@{staff.username}</Text>
          <View style={styles.row}>
            <InfoItem label="Rol" value={ROLE_LABELS[staff.role] ?? staff.role} />
            <InfoItem label="Estado" value={staff.status} />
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

      <PrimaryButton label="Cerrar sesión" onPress={() => void logout()} tone="neutral" loading={isLoading} />
    </Screen>
  );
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
  empty: {
    color: colors.muted,
    fontFamily: fonts.body
  }
});
