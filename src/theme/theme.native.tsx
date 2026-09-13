/**
 * Ventu · tema React Native (Expo) — DERIVADO de tokens.ts
 * ---------------------------------------------------------------
 * Solo el tema: contexto, opacidad, elevación y estilos de texto.
 * Los componentes viven en components.native.tsx.
 *
 * RN no lee variables CSS y no tiene cascada: el tema viaja por
 * contexto y cada componente lo pide con useTheme().
 */

import React, { createContext, useContext } from "react";
import { StyleSheet, Platform, useColorScheme } from "react-native";
import { palette, type } from "./tokens";

/* ── Tema ──────────────────────────────────────────────────────
   tokens.ts guarda { hex, hsl } por color; nativo solo usa hex.  */

const flatten = (mode: "light" | "dark") =>
  Object.fromEntries(
    Object.entries(palette[mode]).map(([k, v]) => [k, v.hex]),
  ) as Record<keyof typeof palette.light, string>;

export const themes = {
  light: flatten("light"),
  dark: flatten("dark"),
};

export type Colors = typeof themes.light;

export const ThemeContext = createContext<Colors>(themes.light);
export const useTheme = () => useContext(ThemeContext);

export function ThemeProvider({
  mode,
  children,
}: {
  /** Omitir para seguir el tema del sistema. */
  mode?: "light" | "dark";
  children: React.ReactNode;
}) {
  const system = useColorScheme();
  const resolved = mode ?? (system === "dark" ? "dark" : "light");
  return (
    <ThemeContext.Provider value={themes[resolved]}>
      {children}
    </ThemeContext.Provider>
  );
}

/* ── Opacidad ──────────────────────────────────────────────────
   No existe hsl(var(--x) / .4) en nativo: se compone el alfa.    */

export const alpha = (hex: string, a: number) =>
  hex + Math.round(a * 255).toString(16).padStart(2, "0");

/* ── Elevación ─────────────────────────────────────────────────
   Un token, dos sistemas. Android ignora shadowRadius y solo mira
   elevation, así que van los dos. Sombra teñida de verde oscuro,
   nunca negro puro.                                              */

const shadowColor = "#0F1F18";

export const elevation = {
  surface: Platform.select({
    ios: { shadowColor, shadowOpacity: 0.1, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } },
    android: { elevation: 1 },
    default: {},
  }),
  floating: Platform.select({
    ios: { shadowColor, shadowOpacity: 0.24, shadowRadius: 20, shadowOffset: { width: 0, height: 8 } },
    android: { elevation: 6 },
    default: {},
  }),
  overlay: Platform.select({
    ios: { shadowColor, shadowOpacity: 0.28, shadowRadius: 48, shadowOffset: { width: 0, height: 22 } },
    android: { elevation: 14 },
    default: {},
  }),
} as const;

/* ── Tipografía ────────────────────────────────────────────────
   Cargar con expo-font. En RN el peso es parte del NOMBRE del
   archivo: fontWeight solo no basta.

   useFonts(fonts) en el root, y no renderizar hasta que cargue.  */

import {
  Inter_400Regular,
  Inter_700Bold,
  Inter_900Black,
} from "@expo-google-fonts/inter";

export const fonts = {
  "Inter-Regular": Inter_400Regular,
  "Inter-Bold": Inter_700Bold,
  "Inter-Black": Inter_900Black,
};

const fam = {
  400: "Inter-Regular",
  700: "Inter-Bold",
  900: "Inter-Black",
} as const;

const px = (t: { size: number; tracking: number }) => t.tracking * t.size;

export const text = StyleSheet.create({
  display: {
    fontFamily: fam[900],
    fontSize: type.displayMobile.size,
    letterSpacing: px(type.displayMobile),
    lineHeight: type.displayMobile.size * type.displayMobile.leading,
  },
  headline: {
    fontFamily: fam[900],
    fontSize: type.headline.size,
    letterSpacing: px(type.headline),
    lineHeight: type.headline.size * type.headline.leading,
  },
  numeral: {
    fontFamily: fam[900],
    fontSize: type.numeral.size,
    letterSpacing: px(type.numeral),
    fontVariant: ["tabular-nums"], // precios y ratings alineados en columna
  },
  title: {
    fontFamily: fam[700],
    fontSize: type.title.size,
    letterSpacing: px(type.title),
    lineHeight: type.title.size * type.title.leading,
  },
  body: {
    fontFamily: fam[400],
    fontSize: type.body.size,
    lineHeight: type.body.size * type.body.leading,
  },
  bodySm: {
    fontFamily: fam[400],
    fontSize: type.bodySm.size,
    lineHeight: type.bodySm.size * type.bodySm.leading,
  },
  label: {
    fontFamily: fam[700],
    fontSize: type.label.size,
    letterSpacing: px(type.label),
    textTransform: "uppercase",
  },
  caption: {
    fontFamily: fam[400],
    fontSize: type.caption.size,
    lineHeight: type.caption.size * type.caption.leading,
  },
});

export type TextVariant = keyof typeof text;
