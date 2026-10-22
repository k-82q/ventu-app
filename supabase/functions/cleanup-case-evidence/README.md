# cleanup-case-evidence

Ejecutar este job periódicamente desde un scheduler autorizado, por ejemplo cada 15 minutos:

```text
POST /functions/v1/cleanup-case-evidence
Authorization: Bearer <SUPABASE_SERVICE_ROLE_KEY>
```

La función solo reclama staging sin asociación después de `expires_at + 2 horas`,
para cubrir la TTL máxima de las URLs firmadas de subida. Borra primero el objeto
del bucket privado y solo después elimina metadata mediante `finalize_case_evidence_cleanup`.
Si Storage falla, no se finaliza la metadata y el siguiente ciclo puede reintentar.

No existe una programación remota declarada en este repositorio; este archivo deja
la configuración operativa preparada sin desplegarla ni registrar secretos.
