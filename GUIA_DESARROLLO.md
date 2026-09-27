# Proyecto: VentuAPP

App móvil (Expo/React Native) del marketplace Ventu. Conecta clientes que necesitan
servicios del hogar con maestros (proveedores) que los ofrecen. Mercado Chile, CLP.
Comparte Supabase con la web (Capstone). El núcleo del producto es el pago retenido en
custodia: el cliente paga, el dinero se retiene, y se libera al maestro cuando el
cliente firma la conformidad.

@docs/EXPO_VERSION.md

## Documentos

| Archivo | Qué es | Cuándo leerlo |
|---|---|---|
| `docs/adr/0001-modelo-datos-y-custodia.md` | ADR del modelo de datos canónico | Antes de tocar esquema o tipos |
| `src/api/types.ts` | Contratos de dominio (enums + interfaces) | Antes de crear o modificar un tipo |
| `supabase/migrations/20260926000200_schema.sql` | Tablas + constraints del modelo canónico | Al implementar queries o mutaciones |
| `.kiro/specs/autenticacion-movil/requirements.md` | Requisitos EARS de auth | Al implementar una tarea de auth |
| `.kiro/specs/autenticacion-movil/design.md` | Arquitectura de auth | Antes de tocar auth |
| `.kiro/specs/autenticacion-movil/tasks.md` | Plan de implementación con checkboxes | Para saber qué sigue |
| `.kiro/steering/prohibiciones.md` | **Fuente canónica** de lo prohibido | Siempre |
| `.kiro/steering/structure.md` | **Fuente canónica** del layout y los techos | Siempre |

Los dos archivos de `.kiro/steering/` son la fuente de verdad de las convenciones. Lo que
sigue en este documento es su resumen, para tenerlo en contexto sin cargar los archivos
completos. **Si cambias una convención, cámbiala en steering y después actualiza este
resumen** — nunca al revés.

## Estado del proyecto

**Hecho:**
- Scaffold Expo con expo-router, estructura de features, design system, mocks (OBS-22).
- Esquema canónico Supabase: 5 migraciones aplicadas (enums, schema, RLS,
  functions/triggers, seed). Base conectada y sincronizada.
- Tipos de dominio en `src/api/types.ts` con tres enums separados (booking, payment,
  confirmation).
- Mocks completos en `src/api/mock.ts` y `src/api/client.ts`.
- Pantallas de cliente (tabs: home, reservas, perfil, soporte) y maestro (solicitudes,
  agenda, ingresos, perfil).
- OBS-23 tareas 1–2: cliente Supabase con SecureStore + funciones auth (signIn, signUp,
  signOut, getSession, onAuthStateChange) + AuthFailure tipado.

**Pendiente (bloqueadores primero):**
- **OBS-23 tareas 3–6:** AuthProvider, pantallas auth, protección de rutas, verificación.
  Ver specs en `.kiro/specs/autenticacion-movil/`.
- ~~OBS-31: Catálogo nativo~~ — hecho: `catalog.ts` + `catalog-providers.ts` reemplazan mocks.
- OBS-32: Reservar desde el móvil (depende de OBS-29 del backend).
- OBS-42: Push notifications.

**Cablear Supabase:** `.env` con URL y anon key para conectar la app al backend real.
Falta crear `.env` a partir de `.env.example`.

---

## Invariantes del producto — no negociables

Si una tarea parece pedirte saltarte alguno, para y pregunta.

1. **Nunca almacenar PAN/CVV.** Solo `psp_token` + `last4` + marca. (R-01)
2. **Nunca ejecutar mutaciones financieras desde el cliente.** Pasan por Edge Functions
   con idempotencia. (R-02)
3. **Nunca liberar custodia sin confirmación del cliente.** `confirmation_status` debe
   ser `'confirmed'`. (R-04)
4. **Nunca persistir JWT en AsyncStorage.** Solo SecureStore. (R-07)

---

## Reglas de desarrollo

### Tamaño

- **250 líneas por archivo de código. 60 por función/componente.**
- El número es un proxy. La regla real es **una razón para cambiar por módulo**. Si un
  módulo cohesivo pasa del techo, anótalo en la PR y sigue; lo prohibido es partirlo en
  `foo_part2` para bajar el conteo.
- **Template literals largos nunca van en un `.ts`/`.tsx`.** Viven en su propio archivo.
- Prohibidos los nombres `utils`, `helpers`, `common`, `misc`, `shared`.
- Divide por recurso o dominio, nunca por capa técnica genérica.
- **Eximidos:** `supabase/migrations/`, `src/api/mock.ts`, archivos generados.

### Fronteras

- **Ningún import de `@supabase/supabase-js` fuera de `src/lib/` y `src/api/`.**
- **Ningún acceso a SecureStore fuera de `src/lib/`.**
- **Ningún `any` ni `as any`** en firmas públicas de `src/api/` y `src/lib/`.
- **Ningún estado de negocio como string literal.** Enums de `src/api/types.ts`.
- **Las pantallas (`src/app/`) no importan de `src/api/` directo.** Pasan por hooks de
  `src/features/*/queries.ts`.

### Errores y datos

- **Ningún catch vacío.** Todo error se tipea, se propaga o se muestra al usuario.
- **Ningún `console.log(response)` completo.** Filtra tokens.
- **Dinero siempre entero.** Nunca `parseFloat` sobre un precio.

### Proceso

- **Una tarea de `tasks.md` por pull request.**
- **Ninguna dependencia nueva sin justificación en la PR.**
- **Ningún cambio final sin entrada en `CHANGELOG.md`**, en el mismo commit.

---

## Convenciones

- **Stack:** Expo SDK 57, React Native 0.86, TypeScript 6, expo-router, TanStack Query,
  zod, Supabase.
- **Idioma:** español en UI/copy, inglés en código y commits.
- **Archivos:** `kebab-case.tsx`; componentes `PascalCase`; hooks `useCamelCase`.
- **Commits:** convencionales (`feat:`, `fix:`, `chore:`, `docs:`).
- **Verificación:** `make verify` (lint + typecheck + limits). Hook PostToolUse rechaza
  archivos que rompen techos en el mismo turno.
- **Comando `/tarea N`:** lee criterios y diseño antes de codear, `make verify` al
  terminar.
