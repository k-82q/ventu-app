import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider, fonts, themes } from "@/theme/theme.native";
import { ThemePreferenceProvider, useThemePreference } from "@/theme/theme-preference";
import { ToastProvider } from "@/theme/toast";
import { Platform, View, useColorScheme } from "react-native";

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
});

export default function RootLayout() {
  const [loaded] = useFonts(fonts);

  React.useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemePreferenceProvider>
          <ThemedApp />
        </ThemePreferenceProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

/** Resuelve el modo efectivo: la preferencia manda sobre el sistema. */
function ThemedApp() {
  const system = useColorScheme();
  const { preference } = useThemePreference();
  const mode = preference === "system" ? (system === "dark" ? "dark" : "light") : preference;
  const c = themes[mode];

  const app = (
    <ThemeProvider mode={mode}>
      <ToastProvider>
        <StatusBar style={mode === "dark" ? "light" : "dark"} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: c.background },
          }}
        />
      </ToastProvider>
    </ThemeProvider>
  );

  /* En web la app no debe estirarse al ancho del navegador: se centra
     en un marco de móvil (430pt). En iOS/Android no cambia nada. */
  if (Platform.OS === "web") {
    return (
      <View style={{ flex: 1, alignItems: "center", backgroundColor: mode === "dark" ? "#0B0F0D" : "#E7E9E8" }}>
        <View style={{ flex: 1, width: "100%", maxWidth: 430, backgroundColor: c.background }}>
          {app}
        </View>
      </View>
    );
  }

  return app;
}
