# OBS-88 · Builds de tienda, deep links y hardening

Estado: **config lista en el repo; pasos con cuenta pendientes** (requieren org Expo + cuentas de tienda, no son código).

## Decisiones (2026-11-09)

- **Cuenta EAS:** crear organización Expo `ventu`; `app.json.owner = "ventu"`.
- **Bundle ID (provisional):** `com.ventu.app` en iOS (`bundleIdentifier`) y Android (`package`).
  Confirmar antes del primer build de tienda; cambiarlo después obliga a recrear credenciales.
- **Distribución inicial:** interna/cerrada (`preview` y pistas cerradas de tienda). Publicación
  pública queda fuera de alcance.

## Config dejada lista

- `eas.json`: perfiles `development` (dev client, interno), `preview` (interno) y `production`
  (store, `autoIncrement`). `appVersionSource: remote`.
- `app.json`: `owner`, `ios.bundleIdentifier`, `android.package`. `scheme: "ventuapp"` ya existía.

## Pendiente con cuenta (lo corre quien tenga las credenciales)

1. `eas init` contra la org `ventu` → escribe `extra.eas.projectId` en `app.json`.
   Sin esto, `getExpoPushTokenAsync` no obtiene token y el registro push se omite (OBS-42).
2. `eas build --profile development` (y `preview`) para iOS y Android → artefactos reales.
3. Credenciales Apple Developer y Google Play para los builds de tienda / pistas cerradas.
4. Verificar deep links y push **en dispositivo** (código OBS-42 ya está, sin probar en vivo):
   - Deep link `ventuapp://` y `/reserva/{uuid}` abre la pantalla correcta y refresca estado.
   - Notificación push al tocarse hace el deep link correcto.

## Checklist de hardening (criterio de aceptación: threat model)

- [x] **Sesiones solo en SecureStore** (R-07). JWT nunca en AsyncStorage; acceso a SecureStore
      confinado a `src/lib/`. Verificado en OBS-23.
- [x] **Sin secretos de PSP en el cliente** (R-01/R-02). Ninguna mutación financiera ni token
      Webpay vive en la app; todo pasa por Edge Functions. PAN/CVV nunca se almacenan.
- [ ] **PII redactada en crash reports.** Pendiente: elegir herramienta de crash reporting
      (con consentimiento) y configurar redacción. No se tomó decisión aún.
- [ ] **Analytics/crash mínimos con consentimiento.** Pendiente junto al punto anterior.

## Definición de Hecho (recordatorio del ticket)

Evidencia (artefactos de build, capturas de deep link/push en dispositivo) se adjunta al cerrar,
tras los pasos con cuenta. Sin vulnerabilidades altas nuevas.
