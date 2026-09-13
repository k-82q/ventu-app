/**
 * Navegación del modo maestro: Agenda · Solicitudes · Ingresos · Perfil.
 * Mismo límite de 4 destinos por rol (DESIGN-RULES §9).
 */

import React from "react";
import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Calendar, CreditCard, MessageCircle, User } from "lucide-react-native";
import { useTheme } from "@/theme/theme.native";
import { space } from "@/theme/tokens";

export default function MaestroLayout() {
  const c = useTheme();
  const insets = useSafeAreaInsets();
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
        name="agenda"
        options={{
          title: "Agenda",
          tabBarIcon: ({ color }) => <Calendar size={22} color={color} strokeWidth={2} />,
        }}
      />
      <Tabs.Screen
        name="solicitudes"
        options={{
          title: "Solicitudes",
          tabBarIcon: ({ color }) => <MessageCircle size={22} color={color} strokeWidth={2} />,
        }}
      />
      <Tabs.Screen
        name="ingresos"
        options={{
          title: "Ingresos",
          tabBarIcon: ({ color }) => <CreditCard size={22} color={color} strokeWidth={2} />,
        }}
      />
      <Tabs.Screen
        name="perfil-maestro"
        options={{
          title: "Perfil",
          tabBarIcon: ({ color }) => <User size={22} color={color} strokeWidth={2} />,
        }}
      />
    </Tabs>
  );
}
