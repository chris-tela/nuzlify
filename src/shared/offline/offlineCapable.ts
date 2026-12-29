import { platform } from '../platform';

interface AxiosLikeError {
  isAxiosError?: boolean;
  request?: unknown;
  response?: unknown;
}

/** A network error is one where the request never got a response, or we know
 *  we're offline. A 4xx/5xx with a response is a real server error — not this. */
export function isNetworkError(err: unknown): boolean {
  if (!platform().isOnline()) return true;
  const e = err as AxiosLikeError;
  return !!e && e.isAxiosError === true && e.response === undefined;
}

export async function runOfflineCapable<T>(opts: {
  online: () => Promise<T>;
  enqueueOp: () => Promise<void>;
  offlineResult: () => T;
}): Promise<T> {
  const { online, enqueueOp, offlineResult } = opts;

  if (!platform().isOnline()) {
    await enqueueOp();
    return offlineResult();
  }

  try {
    return await online();
  } catch (err) {
    if (isNetworkError(err)) {
      await enqueueOp();
      return offlineResult();
    }
    throw err; // genuine server rejection — surface it
  }
}
