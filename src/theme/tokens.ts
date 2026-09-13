/**
 * Ventu · tokens v2 — ORIGEN ÚNICO
 * ---------------------------------------------------------------
 * Este es el único archivo del proyecto donde puede existir un
 * color literal. globals.css, tailwind.config.ts y theme.native.ts
 * se derivan de aquí; si alguno se edita por separado, el sistema
 * ya empezó a divergir (pasó una vez: tres verdes conviviendo).
 *
 * Verde bandera confirmado: #0A7F45 · hsl(150 85% 27%) · 5.08:1
 * con texto blanco (AA). El neutro comparte el matiz 150, así que
 * grises y marca pertenecen a la misma familia.
 */

/* ── Color ─────────────────────────────────────────────────────
   Los diez primeros nombres son los que shadcn/ui espera, para
   que sus componentes funcionen sin tocarlos. Lo añadido es el
   patrón -hover / -active / -subtle / -subtleForeground.
   Cada entrada trae hex (nativo) y hsl (web, tripleta cruda).   */

export const palette = {
  light: {
    background:              { hex: "#F4F5F5", hsl: "150 6% 96%"  },
    foreground:              { hex: "#181B1A", hsl: "150 6% 10%"  },
    card:                    { hex: "#FFFFFF", hsl: "0 0% 100%"   },
    cardForeground:          { hex: "#181B1A", hsl: "150 6% 10%"  },
    popover:                 { hex: "#FFFFFF", hsl: "0 0% 100%"   },
    popoverForeground:       { hex: "#181B1A", hsl: "150 6% 10%"  },
    muted:                   { hex: "#E4E7E6", hsl: "150 6% 90%"  },
    mutedForeground:         { hex: "#585F5C", hsl: "150 4% 36%"  },

    /* border SEPARA (puede ser suave) · input DELIMITA algo
       tocable y cruza 3:1 por sus dos lados. No son sinónimos. */
    border:                  { hex: "#DCE0DE", hsl: "150 6% 87%"  },
    input:                   { hex: "#7F9087", hsl: "150 7% 53%"  },
    ring:                    { hex: "#0A7F45", hsl: "150 85% 27%" },

    primary:                 { hex: "#0A7F45", hsl: "150 85% 27%" },
    primaryForeground:       { hex: "#FFFFFF", hsl: "0 0% 100%"   },
    primaryHover:            { hex: "#086838", hsl: "150 85% 22%" },
    primaryActive:           { hex: "#07552E", hsl: "150 85% 18%" },
    primarySubtle:           { hex: "#DFF6EB", hsl: "150 55% 92%" },
    primarySubtleForeground: { hex: "#086336", hsl: "150 85% 21%" },

    secondary:               { hex: "#E4E7E6", hsl: "150 6% 90%"  },
    secondaryForeground:     { hex: "#2B312E", hsl: "150 6% 18%"  },

    /* success va a 168° a propósito: no debe competir con el
       verde de marca en 150°. Semánticos = estado real, nunca
       decoración. info es gris deliberado, no azul.             */
    success:                 { hex: "#186253", hsl: "168 60% 24%" },
    successForeground:       { hex: "#FFFFFF", hsl: "0 0% 100%"   },
    successSubtle:           { hex: "#DFF1EE", hsl: "168 40% 91%" },
    successSubtleForeground: { hex: "#145245", hsl: "168 60% 20%" },

    warning:                 { hex: "#975911", hsl: "32 80% 33%"  },
    warningForeground:       { hex: "#FFFFFF", hsl: "0 0% 100%"   },
    warningSubtle:           { hex: "#F8EBD8", hsl: "36 70% 91%"  },
    warningSubtleForeground: { hex: "#77460D", hsl: "32 80% 26%"  },

    destructive:                 { hex: "#9B2727", hsl: "0 60% 38%" },
    destructiveForeground:       { hex: "#FFFFFF", hsl: "0 0% 100%" },
    destructiveSubtle:           { hex: "#F7E3E3", hsl: "0 55% 93%" },
    destructiveSubtleForeground: { hex: "#7A1F1F", hsl: "0 60% 30%" },

    info:                    { hex: "#585F5C", hsl: "150 4% 36%"  },
    infoForeground:          { hex: "#FFFFFF", hsl: "0 0% 100%"   },
    infoSubtle:              { hex: "#E6EAE8", hsl: "150 8% 91%"  },
    infoSubtleForeground:    { hex: "#434C47", hsl: "150 6% 28%"  },
  },

  /* Oscuro recalibrado: fondo 13% (no 8%) para que el primario no
     encandile, y tres planos de superficie —background, card,
     muted— para que la jerarquía se lea por plano y no por línea. */
  dark: {
    /* Neutros casi acromáticos (sat ~3%, no 6-8%): el modo oscuro es
       negro/gris, no verde. El matiz de marca (150) vive ahora SOLO en
       el primario y los subtle, no en el canvas. Canvas casi negro (8%),
       tarjeta gris clara (15%) para que la jerarquía se lea por plano. */
    background:              { hex: "#141514", hsl: "150 3% 8%"   },
    foreground:              { hex: "#CFD1D0", hsl: "150 2% 81%"  },
    card:                    { hex: "#222423", hsl: "150 3% 14%"  },
    cardForeground:          { hex: "#CFD1D0", hsl: "150 2% 81%"  },
    popover:                 { hex: "#222423", hsl: "150 3% 14%"  },
    popoverForeground:       { hex: "#CFD1D0", hsl: "150 2% 81%"  },
    muted:                   { hex: "#2F3231", hsl: "150 3% 19%"  },
    mutedForeground:         { hex: "#A6A9A8", hsl: "150 2% 66%"  },

    border:                  { hex: "#464a48", hsl: "150 3% 28%"  },
    input:                   { hex: "#6F7473", hsl: "150 3% 45%"  },
    ring:                    { hex: "#4AB580", hsl: "150 42% 50%" },

    primary:                 { hex: "#4AB580", hsl: "150 42% 50%" },
    primaryForeground:       { hex: "#14251D", hsl: "152 30% 11%" },
    primaryHover:            { hex: "#67C194", hsl: "150 42% 58%" },
    primaryActive:           { hex: "#42996E", hsl: "150 40% 43%" },
    primarySubtle:           { hex: "#2C4439", hsl: "152 22% 22%" },
    primarySubtleForeground: { hex: "#A4D6BD", hsl: "150 38% 74%" },

    secondary:               { hex: "#2E3130", hsl: "150 3% 19%"  },
    secondaryForeground:     { hex: "#CFD1D0", hsl: "150 2% 81%"  },

    success:                 { hex: "#5DAC9C", hsl: "168 32% 52%" },
    successForeground:       { hex: "#0E1F1B", hsl: "168 30% 11%" },
    successSubtle:           { hex: "#2C3F3B", hsl: "168 18% 21%" },
    successSubtleForeground: { hex: "#98CCC2", hsl: "168 34% 70%" },

    warning:                 { hex: "#BE9B60", hsl: "38 42% 56%"  },
    warningForeground:       { hex: "#241B0C", hsl: "36 30% 11%"  },
    warningSubtle:           { hex: "#3F372C", hsl: "36 18% 21%"  },
    warningSubtleForeground: { hex: "#D7C098", hsl: "38 44% 72%"  },

    destructive:                 { hex: "#D38888", hsl: "0 46% 68%" },
    destructiveForeground:       { hex: "#241414", hsl: "0 30% 11%" },
    destructiveSubtle:           { hex: "#412F2F", hsl: "0 16% 22%" },
    destructiveSubtleForeground: { hex: "#D7A2A2", hsl: "0 40% 74%" },

    info:                    { hex: "#939F99", hsl: "150 6% 60%"  },
    infoForeground:          { hex: "#14251D", hsl: "152 30% 11%" },
    infoSubtle:              { hex: "#323936", hsl: "152 6% 21%"  },
    infoSubtleForeground:    { hex: "#B7C2BD", hsl: "150 8% 74%"  },
  },
} as const;

/* ── Radio ─────────────────────────────────────────────────────
   PERILLA PRINCIPAL. Si el sistema se siente demasiado redondeado,
   se ajusta aquí y en ningún otro lado. Escala v2 bajada un
   escalón respecto del piloto (era 8/12/16).

   pill NO es un tamaño más: es exclusivo de la insignia de estado.
   Un botón, un campo o una tarjeta nunca llevan pill.            */

export const radius = {
  control:    6,     // botones, campos, selectores, chips de filtro
  card:       10,    // tarjetas y contenedores de contenido
  expressive: 14,    // hero, modal, hoja inferior — el techo
  pill:       9999,  // SOLO insignia de estado
} as const;

/* ── Espacio ───────────────────────────────────────────────────
   Ritmo de 8 con micro-paso de 4 para empaquetado de campos.    */

export const space = {
  1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48,
} as const;

export const layout = {
  container:    1240,  // ancho máximo, centrado
  focusColumn:  680,   // embudo de reserva: columna única
  gutterMobile: 12,
  gutterDesktop: 24,
  marginMobile: 16,
  marginDesktop: 32,
  touchMin:     44,    // alto mínimo de TODO control táctil
} as const;

/* ── Tipografía ────────────────────────────────────────────────
   Inter, exactamente tres pesos. La jerarquía se construye
   primero con PESO (400 → 700 → 900), después con tamaño.
   numeral lleva tabular siempre: precios en pesos, ratings y
   porcentajes tienen que alinearse en columna.                  */

export const type = {
  display:       { size: 40,   weight: "900", tracking: -0.035, leading: 1.10 },
  displayMobile: { size: 32,   weight: "900", tracking: -0.030, leading: 1.12 },
  headline:      { size: 26,   weight: "900", tracking: -0.030, leading: 1.15 },
  numeral:       { size: 22,   weight: "900", tracking: -0.030, leading: 1.18, tabular: true },
  title:         { size: 17,   weight: "700", tracking: -0.012, leading: 1.30 },
  body:          { size: 15,   weight: "400", tracking:  0,     leading: 1.60 },
  bodySm:        { size: 13.5, weight: "400", tracking:  0,     leading: 1.50 },
  label:         { size: 11,   weight: "700", tracking:  0.16,  leading: 1.28, uppercase: true },
  caption:       { size: 11,   weight: "400", tracking:  0,     leading: 1.45 },
} as const;

export const fontFamily = {
  sans: "Inter",
  weights: [400, 700, 900],
} as const;

/* ── Elevación ─────────────────────────────────────────────────
   Sombras teñidas de verde oscuro, nunca negro puro. La
   profundidad SE GANA: nada nace en floating.                   */

export const elevation = {
  light: {
    surface:  "0 1px 2px hsl(150 12% 18% / .10)",
    floating: "0 8px 20px -10px hsl(150 18% 18% / .24)",
    overlay:  "0 22px 48px -16px hsl(150 20% 12% / .28)",
  },
  dark: {
    surface:  "0 1px 2px hsl(152 25% 5% / .35)",
    floating: "0 8px 20px -10px hsl(152 25% 5% / .45)",
    overlay:  "0 22px 48px -16px hsl(152 25% 4% / .55)",
  },
} as const;

export const motion = {
  fast:   140,  // color de control
  base:   180,  // elevación, transformaciones
  easing: "cubic-bezier(.4, 0, .2, 1)",
} as const;

export type Mode = keyof typeof palette;
export type ColorToken = keyof typeof palette.light;
