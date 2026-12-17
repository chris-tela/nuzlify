import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { runOfflineCapable, isNetworkError } from '../offlineCapable';

function setOnline(v: boolean) {
  Object.defineProperty(navigator, 'onLine', { value: v, configurable: true });
}

describe('offlineCapable', () => {
  beforeEach(() => setOnline(true));
  afterEach(() => setOnline(true));

  it('runs the online path when online and it succeeds', async () => {
    const enqueueOp = vi.fn();
    const result = await runOfflineCapable({
      online: async () => 'server',
      enqueueOp,
      offlineResult: () => 'local',
    });
    expect(result).toBe('server');
    expect(enqueueOp).not.toHaveBeenCalled();
  });

  it('enqueues immediately when offline', async () => {
    setOnline(false);
    const online = vi.fn<() => Promise<string>>();
    const enqueueOp = vi.fn().mockResolvedValue(undefined);
    const result = await runOfflineCapable({
      online,
      enqueueOp,
      offlineResult: () => 'local',
    });
    expect(online).not.toHaveBeenCalled();
    expect(enqueueOp).toHaveBeenCalledOnce();
    expect(result).toBe('local');
  });

  it('falls back to enqueue on a network error while nominally online', async () => {
    const enqueueOp = vi.fn().mockResolvedValue(undefined);
    const netErr = { isAxiosError: true, request: {}, response: undefined };
    const result = await runOfflineCapable({
      online: async () => { throw netErr; },
      enqueueOp,
      offlineResult: () => 'local',
    });
    expect(enqueueOp).toHaveBeenCalledOnce();
    expect(result).toBe('local');
  });

  it('rethrows a real server error (has response) without enqueueing', async () => {
    const enqueueOp = vi.fn();
    const serverErr = { isAxiosError: true, response: { status: 400, data: {} } };
    await expect(runOfflineCapable({
      online: async () => { throw serverErr; },
      enqueueOp,
      offlineResult: () => 'local',
    })).rejects.toBe(serverErr);
    expect(enqueueOp).not.toHaveBeenCalled();
  });

  it('isNetworkError distinguishes network from server errors', () => {
    expect(isNetworkError({ isAxiosError: true, request: {}, response: undefined })).toBe(true);
    expect(isNetworkError({ isAxiosError: true, response: { status: 500 } })).toBe(false);
  });
});
