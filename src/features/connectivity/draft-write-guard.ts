type Write = (key: string, value: string) => Promise<void>;
type Remove = (key: string) => Promise<void>;

export function createDraftWriteGuard(write: Write, remove: Remove) {
  const queues = new Map<string, Promise<void>>();

  const enqueue = (key: string, operation: () => Promise<void>): Promise<void> => {
    const previous = queues.get(key) ?? Promise.resolve();
    const next = previous.catch(() => undefined).then(operation);
    queues.set(key, next);
    void next.finally(() => {
      if (queues.get(key) === next) queues.delete(key);
    }).catch(() => undefined);
    return next;
  };

  return {
    async write(key: string, value: string): Promise<void> {
      await enqueue(key, () => write(key, value));
    },
    async clear(key: string): Promise<void> {
      await enqueue(key, () => remove(key));
    },
  };
}
