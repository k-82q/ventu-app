type QueryResult<T = unknown> = PromiseLike<{ data: T | null; error: unknown | null }>;
type NotifyStore = {
  insertNotification: (row: Record<string, unknown>) => QueryResult;
  findPushPreference: (profileId: string, kind: string) => QueryResult<{ enabled: boolean }>;
  enqueueOutbox: (row: Record<string, unknown>) => QueryResult;
};
type NotificationInput = { profileId: string; kind: "booking" | "payment" | "system"; title: string; body: string; deeplink: string };
type NotificationLogger = ReturnType<typeof import("./logger.ts").createLogger>;

export function supabaseNotifyStore(db: unknown): NotifyStore {
  const from = (table: string): unknown => (db as { from: (name: string) => unknown }).from(table);
  return {
    insertNotification: (row) => (from("notifications") as { insert: (value: Record<string, unknown>) => unknown }).insert(row) as unknown as QueryResult,
    findPushPreference: (profileId, kind) => {
      const query = (from("notification_prefs") as { select: (columns: string) => unknown }).select("enabled") as { eq: (column: string, value: string) => unknown };
      const byProfile = query.eq("profile_id", profileId) as { eq: (column: string, value: string) => unknown };
      return (byProfile.eq("key", kind) as { maybeSingle: () => unknown }).maybeSingle() as unknown as QueryResult<{ enabled: boolean }>;
    },
    enqueueOutbox: (row) => (from("outbox_events") as { insert: (value: Record<string, unknown>) => unknown }).insert(row) as unknown as QueryResult
  };
}
// Sin fila en notification_prefs = push habilitado (Requirement 2.1).
async function pushEnabled(store: NotifyStore, profileId: string, kind: string): Promise<boolean> {
  const { data, error } = await store.findPushPreference(profileId, kind);
  if (error) throw new Error("notification_prefs");
  return data?.enabled ?? true;
}
/**
 * Registra la notificación in-app y, si el destinatario tiene push habilitado
 * para ese kind, la encola en outbox_events para push-dispatch.
 *
 * Nunca relanza (R-09): la notificación es un efecto secundario y no puede
 * revertir ni bloquear la transición de negocio que la origina. Los errores se
 * registran con el logger compartido; sin datos del usuario en el log.
 */ export async function notify(store: NotifyStore, logger: NotificationLogger, input: NotificationInput): Promise<void> {
  try {
    const { error } = await store.insertNotification({
      profile_id: input.profileId,
      kind: input.kind,
      title: input.title,
      body: input.body,
      deeplink: input.deeplink
    });
    if (error) {
      logger.error("notify.insert_failed", {
        code: "NOTIFICATION_INSERT_FAILED"
      });
      return;
    }
  } catch  {
    logger.error("notify.insert_failed", {
      code: "NOTIFICATION_INSERT_FAILED"
    });
    return;
  }
  try {
    if (!await pushEnabled(store, input.profileId, input.kind)) return;
    const { error } = await store.enqueueOutbox({
      type: "push",
      status: "pending",
      payload: {
        profile_id: input.profileId,
        kind: input.kind,
        title: input.title,
        body: input.body,
        deeplink: input.deeplink
      }
    });
    if (error) {
      logger.error("notify.enqueue_failed", {
        code: "OUTBOX_INSERT_FAILED"
      });
    }
  } catch  {
    logger.error("notify.enqueue_failed", {
      code: "OUTBOX_INSERT_FAILED"
    });
  }
}
/** Ejecuta varias notificaciones en paralelo; nunca rechaza (cada notify() ya captura). */ export async function notifyAll(store: NotifyStore, logger: NotificationLogger, inputs: NotificationInput[]): Promise<void> {
  await Promise.all(inputs.map((input)=>notify(store, logger, input)));
}
