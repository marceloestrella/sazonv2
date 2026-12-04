import { useEffect } from "react";
import { StatusBar, StyleSheet, View } from "react-native";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { Geist_400Regular, Geist_600SemiBold, Geist_700Bold } from "@expo-google-fonts/geist";
import { GeistMono_500Medium, GeistMono_700Bold } from "@expo-google-fonts/geist-mono";
import { RootNavigator } from "./src/navigation/RootNavigator";
import { useAuthStore } from "./src/store/auth.store";
import { colors } from "./src/theme/colors";

void SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 300, fade: true });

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

  const ready = fontsLoaded && !isBootstrapping;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) {
    return <View style={styles.loading} />;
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
    backgroundColor: colors.bg,
    flex: 1
  }
});
