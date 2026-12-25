/** A database that does not answer must not hold up a join or a request for longer than this. */
export const LOOKUP_TIMEOUT_MS = 2000;

/** Rejects with `timeout` when `promise` takes longer than `ms`. The pool has no timeout of its own. */
export function withTimeout<T>(promise: Promise<T>, ms: number = LOOKUP_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
