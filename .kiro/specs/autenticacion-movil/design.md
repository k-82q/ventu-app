# Design Document — Autenticación móvil

## Overview

La app Expo se conecta a Supabase Auth usando `@supabase/supabase-js` con un storage
adapter de SecureStore para persistir el JWT en el keychain/keystore del dispositivo.
Un `AuthProvider` centraliza el estado de sesión y lo expone vía `useAuth()`. Expo
Router protege las rutas con redirección basada en el estado de autenticación.

3 decisiones de diseño gobiernan todo lo demás:

1. **SecureStore es el único almacenamiento de tokens.** AsyncStorage queda vetado para
   credenciales (P-07). El adapter traduce `getItem`/`setItem`/`removeItem` a las
   llamadas de `expo-secure-store`.
2. **Un solo cliente Supabase, un solo punto de sesión.** `src/lib/supabase.ts` exporta
   la instancia única. Nadie más instancia `createClient`. El AuthProvider lee de
   esta instancia y suscribe a `onAuthStateChange`.
3. **Las rutas se protegen por layout, no por componente.** `(auth)/_layout.tsx`
   redirige si hay sesión. Todas las rutas privadas viven en el grupo `(app)/`, cuyo
   `_layout.tsx` redirige a `/login` sin sesión: una ruta nueva nace protegida sin que
   nadie lo recuerde (5.1). `(app)/(maestro)/_layout.tsx` exige además `is_provider`.
   No hay un wrapper `<ProtectedRoute>` en cada pantalla. Se descartó `Stack.Protected`
   porque protege solo las pantallas listadas (lista abierta por defecto).

---

## Architecture

### Vista de componentes

```mermaid
graph TB
    A["expo-secure-store"] --> B["src/lib/supabase.ts<br>Storage adapter + cliente"]
    B --> C["src/lib/auth.ts<br>signIn, signUp, signOut, getSession"]
    C --> D["src/providers/AuthProvider.tsx<br>Contexto + useAuth()"]
    D --> E["src/app/_layout.tsx<br>Root layout"]
    E --> F["src/app/(auth)/_layout.tsx<br>Solo sin sesión"]
    E --> A2["src/app/(app)/_layout.tsx<br>Solo con sesión"]
    A2 --> G["(app)/(tabs)/_layout.tsx<br>Tabs del cliente"]
    A2 --> H["(app)/(maestro)/_layout.tsx<br>+ is_provider"]
```

### Flujo principal (login)

1. Usuario llena email + contraseña en `(auth)/login.tsx`.
2. `login.tsx` llama `signIn(email, password)` de `src/lib/auth.ts`.
3. `auth.ts` llama `supabase.auth.signInWithPassword()`.
4. Supabase devuelve la sesión; el storage adapter la persiste en SecureStore.
5. `onAuthStateChange` emite `SIGNED_IN`; `AuthProvider` actualiza `user` y `session`.
6. `_layout.tsx` detecta sesión y navega a `(tabs)/`.

### Flujo de restauración (cold start)

1. `AuthProvider` monta y llama `supabase.auth.getSession()`.
2. El storage adapter lee el JWT de SecureStore.
3. Si el token es válido, `AuthProvider` setea `user`/`session` y `loading = false`.
4. Si es inválido/expirado, `AuthProvider` limpia SecureStore y setea `user = null`.
5. `_layout.tsx` muestra splash mientras `loading`, después redirige.

### Rutas de terminación

| Terminación | Efecto observable |
|---|---|
| Login exitoso | Navega a `(tabs)/`, session en contexto |
| Credenciales inválidas | Toast/alerta de error, formulario habilitado |
| Registro con confirmación pendiente | Pantalla "Revisa tu correo", no navega |
| Token expirado al restaurar | Limpia SecureStore, muestra login |
| Logout | Limpia SecureStore + caché, navega a login |
| Error de red en login | Toast de error, formulario habilitado |

---

## Components and Interfaces

### `src/lib/supabase.ts`

**Responsabilidad:** Exportar el cliente Supabase único con SecureStore adapter.
**Depende de:** `expo-secure-store`, `@supabase/supabase-js`, `expo-constants`

```typescript
export const supabase: SupabaseClient
```

### `src/lib/auth.ts`

**Responsabilidad:** Funciones de autenticación sobre el cliente Supabase.
**Depende de:** `src/lib/supabase.ts`

```typescript
export function signIn(email: string, password: string): Promise<Session>
export function signUp(email: string, password: string, fullName: string): Promise<SignUpResult>
export function signOut(): Promise<void>
export function getSession(): Promise<Session | null>
export function onAuthStateChange(
  callback: (event: AuthChangeEvent, session: Session | null) => void,
): Subscription

type SignUpResult = { session: Session | null; needsEmailConfirmation: boolean }
```

**Errores:** ninguna función devuelve el par `{ data, error }` de Supabase. Todas lanzan
un `AuthFailure` tipado (`src/lib/auth-errors.ts`) con `kind` ∈
`invalid_credentials | weak_password | rate_limited | network | unknown`. Credenciales
inválidas, correo ya registrado y correo sin confirmar colapsan en `invalid_credentials`
para no revelar si la cuenta existe (2.2 / 3.2). Así ningún llamador puede olvidar
revisar `error` (P-16).

- `signOut` no lanza si falla la revocación remota: Supabase ya borró la sesión local.
- `getSession` borra la sesión local y devuelve `null` si el token es inválido (1.3);
  un fallo de red se propaga, no cierra la sesión.

### `src/providers/AuthProvider.tsx`

**Responsabilidad:** Contexto React con estado de sesión.
**Depende de:** `src/lib/auth.ts`

```typescript
interface AuthContextValue {
  user: User | null
  session: Session | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string, fullName: string) => Promise<SignUpResult>
  signOut: () => Promise<void>
}
export function useAuth(): AuthContextValue
```

- `signUp` devuelve `SignUpResult` para que la pantalla de registro sepa si mostrar
  «Revisa tu correo» (3.3).
- Las acciones no escriben el estado: todo cambio de sesión entra por la suscripción a
  `onAuthStateChange`, que es la única fuente de verdad después del arranque.
- Los tipos `Session`/`User` se importan desde `src/lib/auth.ts` (reexport), no desde
  `@supabase/supabase-js` (P-12).
- `src/app/_layout.tsx` monta `AuthProvider` antes de cargar fuentes; el splash se
  oculta cuando fuentes y sesión están listas.

---

## Data Models

No se crean modelos nuevos. Se usan los tipos de `@supabase/supabase-js`:
- `Session`, `User`, `AuthChangeEvent`, `Subscription` de `@supabase/supabase-js`
- `AuthFailure` / `AuthFailureKind` de `src/lib/auth-errors.ts`
- `UserProfile` de `src/api/types.ts` (para datos del perfil, no de auth)

---

## Error Handling

| Error | Origen | Manejo |
|---|---|---|
| Credenciales inválidas | Supabase Auth | Mensaje genérico al usuario, sin revelar si el email existe |
| Email ya registrado | Supabase Auth | Mismo mensaje genérico |
| Red no disponible | fetch | Toast "Sin conexión, intenta de nuevo" |
| Token expirado | SecureStore | Limpiar y redirigir a login silenciosamente |
| SecureStore no disponible | Dispositivo | Fallback: log del error, sesión no persistida, funciona por sesión |

Ningún `catch` vacío (P-16). Los errores de auth se convierten en mensajes de usuario
o se propagan al ErrorBoundary.

---

## Testing Strategy

| Nivel | Qué cubre | Dónde |
|---|---|---|
| Unitarias | Validación zod de formularios, lógica del storage adapter | `__tests__/` |
| Integración | Flujo completo login → sesión → logout contra Supabase de dev | Manual / E2E futuro (OBS-89) |
