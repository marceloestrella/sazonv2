import { useEffect } from "react";
import { ActivityIndicator, StatusBar, StyleSheet, View } from "react-native";
import { useFonts } from "expo-font";
import { Geist_400Regular, Geist_600SemiBold, Geist_700Bold } from "@expo-google-fonts/geist";
import { GeistMono_500Medium, GeistMono_700Bold } from "@expo-google-fonts/geist-mono";
import { RootNavigator } from "./src/navigation/RootNavigator";
import { useAuthStore } from "./src/store/auth.store";
import { colors } from "./src/theme/colors";

export default function App() {
  const { bootstrap, isBootstrapping } = useAuthStore();
  const [fontsLoaded] = useFonts({
    Geist_400Regular,
    Geist_600SemiBold,
    Geist_700Bold,
    GeistMono_500Medium,
    GeistMono_700Bold
  });

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  if (!fontsLoaded || isBootstrapping) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.action} />
      </View>
    );
  }

  return (
    <>
      <StatusBar backgroundColor={colors.bg} barStyle="light-content" />
      <RootNavigator />
    </>
  );
}

const styles = StyleSheet.create({
  loading: {
    alignItems: "center",
    backgroundColor: colors.bg,
    flex: 1,
    justifyContent: "center"
  }
});
