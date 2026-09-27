/**
 * Grupo de acceso: solo existe sin sesión (req. 5.2). En cuanto aparece
 * una sesión —tras login, registro sin confirmación o restauración— se
 * redirige a las tabs del cliente; así el login no navega a mano.
 */

import React from "react";
import { Redirect, Stack } from "expo-router";
import { useTheme } from "@/theme/theme.native";
import { useAuth } from "@/providers/AuthProvider";

export default function AuthLayout() {
  const { session } = useAuth();
  const c = useTheme();

  if (session) return <Redirect href="/" />;

  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background } }} />;
}
