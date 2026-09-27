# Implementation Plan — Autenticación móvil (OBS-23)

El orden sigue la cadena de dependencias: primero la infraestructura (cliente Supabase +
SecureStore), después la capa de auth, después el contexto de React, y al final las
pantallas y la protección de rutas. El **hito demostrable** está en la tarea 4: un
usuario puede iniciar sesión y ver el tab navigator; sin sesión ve la pantalla de login.

Las tareas 1 y 2 son secuenciales (3 depende de 2, 2 de 1). A partir de la tarea 3,
las pantallas de auth (tarea 4) y la protección de rutas (tarea 5) pueden avanzar en
paralelo una vez que el AuthProvider exista.

---

- [x] 1. Crear el cliente Supabase con SecureStore adapter
    - [x] 1.1 Instalar `@supabase/supabase-js` (si no está)
        - Verificar que `expo-secure-store` ya está en `package.json` (lo está)
        - Crear `.env.example` con `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY`
        - _Requirements: 1.4_
    - [x] 1.2 Crear `src/lib/supabase.ts`
        - Storage adapter que mapea `getItem`/`setItem`/`removeItem` a SecureStore
        - Leer URL y key de `expo-constants` (app.json extra o env vars)
        - Exportar la instancia única `supabase`
        - _Requirements: 1.1, 1.4_

- [x] 2. Crear las funciones de autenticación
    - [x] 2.1 Crear `src/lib/auth.ts`
        - `signIn`, `signUp`, `signOut`, `getSession`, `onAuthStateChange`
        - `signUp` pasa `full_name` en `options.data` para el trigger `handle_new_user`
        - Ningún `catch` que trague (P-16)
        - _Requirements: 2.1, 3.1, 4.1_

- [x] 3. Crear el AuthProvider
    - [x] 3.1 Crear `src/providers/AuthProvider.tsx`
        - Contexto con `user`, `session`, `loading`, `signIn`, `signUp`, `signOut`
        - Al montar: `getSession()` + suscripción a `onAuthStateChange`
        - Al desmontar: cancelar suscripción
        - Hook `useAuth()` exportado
        - _Requirements: 1.1, 1.2, 1.3, 6.1, 6.2_
    - [x] 3.2 Integrar en `src/app/_layout.tsx`
        - Envolver la app con `<AuthProvider>`
        - Mantener splash screen mientras `loading`
        - _Requirements: 1.2, 5.1, 5.2_

- [x] 4. Crear las pantallas de autenticación
    - [x] 4.1 Crear `src/app/(auth)/_layout.tsx`
        - Layout que redirige a `(tabs)/` si hay sesión
        - _Requirements: 5.2_
    - [x] 4.2 Crear `src/app/(auth)/login.tsx`
        - Formulario email + contraseña con validación zod
        - Botón deshabilitado durante la petición, indicador de carga
        - Error genérico en credenciales inválidas
        - Link a registro
        - Usar componentes del theme (`src/theme/components.native.tsx`)
        - _Requirements: 2.1, 2.2, 2.3, 2.4_
    - [x] 4.3 Crear `src/app/(auth)/register.tsx`
        - Formulario nombre + email + contraseña con validación zod
        - Estado "Revisa tu correo" si Supabase requiere confirmación
        - Mismo patrón de error genérico
        - _Requirements: 3.1, 3.2, 3.3, 3.4_

- [x] 5. Proteger las rutas existentes
    - [x] 5.1 Proteger `(tabs)` — resuelto en el grupo `src/app/(app)/_layout.tsx`
        - Redirigir a `(auth)/login` si no hay sesión
        - _Requirements: 5.1, 5.3_
    - [x] 5.2 Modificar `src/app/(app)/(maestro)/_layout.tsx`
        - Redirigir a `(auth)/login` si no hay sesión
        - Verificar `is_provider` si aplica
        - _Requirements: 5.1, 5.2_
    - [x] 5.3 Agregar logout en la pantalla de perfil
        - Botón de cerrar sesión que llama `signOut()` del contexto
        - Limpiar caché de TanStack Query
        - _Requirements: 4.1, 4.2_

- [x] 6. Verificación final
    - [x] 6.1 Smoke test manual
        - Resultado (2026-09-27): login/logout, rutas protegidas y error de credenciales
          probados en web contra Supabase real. Cierre/reapertura probado con `src/lib`
          real y un SecureStore simulado (límite 2048 B) en procesos separados: sesión
          restaurada; trozo perdido o token vencido → sesión borrada. **Pendiente: repetir
          cierre/reapertura en un dispositivo real (Expo Go).**
        - Login → tabs visibles → logout → login visible
        - Cerrar app → reabrir → sesión restaurada
        - Credenciales inválidas → error visible
        - `make verify` en verde
        - _Requirements: 1.1, 1.3, 2.1, 2.2, 4.1, 5.1, 5.2_
