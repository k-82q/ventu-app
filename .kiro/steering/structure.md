---
inclusion: always
---

# Estructura y organización del código

## El límite y lo que realmente significa

Ningún archivo de código pasa de **250 líneas**; ningún componente o función de **60**.

El número es un proxy, no el objetivo. Un archivo de 240 líneas que hace tres cosas es
peor que uno de 270 que hace una. La regla real es **una razón para cambiar por módulo**;
el límite de líneas existe porque es barato de verificar y porque en la práctica un
archivo que pasa del techo casi siempre ya rompió la regla real.

Cuando el límite y la cohesión chocan, gana la cohesión: divide por responsabilidad, y si
aun así el módulo cohesivo pasa del techo, anótalo en la pull request y sigue. Lo que no
es aceptable es partir un módulo en `foo_part2` para bajar el conteo.

**Directorios eximidos:** `supabase/migrations/` (SQL generado/versionado), archivos
generados por Expo o de configuración, `node_modules/`, `src/api/mock.ts` (temporal,
se elimina al conectar Supabase real).

## Recetas de división

Cuando un archivo se acerca al límite, en este orden:

| Síntoma | Qué extraer | A dónde |
|---|---|---|
| Template literal largo (SQL, texto legal) | El bloque completo | Un archivo propio junto a quien lo usa |
| Componente con lógica de datos | El hook de datos | `src/features/<dominio>/queries.ts` |
| Pantalla con muchos sub-bloques de UI | Cada bloque visual | `src/components/` o componente local |
| Muchos modelos de respuesta | Los tipos | `src/api/types.ts` |
| Constantes, mapeos, labels | Los literales | `constants.ts` del mismo feature |
| Hook que valida, transforma y persiste | Cada verbo | Un hook por responsabilidad |
| Muchos `if` sobre un status | Las ramas | Un despachador o componente por caso |

Divide **por dominio o por recurso**, nunca por capa técnica genérica. `booking` es un
buen módulo; `helpers` no lo es.

## Layout

```
src/
  app/                       Expo Router: layouts y pantallas. Sin lógica de negocio.
    (auth)/                  Pantallas de autenticación (solo sin sesión)
    (app)/                   Todo lo privado. Su _layout exige sesión: toda ruta
                             nueva va aquí y nace protegida. No cambia las URLs.
      (tabs)/                Tab navigator del cliente
      (maestro)/             Tab navigator del proveedor (exige is_provider)
      booking/               Flujo de reserva [providerId]
      category/              Categoría [slug]
      provider/              Perfil de proveedor [id]
      reserva/               Detalle de reserva [id]
      cuenta/                Sub-pantallas de cuenta del cliente

  api/
    types.ts                 Contratos de dominio (enums + interfaces). Fuente canónica.
    client.ts                Reexporta catálogo + mocks restantes (maestro, booking, cuenta)
    catalog.ts               Categorías y servicios desde Supabase
    catalog-providers.ts     Proveedores del catálogo desde Supabase
    profiles.ts              Lecturas reales de profiles (roles de la cuenta)
    mock.ts                  Datos de demo para lo que aún no va contra Supabase.

  lib/
    supabase.ts              Cliente Supabase único (config + createClient).
    secure-session-storage.ts  Storage adapter de sesión sobre SecureStore (troceado).
    auth.ts                  Funciones de autenticación (signIn, signUp, signOut, session)
    auth-errors.ts           AuthFailure tipado: traduce errores de Supabase Auth
    device-preferences.ts    Preferencias locales no secretas (tema): SecureStore / localStorage
    push-notifications.ts   Registro de push token, listeners, refresh last_seen_at

  providers/
    AuthProvider.tsx          Contexto de sesión. useAuth() hook.

  features/
    catalog/queries.ts       Hooks TanStack Query para catálogo
    booking/queries.ts       Hooks TanStack Query para reservas
    booking/constants.ts     Etiquetas de UI de los estados de contratación/pago/conformidad
    booking/phone.ts         Validación del móvil de contacto (Chile)
    maestro/queries.ts       Hooks TanStack Query para modo maestro
    account/queries.ts       Hooks TanStack Query para cuenta del cliente
    auth/schemas.ts          Validación zod de login y registro
    auth/messages.ts         Copy de errores de acceso (sin revelar si la cuenta existe)
    auth/use-auth-form.ts    Estado de formulario de acceso (valores, errores, envío)
    auth/use-reset-cache-on-sign-out.ts  Vacía la caché de TanStack sin sesión

  components/
    ServiceCard.tsx          Tarjeta de servicio reutilizable
    ProviderRow.tsx          Fila de proveedor reutilizable
    ScreenHeader.tsx         Cabecera de pantalla (con hueco inferior opcional)
    MaestroHeader.tsx        Cabecera del modo maestro
    ExploreHeader.tsx        Cabecera de Explorar (saludo, comuna, campana, búsqueda)
    NextVisitCard.tsx        Próxima visita en la portada
    CategoryTile.tsx         Mosaico de oficio
    ProviderSummaryCard.tsx  Resumen del maestro en flujos de reserva
    BookingSteps.tsx         Pasos del wizard de reserva
    SlotPicker.tsx           Selector de franja horaria
    SelectedAddressCard.tsx  Dirección elegida
    PriceSummaryCard.tsx     Resumen de cobro
    PayButton.tsx            CTA de pago
    StatusListCard.tsx       Filas etiqueta → insignia de estado
    CustodyAmountCard.tsx    Monto en custodia / liberado
    SupportCaseButton.tsx    Abrir caso de soporte
    SignConformitySheet.tsx  Hoja de confirmación de firma de conformidad
    StickyFooter.tsx         Barra inferior fija para la acción principal
    AuthFormLayout.tsx       Marco de las pantallas de acceso
    AuthFields.tsx           Campos de correo y contraseña
    AuthSwitchLink.tsx       Enlace entre login y registro

  theme/
    tokens.ts                Design tokens (colores, espaciado, tipografía)
    theme.native.tsx         Tema nativo (componentes base)
    components.native.tsx    Componentes del design system
    theme-preference.tsx     Preferencia de tema (claro/oscuro)
    toast.tsx                Sistema de notificaciones in-app

supabase/
  migrations/
    20260926000100_enums.sql              Tipos enumerados del dominio
    20260926000200_schema.sql             Tablas + constraints del modelo canónico
    20260926000300_rls.sql                RLS + políticas por rol
    20260926000400_functions_triggers.sql  Triggers: handle_new_user, rating rollup, ledger guards, state machine
    20260926000500_seed.sql               Comunas RM, categorías, documentos legales
```

**`src/api/types.ts` es el contrato canónico.** Los enums de la UI reflejan exactamente
los de la DB (`20260926000100_enums.sql`). Si cambia un enum en la DB, cambia aquí primero. La app
no inventa estados.

**`src/api/client.ts` reexporta catálogo desde catalog.ts y catalog-providers.ts.**
Las funciones restantes (maestro, booking, cuenta) siguen con mocks hasta sus OBS.
No cambies las firmas sin actualizar `types.ts`.

**`src/lib/` no tiene dependencias hacia `src/features/` ni `src/app/`.** Es el sumidero
del grafo: infraestructura pura.

**Los techos rigen en `.ts` y `.tsx`.** `scripts/check_limits.sh` cuenta líneas y prohíbe
nombres; los techos internos de función los aplica ESLint con `max-lines-per-function`
(hoy en `warn` mientras se paga la deuda de las pantallas existentes; pasa a `error`
cuando el conteo llegue a cero).

## Fronteras de importación

1. **Supabase solo en `src/lib/` y `src/api/`.** Los features y componentes no importan
   `@supabase/supabase-js`.
2. **SecureStore solo en `src/lib/`.** Nadie más toca el almacenamiento seguro.
3. **Los componentes de `src/components/` no importan de `src/features/`.** Son
   genéricos y reutilizables.
4. **Las pantallas de `src/app/` importan de features y components, nunca de `src/api/`
   directamente.** Pasan por los hooks de `src/features/*/queries.ts`.

## Referencias vivas

- ADR del modelo de datos: #[[file:docs/adr/0001-modelo-datos-y-custodia.md]]
- Tipos de dominio: #[[file:src/api/types.ts]]
- Esquema canónico: #[[file:supabase/migrations/20260926000200_schema.sql]]
