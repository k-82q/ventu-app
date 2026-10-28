/**
 * Ventu · primitivas React Native — el CONTRATO
 * ---------------------------------------------------------------
 * Mismos nombres, mismas variantes y mismos props que la web.
 * `<Button variant="primary" size="md">` significa lo mismo en las
 * dos plataformas; lo único distinto es la implementación.
 *
 * Reglas que estos componentes hacen cumplir por construcción:
 *   · 44pt de alto mínimo en todo control táctil
 *   · pill EXCLUSIVO de StatusBadge — la credencial es rectangular
 *   · la profundidad se gana: surface en reposo, floating al tocar
 *   · ningún color literal: todo sale de useTheme()
 */

import React from "react";
import {
  View,
  Text as RNText,
  Pressable,
  TextInput,
  Modal,
  ScrollView,
  StyleSheet,
  type ViewStyle,
  type StyleProp,
  type TextProps as RNTextProps,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme, elevation, text as typeStyles, type TextVariant } from "./theme.native";
import { radius, space, layout } from "./tokens";

/* ══════════════════════════════════════════════════════════════
   Text — nunca uses <RNText> suelto; la escala vive aquí.
   ══════════════════════════════════════════════════════════════ */

type Tone = "default" | "muted" | "primary" | "success" | "warning" | "destructive" | "inverse";

export function Text({
  variant = "body",
  tone = "default",
  style,
  ...rest
}: RNTextProps & {
  variant?: TextVariant;
  tone?: Tone;
}) {
  const c = useTheme();
  const tones: Record<Tone, string> = {
    default: c.foreground,
    muted: c.mutedForeground,
    primary: c.primary,
    success: c.successSubtleForeground,
    warning: c.warningSubtleForeground,
    destructive: c.destructive,
    inverse: c.primaryForeground,
  };
  return <RNText style={[typeStyles[variant], { color: tones[tone] }, style]} {...rest} />;
}

/* ══════════════════════════════════════════════════════════════
   Button — 5 variantes × 3 tamaños + loading + disabled
   ══════════════════════════════════════════════════════════════ */

type Variant = "primary" | "secondary" | "outline" | "ghost" | "destructive";
type Size = "sm" | "md" | "lg";

const HEIGHTS: Record<Size, number> = { sm: 38, md: layout.touchMin, lg: 52 };

export function Button({
  variant = "primary",
  size = "md",
  disabled,
  loading,
  onPress,
  children,
  style,
}: {
  variant?: Variant;
  size?: Size;
  disabled?: boolean;
  loading?: boolean;
  onPress?: () => void;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  const off = disabled || loading;

  const fill = (pressed: boolean) => {
    switch (variant) {
      case "primary": return pressed ? c.primaryActive : c.primary;
      case "secondary": return pressed ? c.border : c.secondary;
      case "destructive": return c.destructive;
      default: return pressed ? c.muted : "transparent";
    }
  };

  const ink =
    variant === "primary" || variant === "destructive"
      ? c.primaryForeground
      : variant === "secondary"
        ? c.secondaryForeground
        : c.foreground;

  return (
    <Pressable
      // sm mide 38pt: hitSlop lo lleva a 44 sin agrandar el dibujo
      hitSlop={size === "sm" ? 3 : 0}
      disabled={off}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      style={({ pressed }) => [
        {
          height: HEIGHTS[size],
          paddingHorizontal: size === "lg" ? space[6] : space[5],
          borderRadius: radius.control,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: space[2],
          backgroundColor: fill(pressed),
          borderWidth: variant === "outline" ? 1 : 0,
          borderColor: c.input,
          opacity: disabled ? 0.45 : 1,
        },
        style,
      ]}
    >
      {loading && <Spinner color={ink} />}
      <Text
        variant="title"
        // el texto no debe escalar sin límite o rompe el botón
        maxFontSizeMultiplier={1.4}
        style={{ color: ink, fontSize: size === "sm" ? 13.5 : 15 }}
      >
        {children}
      </Text>
    </Pressable>
  );
}

function Spinner({ color }: { color: string }) {
  return (
    <View
      style={{
        width: 15,
        height: 15,
        borderRadius: radius.pill,
        borderWidth: 2,
        borderColor: color,
        borderRightColor: "transparent",
      }}
    />
  );
}

/* ══════════════════════════════════════════════════════════════
   Card — reposo plano, se eleva al tocar (si es interactiva)
   ══════════════════════════════════════════════════════════════ */

export function Card({
  onPress,
  children,
  style,
}: {
  onPress?: () => void;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  const base: ViewStyle = {
    backgroundColor: c.card,
    borderColor: c.border,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: space[4],
  };

  if (!onPress) return <View style={[base, elevation.surface, style]}>{children}</View>;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        base,
        pressed ? elevation.floating : elevation.surface,
        pressed && { borderColor: c.input },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}

/* ══════════════════════════════════════════════════════════════
   Field + Input — etiqueta, ayuda y error en un solo lugar
   ══════════════════════════════════════════════════════════════ */

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ gap: space[1] + 2 }}>
      <Text variant="bodySm" style={{ fontWeight: "700" }}>{label}</Text>
      {children}
      {(error || hint) && (
        <Text variant="caption" tone={error ? "destructive" : "muted"}>
          {error || hint}
        </Text>
      )}
    </View>
  );
}

export function Input({
  error,
  style,
  ...rest
}: React.ComponentProps<typeof TextInput> & { error?: boolean }) {
  const c = useTheme();
  const [focus, setFocus] = React.useState(false);

  return (
    <TextInput
      placeholderTextColor={c.mutedForeground}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      style={[
        {
          height: layout.touchMin,
          paddingHorizontal: space[3],
          borderRadius: radius.control,
          borderWidth: focus ? 2 : 1,
          // input DELIMITA algo tocable: cruza 3:1 por sus dos lados
          borderColor: error ? c.destructive : focus ? c.ring : c.input,
          backgroundColor: c.card,
          color: c.foreground,
          fontFamily: "Inter-Regular",
          fontSize: 15,
        },
        style,
      ]}
      {...rest}
    />
  );
}

/* ══════════════════════════════════════════════════════════════
   Insignias — la FORMA codifica el tipo. Ver DESIGN-RULES §1.
     StatusBadge  pill         estado que cambia
     Credential   rectangular  hecho fijo y verificable
   Máximo una de cada por fila. Nunca en la tarjeta de servicio.
   ══════════════════════════════════════════════════════════════ */

type StatusTone = "success" | "warning" | "destructive" | "neutral";

export function StatusBadge({ tone = "neutral", children }: { tone?: StatusTone; children: string }) {
  const c = useTheme();
  const map = {
    success: [c.successSubtle, c.successSubtleForeground],
    warning: [c.warningSubtle, c.warningSubtleForeground],
    destructive: [c.destructiveSubtle, c.destructiveSubtleForeground],
    neutral: [c.infoSubtle, c.infoSubtleForeground],
  }[tone];

  return (
    <View
      style={{
        height: 22,
        paddingHorizontal: space[2] + 2,
        borderRadius: radius.pill, // único lugar donde se usa pill
        backgroundColor: map[0],
        justifyContent: "center",
        alignSelf: "flex-start",
      }}
    >
      <Text variant="label" style={{ color: map[1] }} maxFontSizeMultiplier={1.2}>
        {children}
      </Text>
    </View>
  );
}

export function Credential({ children }: { children: string }) {
  const c = useTheme();
  return (
    <View
      style={{
        paddingHorizontal: space[2] - 1,
        paddingVertical: 3,
        borderRadius: 4, // rectangular a propósito: no es un estado
        backgroundColor: c.primarySubtle,
        alignSelf: "flex-start",
      }}
    >
      <Text
        variant="caption"
        style={{ color: c.primarySubtleForeground, fontFamily: "Inter-Bold", fontSize: 12 }}
      >
        {children}
      </Text>
    </View>
  );
}

/* ══════════════════════════════════════════════════════════════
   Avatar — radius.card, NO círculo. Ficha de catálogo, no red social.
   ══════════════════════════════════════════════════════════════ */

export function Avatar({ initials, size = 44 }: { initials: string; size?: number }) {
  const c = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius.card,
        // Neutro, no verde: el color de marca se reserva para acciones.
        backgroundColor: c.secondary,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        variant="title"
        style={{ color: c.secondaryForeground, fontSize: size * 0.32 }}
        maxFontSizeMultiplier={1.1}
      >
        {initials}
      </Text>
    </View>
  );
}

/* ══════════════════════════════════════════════════════════════
   Price y Rating — tabular siempre, tamaño contenido
   ══════════════════════════════════════════════════════════════ */

export function Price({ value, currency = "CLP", size = 20 }: { value: number; currency?: string; size?: number }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "baseline", gap: 3 }}>
      <Text variant="numeral" style={{ fontSize: size }} maxFontSizeMultiplier={1.25}>
        {"$" + value.toLocaleString("es-CL")}
      </Text>
      <Text variant="caption" style={{ color: c.mutedForeground, fontFamily: "Inter-Bold" }}>
        {currency}
      </Text>
    </View>
  );
}

export function Rating({ value, count }: { value: number; count?: number }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space[1] }}>
      <Text variant="bodySm" style={{ fontFamily: "Inter-Bold", fontVariant: ["tabular-nums"] }}>
        {value.toLocaleString("es-CL", { minimumFractionDigits: 1 })}
      </Text>
      {count !== undefined && (
        <Text variant="caption" style={{ color: c.mutedForeground }}>
          ({count})
        </Text>
      )}
    </View>
  );
}

/* ══════════════════════════════════════════════════════════════
   Alert — feedback del sistema
   ══════════════════════════════════════════════════════════════ */

export function Alert({
  tone = "neutral",
  title,
  children,
}: {
  tone?: StatusTone;
  title: string;
  children?: string;
}) {
  const c = useTheme();
  const map = {
    success: [c.successSubtle, c.successSubtleForeground],
    warning: [c.warningSubtle, c.warningSubtleForeground],
    destructive: [c.destructiveSubtle, c.destructiveSubtleForeground],
    neutral: [c.infoSubtle, c.infoSubtleForeground],
  }[tone];

  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={{ backgroundColor: map[0], borderRadius: radius.card, padding: space[3], gap: 2 }}
    >
      <Text variant="bodySm" style={{ color: map[1], fontFamily: "Inter-Bold" }}>{title}</Text>
      {children && <Text variant="bodySm" style={{ color: map[1] }}>{children}</Text>}
    </View>
  );
}

/* ══════════════════════════════════════════════════════════════
   StatTile — tableros de maestro y admin
   ══════════════════════════════════════════════════════════════ */

export function StatTile({ label, value, detail }: { label: string; value: string; detail?: string }) {
  const c = useTheme();
  return (
    <Card style={{ gap: space[1], padding: space[4] - 1 }}>
      <Text variant="label" tone="muted">{label}</Text>
      {/* 24pt, no 40: la cifra debe caber completa en la columna más angosta */}
      <Text variant="numeral" style={{ fontSize: 24 }} maxFontSizeMultiplier={1.2}>{value}</Text>
      {detail && <Text variant="caption" style={{ color: c.mutedForeground }}>{detail}</Text>}
    </Card>
  );
}

/* ══════════════════════════════════════════════════════════════
   SectionHeader — agrupa contenido SIN el eyebrow en mayúsculas.
   Reemplaza al patrón <Text variant="label" tone="muted"> que se
   repetía sobre cada bloque y hacía la pantalla una pila de cajas
   idénticas. Sentence-case, peso de título, con acción opcional a
   la derecha (texto plano, sin flecha).
   ══════════════════════════════════════════════════════════════ */

export function SectionHeader({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  const c = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "baseline",
        justifyContent: "space-between",
        gap: space[3],
      }}
    >
      <Text variant="title" style={{ letterSpacing: -0.2 }} accessibilityRole="header">
        {title}
      </Text>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button">
          <Text variant="bodySm" style={{ color: c.primarySubtleForeground, fontFamily: "Inter-Bold" }}>
            {action}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/* ══════════════════════════════════════════════════════════════
   Divider y Skeleton
   ══════════════════════════════════════════════════════════════ */

export function Divider() {
  const c = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border }} />;
}

export function Skeleton({ w, h = 12 }: { w: number | `${number}%`; h?: number }) {
  const c = useTheme();
  return <View style={{ width: w, height: h, borderRadius: 6, backgroundColor: c.muted }} />;
}

/* ══════════════════════════════════════════════════════════════
   BottomSheet — reemplaza al modal centrado de la web.
   Filtros, franja horaria y confirmaciones suben desde abajo.
   ══════════════════════════════════════════════════════════════ */

export function BottomSheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const c = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        style={{ flex: 1, backgroundColor: "#0F1F188C" }}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Cerrar"
      />
      <View
        accessibilityViewIsModal
        accessibilityLabel={title}
        style={[
          {
            backgroundColor: c.card,
            width: "100%",
            maxWidth: 430,
            alignSelf: "center",
            borderTopLeftRadius: radius.expressive,
            borderTopRightRadius: radius.expressive,
            paddingTop: space[3],
            paddingHorizontal: space[4],
            paddingBottom: insets.bottom + space[4],
            gap: space[4],
          },
          elevation.overlay,
        ]}
      >
        <View style={{ width: 36, height: 4, borderRadius: radius.pill, backgroundColor: c.border, alignSelf: "center" }} />
        <Text variant="title">{title}</Text>
        <ScrollView style={{ maxHeight: 420 }}>{children}</ScrollView>
      </View>
    </Modal>
  );
}

/* ══════════════════════════════════════════════════════════════
   BottomNav — máximo 4 destinos por rol, área segura incluida
   ══════════════════════════════════════════════════════════════ */

export function BottomNav({
  items,
  active,
  onSelect,
}: {
  items: { key: string; label: string; icon: React.ReactNode }[];
  active: string;
  onSelect: (key: string) => void;
}) {
  const c = useTheme();
  const insets = useSafeAreaInsets();

  if (items.length > 4) {
    console.warn("BottomNav: máximo 4 destinos por rol (DESIGN-RULES §9).");
  }

  return (
    <View
      style={{
        flexDirection: "row",
        backgroundColor: c.card,
        borderTopWidth: 1,
        borderTopColor: c.border,
        paddingTop: space[1] + 2,
        paddingBottom: insets.bottom || space[2],
      }}
    >
      {items.map((it) => {
        const on = it.key === active;
        return (
          <Pressable
            key={it.key}
            onPress={() => onSelect(it.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={{ flex: 1, minHeight: layout.touchMin, alignItems: "center", justifyContent: "center", gap: 3 }}
          >
            {it.icon}
            <Text
              variant="caption"
              style={{ color: on ? c.primary : c.mutedForeground, fontFamily: on ? "Inter-Bold" : "Inter-Regular" }}
              maxFontSizeMultiplier={1.2}
            >
              {it.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
