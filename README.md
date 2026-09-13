# Ventu · app móvil (cliente)

App React Native + Expo (SDK 57, TypeScript, Expo Router) del MVP
transaccional de servicios del hogar en Chile. Implementa las pantallas
aprobadas en «Ventu · Cliente móvil.dc.html» con el sistema de diseño
`ventu-tokens` (verde `#0A7F45`, radios 6/10/14, Inter 400/700/900).

## Correr

```bash
npm install
npx expo start          # QR para Expo Go, o w para web
```

Requiere Node ≥ 20 (hay uno local en `~/.local/node/bin`).

## Estructura

```
src/
  app/                 rutas Expo Router
    (tabs)/            cliente: Explorar · Reservas · Soporte · Perfil
    (maestro)/         maestro: Agenda · Solicitudes · Ingresos · Perfil
    category/[slug]    resultados de maestros + hoja de filtros
    provider/[id]      perfil del maestro (detalle que justifica la reserva)
    booking/[providerId]  reserva con pago en custodia
  api/                 tipos de dominio + cliente (mock hoy, Supabase después)
  features/            hooks TanStack Query por feature
  components/          ServiceCard, ProviderRow
  theme/               tokens.ts · theme.native.tsx · components.native.tsx
```

## Decisiones

- `src/theme/` es copia de `/home/koz/diseno/ventu-tokens` con las fuentes
  cambiadas a `@expo-google-fonts/inter`. `tokens.ts` sigue siendo el origen
  único: ningún color literal en pantallas.
- `src/api/client.ts` sirve datos mock con las mismas firmas que tendrán las
  llamadas a Supabase (lecturas RLS) y Edge Functions (comandos). Las
  mutaciones financieras no se reintentan ni se encolan offline.
- Estados de contratación, pago y confirmación viven separados
  (`src/api/types.ts`), igual que en `03-arquitectura-objetivo.md`.
- El tab del diseño decía «Chat»; se nombró **Soporte** porque el MVP
  excluye chat en tiempo real (casos con mensajes asíncronos).
- Las vistas nuevas siguen los ui_kits de `/home/koz/diseno/ui_kits/`
  (cliente-app y maestro-app). El cambio de rol es «Modo maestro» en el
  perfil del cliente y «Volver al modo cliente» en el del maestro; con
  auth real dependerá de `is_provider`.
- En web la app se centra en un marco de 430pt (`_layout.tsx`) para no
  estirarse al ancho del navegador; en iOS/Android no aplica.

## Próximos pasos (según 06-app-movil.md)

1. Auth Supabase + sesión en SecureStore.
2. Detalle de servicio/maestro y búsqueda real.
3. Checkout PSP (según spike de pagos) y estados de pago reales.
4. Confirmación por código de 6 dígitos, soporte con adjuntos, push.
