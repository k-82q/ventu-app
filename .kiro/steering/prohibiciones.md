---
inclusion: always
---

# Prohibiciones

Hay dos listas y no se mezclan.

Las **prohibiciones del producto** describen lo que el sistema que estamos construyendo
nunca debe hacer en producción: son requisitos, se prueban, y viven además en
`requirements.md`.

Las **prohibiciones del desarrollo** describen cómo escribimos el código: son
convenciones, se verifican con linters y checkers, y no aparecen en la spec.

Confundirlas es el error clásico. Una habla del sistema en ejecución, la otra del
repositorio. La primera necesita una prueba; la segunda, un checker.

---

## Prohibiciones del producto

Estas describen el comportamiento del sistema en ejecución. Si una tarea parece pedir
saltarse alguna, para y pregunta.

1. **Nunca almacenar PAN, CVV ni credenciales de tarjeta.** Solo `psp_token` + `last4` +
   marca. El checkout vive en Webpay; Ventu nunca toca datos de tarjeta. (R-01)
2. **Nunca ejecutar una mutación financiera desde el cliente.** Crear reserva, retener
   pago, liberar fondos y reembolsar pasan por Edge Functions con service-role e
   idempotencia obligatoria. Un INSERT directo vía RLS no garantiza la máquina de
   estados. (R-02)
3. **Nunca terminar una operación financiera sin dejar asiento en el ledger.** Toda
   entrada y salida de dinero —incluida una excepción no controlada— escribe un
   `txn_group` balanceado en `ledger_entries`. (R-03)
4. **Nunca liberar fondos de custodia sin confirmación del cliente.** El pago retenido
   solo se libera al maestro cuando `confirmation_status = 'confirmed'`, ya sea por
   código OTP o expiración configurada. (R-04)
5. **Nunca reintentar un cobro o liberación sin verificar idempotencia.** La clave vive
   en `idempotency_keys`; duplicar un comando financiero es perder dinero. (R-05)
6. **Nunca exponer datos personales (RUT, teléfono, dirección) a un usuario que no sea
   el dueño, el proveedor asignado o un admin.** RLS lo fuerza; la app no lo sortea. (R-06)
7. **Nunca persistir el JWT o tokens de sesión en AsyncStorage.** SecureStore
   (keychain/keystore) es obligatorio en móvil. (R-07)

---

## Prohibiciones del desarrollo

### Tamaño y responsabilidad

8. **Ningún archivo de código sobre 250 líneas.** Si llegaste al techo, el archivo
   tiene más de una responsabilidad. Las recetas de división están en `structure.md`.
   Eximidos: migraciones SQL en `supabase/migrations/`, archivos generados, y
   `src/api/mock.ts` (datos de demo, se elimina al conectar Supabase real).
9. **Ninguna función/componente sobre 60 líneas.** Hooks de React y componentes con
   JSX tienden a ser más largos que funciones puras; 60 es el techo ajustado.
10. **Ningún archivo llamado `utils`, `helpers`, `common`, `misc` o `shared`.** Son
    nombres que no describen una responsabilidad y acumulan todo lo que nadie supo
    dónde poner.
11. **Ningún template literal largo (SQL, prompts, textos legales) dentro de un `.ts` o
    `.tsx`.** Viven en su propio archivo junto a quien los usa.

### Fronteras

12. **Ninguna llamada a Supabase fuera de `src/lib/` y `src/api/`.** Los componentes y
    features consumen hooks/queries, nunca instancian ni importan el cliente directo.
13. **Ningún acceso a SecureStore fuera de `src/lib/`.** Un solo módulo gestiona el
    almacenamiento seguro.
14. **Ningún `any` ni `as any` en firmas públicas de `src/api/` y `src/lib/`.** Los
    tipos de dominio vienen de `src/api/types.ts` o de los tipos generados de Supabase.
15. **Ningún estado de negocio como string literal.** Los estados de booking, pago y
    confirmación son enums tipados que reflejan los de la DB. La UI no inventa estados.

### Errores y datos

16. **Ningún catch que trague.** Todo error termina en un error tipado, se propaga, o se
    muestra al usuario. Un `catch {}` vacío es una operación que muere sin dejar rastro.
17. **Ningún objeto de respuesta completo en un console.log.** Nada de
    `console.log(response)`: es la forma más común de filtrar un token en logs de Expo.
18. **Ningún monto en punto flotante.** Dinero siempre `bigint` en DB y entero en TS.
    Nunca `parseFloat` sobre un precio.

### Proceso

19. **Ningún mock del PSP (Transbank/Webpay) en pruebas de integración.** Los mocks
    mienten sobre paginación, forma de errores y permisos. Contract tests contra el
    entorno de integración de Transbank.
20. **Ningún `sleep()` en pruebas.** Reloj inyectado o espera sobre condición.
21. **Una tarea de `tasks.md` por pull request.**
22. **Ninguna dependencia nueva sin justificación en la descripción de la PR.**
23. **Ningún cambio final sin su entrada en `CHANGELOG.md`**, en el mismo commit que
    cierra la tarea y nunca en uno posterior.
