/**
 * Navegación inferior del cliente: 4 destinos máximo (DESIGN-RULES §9).
 */

import React from "react";
import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Calendar, House, MessageCircle, User } from "lucide-react-native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";

export default function TabsLayout() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  /* Piso al área segura: sin él la barra queda pegada al borde
     inferior (en web el inset es 0). */
  const bottom = Math.max(insets.bottom, space[3]);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.mutedForeground,
        tabBarStyle: {
          backgroundColor: c.card,
          borderTopWidth: 1,
          borderTopColor: c.border,
          height: 58 + bottom,
          paddingTop: space[2],
          paddingBottom: bottom,
        },
        tabBarLabelStyle: { fontFamily: "Inter-Bold", fontSize: 11 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Explorar",
          tabBarIcon: ({ color }) => <House size={22} color={color} strokeWidth={2} />,
        }}
      />
      <Tabs.Screen
        name="reservas"
        options={{
          title: "Reservas",
          tabBarIcon: ({ color }) => <Calendar size={22} color={color} strokeWidth={2} />,
        }}
      />
      <Tabs.Screen
        name="soporte"
        options={{
          title: "Soporte",
          tabBarIcon: ({ color }) => <MessageCircle size={22} color={color} strokeWidth={2} />,
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: "Perfil",
          tabBarIcon: ({ color }) => <User size={22} color={color} strokeWidth={2} />,
        }}
      />
    </Tabs>
  );
}
