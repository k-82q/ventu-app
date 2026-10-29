export class OfflineActionError extends Error {
  constructor() {
    super("Necesitas conexión para realizar esta acción.");
    this.name = "OfflineActionError";
  }
}

export async function runWhenOnline<T>(isOnline: () => Promise<boolean>, action: () => Promise<T>): Promise<T> {
  if (!(await isOnline())) throw new OfflineActionError();
  return action();
}
