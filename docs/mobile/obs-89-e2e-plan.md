# OBS-89 · E2E móvil crítico — plan y decisiones

Estado: **diseño decidido; implementación depende de OBS-88** (la suite corre sobre builds
reales, "bloqueada por MOB-07"). Este documento deja el plan listo para ejecutarlo apenas
existan los builds.

## Decisiones (2026-11-09, resuelve PO-06)

- **Herramienta: Maestro.** Flujos declarativos en YAML que corren sobre el build real
  (iOS/Android), CI simple y poco código a mantener. Se descartó Detox por el mayor setup
  nativo y su fragilidad con Expo.
- **PSP determinista: modo mock por variable de entorno.** Las Edge Functions de pago
  responden determinísticamente cuando un flag de test está activo. **Nunca** se habilita en
  producción. No toca Webpay real durante el E2E.

## Diseño del mock de PSP (su propio PR, test-first)

- Flag de entorno (p. ej. `E2E_PSP_MODE=mock`) leído **solo** por las funciones de pago en
  entornos no productivos. Guardas:
  - Fail-closed: si la URL/entorno es de producción, el flag se ignora y se registra.
  - El mock produce un token/resultado fijo y transiciones deterministas; no altera el
    esquema ni las invariantes (R-01/R-02 siguen: el cliente nunca ve secretos de PSP).
- **Primero los tests** (feliz, borde, error) del short-circuit, en rojo, y recién implementar.
  Es código de dinero: va en un PR aparte de los flujos Maestro.

## Escenarios de la suite (criterio de aceptación)

Sobre el iOS/Android objetivo, en orden de un flujo real:

1. **Auth** — registro/login, sesión en SecureStore.
2. **Reserva** — crear reserva desde el catálogo hasta `requested`.
3. **Pago** — checkout con PSP en modo mock → pago `paid`, custodia retenida.
4. **OTP / confirmación de término** — maestro marca término, cliente confirma con código.
5. **Soporte** — abrir un caso de soporte sobre una reserva.

Además, dentro de la suite:

- **Deep links** `ventuapp://` y `/reserva/{uuid}` abren la pantalla correcta.
- **Push** al tocarse ejecuta el deep link correcto.

## Integración al CI (gate de release)

- Job móvil que corre la suite Maestro sobre el artefacto de `eas build --profile preview`.
- Un fallo **bloquea el release móvil**.

## Dependencias y orden

1. OBS-88: `eas init` + builds reales (MOB-07). Sin esto no hay sobre qué correr Maestro.
2. PR del mock de PSP (test-first).
3. PR de los flujos Maestro + wiring de CI. Los selectores (`testID`/textos) se fijan
   ejecutando contra el build; no se escriben a ciegas.

## Fuera de alcance

Cobertura de pantallas informativas.
