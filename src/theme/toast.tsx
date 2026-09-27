/**
 * Toast — respuesta breve del sistema.
 * ---------------------------------------------------------------
 * Dos trabajos: (1) que ningún control quede en silencio mientras
 * su flujo real aún no existe, y (2) servir de región viva para
 * lectores de pantalla (`accessibilityLiveRegion` + role alert).
 * Sube desde abajo, respeta área segura y se va solo.
 */

import React, { createContext, useCallback, useContext, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Platform, Text as RNText, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme, elevation } from "./theme.native";
import { radius, space } from "./tokens";

type ShowToast = (message: string) => void;

const ToastContext = createContext<ShowToast>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const [opacity] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback<ShowToast>(
    (msg) => {
      setMessage(msg);
      // Anuncio explícito en iOS, donde accessibilityLiveRegion no aplica.
      if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(msg);
      Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }).start();
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(
          ({ finished }) => {
            if (finished) setMessage(null);
          },
        );
      }, 2600);
    },
    [opacity],
  );

  return (
    <ToastContext.Provider value={show}>
      {children}
      {message !== null ? <ToastView opacity={opacity} message={message} /> : null}
    </ToastContext.Provider>
  );
}

function ToastView({ opacity, message }: { opacity: Animated.Value; message: string }) {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={{
        position: "absolute",
        left: space[4],
        right: space[4],
        bottom: insets.bottom + 76,
        opacity,
        alignItems: "center",
      }}
    >
      <View
        style={[
          {
            maxWidth: 360,
            paddingVertical: space[2] + 2,
            paddingHorizontal: space[4],
            borderRadius: radius.control,
            backgroundColor: c.foreground,
          },
          elevation.overlay,
        ]}
      >
        <RNText
          style={{ color: c.background, fontFamily: "Inter-Bold", fontSize: 13.5, textAlign: "center" }}
        >
          {message}
        </RNText>
      </View>
    </Animated.View>
  );
}
