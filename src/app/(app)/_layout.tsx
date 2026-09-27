/**
 * Grupo privado: TODA ruta de la app salvo (auth) vive aquí, así que
 * nace protegida por defecto (req. 5.1). Sin sesión se redirige al login,
 * también cuando la sesión expira o se revoca durante el uso, porque el
 * AuthProvider la pone en null y este layout vuelve a renderizar (req. 5.3).
 *
 * El grupo no cambia las URLs: `/reserva/[id]` sigue siendo `/reserva/[id]`.
 */

import React from "react";
import { Redirect, Stack } from "expo-router";
import { useTheme } from "@/theme/theme.native";
import { useAuth } from "@/providers/AuthProvider";

export default function AppLayout() {
  const { session } = useAuth();
  const c = useTheme();

  if (!session) return <Redirect href="/login" />;

  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background } }} />;
}
