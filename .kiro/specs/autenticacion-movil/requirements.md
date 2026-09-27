# Requirements Document — Autenticación móvil

## Introduction

VentuAPP es la app móvil (Expo/React Native) del marketplace Ventu. Se conecta a la
misma instancia Supabase que la web. El invariante central de autenticación es: **la
sesión se persiste de forma segura (SecureStore) y toda pantalla protegida es
inaccesible sin sesión válida.** El usuario puede ser cliente, proveedor (maestro) o
ambos — es la misma cuenta con capacidades activables.

**Notación.** Los criterios de aceptación usan EARS (Easy Approach to Requirements
Syntax). Las palabras clave se mantienen en inglés porque son la notación formal; el
contenido va en español.

| Patrón | Forma | Uso |
|---|---|---|
| Ubicuo | `THE SYSTEM SHALL …` | Comportamiento siempre activo |
| Dirigido por evento | `WHEN <disparador> THE SYSTEM SHALL …` | Reacción a un suceso |
| Dirigido por estado | `WHILE <estado> THE SYSTEM SHALL …` | Comportamiento durante un estado |
| Condicional | `WHERE <condición> THE SYSTEM SHALL …` | Comportamiento opcional o variante |
| No deseado | `IF <condición> THEN THE SYSTEM SHALL …` | Manejo de error o caso adverso |

**Trazabilidad.** Cada criterio se referencia como `<requisito>.<criterio>` — por ejemplo
`1.3`. Las reglas de negocio se citan como `R-nn`. Las prohibiciones como `P-nn`.

---

## Requirements

### Requirement 1: Inicialización de sesión segura

**User Story:** Como usuario de Ventu, quiero que mi sesión se recupere
automáticamente al abrir la app, para no tener que iniciar sesión cada vez.

#### Acceptance Criteria

1.1. WHEN la app se inicia THE SYSTEM SHALL leer el token de sesión de SecureStore e
     intentar restaurar la sesión con Supabase Auth.
1.2. WHILE la sesión se restaura THE SYSTEM SHALL mostrar la splash screen de Expo.
1.3. IF el token de SecureStore es inválido o ha expirado THEN THE SYSTEM SHALL borrar
     el token, limpiar el estado de sesión y redirigir a la pantalla de login.
1.4. THE SYSTEM SHALL almacenar tokens de sesión exclusivamente en SecureStore, nunca en
     AsyncStorage ni en el estado de la app en texto plano. (P-07)

### Requirement 2: Inicio de sesión

**User Story:** Como usuario registrado, quiero iniciar sesión con mi correo y
contraseña, para acceder a mis reservas y mi perfil.

#### Acceptance Criteria

2.1. WHEN el usuario envía credenciales válidas THE SYSTEM SHALL autenticar con
     Supabase Auth, almacenar el JWT en SecureStore y navegar al tab principal.
2.2. WHEN el usuario envía credenciales inválidas THE SYSTEM SHALL mostrar un mensaje
     de error sin revelar si el correo existe o no.
2.3. WHILE la autenticación está en curso THE SYSTEM SHALL deshabilitar el botón de
     envío y mostrar un indicador de carga.
2.4. THE SYSTEM SHALL validar el formato del email y la longitud mínima de la
     contraseña (6 caracteres) antes de enviar la petición.

### Requirement 3: Registro

**User Story:** Como persona nueva, quiero crear una cuenta con mi nombre, correo y
contraseña, para empezar a usar Ventu.

#### Acceptance Criteria

3.1. WHEN el usuario envía datos de registro válidos THE SYSTEM SHALL crear la cuenta
     en Supabase Auth con `full_name` en `raw_user_meta_data`.
3.2. WHERE el email ya está registrado THE SYSTEM SHALL mostrar un error genérico
     (misma forma que credenciales inválidas, sin filtrar existencia).
3.3. IF Supabase requiere confirmación de email THEN THE SYSTEM SHALL mostrar un
     estado "Revisa tu correo" en vez de iniciar sesión automáticamente.
3.4. THE SYSTEM SHALL validar: nombre (min 2 chars), email (formato), contraseña
     (min 6 chars) con zod antes de enviar.

### Requirement 4: Cierre de sesión

**User Story:** Como usuario autenticado, quiero cerrar mi sesión de forma segura.

#### Acceptance Criteria

4.1. WHEN el usuario cierra sesión THE SYSTEM SHALL llamar `signOut()` de Supabase,
     borrar el JWT de SecureStore y navegar a la pantalla de login.
4.2. THE SYSTEM SHALL limpiar la caché de TanStack Query al cerrar sesión.

### Requirement 5: Protección de rutas

**User Story:** Como sistema, quiero que las pantallas protegidas sean inaccesibles sin
sesión válida.

#### Acceptance Criteria

5.1. WHILE no hay sesión activa THE SYSTEM SHALL mostrar solo las pantallas de
     `(auth)/` y redirigir cualquier intento de acceso a otras rutas.
5.2. WHILE hay sesión activa THE SYSTEM SHALL ocultar las pantallas de `(auth)/` y
     mostrar el tab navigator correspondiente al rol del usuario.
5.3. WHEN la sesión expira o es revocada durante el uso THE SYSTEM SHALL redirigir
     al login y limpiar el estado, gracias a la suscripción `onAuthStateChange`.

### Requirement 6: Suscripción a cambios de sesión

**User Story:** Como sistema, quiero reaccionar a cambios de autenticación en tiempo
real.

#### Acceptance Criteria

6.1. THE SYSTEM SHALL suscribirse a `onAuthStateChange` de Supabase al montar
     `AuthProvider` y desuscribirse al desmontar.
6.2. WHEN Supabase emite un evento `SIGNED_OUT` o `TOKEN_REFRESHED` THE SYSTEM SHALL
     actualizar el contexto de autenticación sin recargar la app.
