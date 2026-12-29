import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../../platform/offlineDb';
import { nextTempId, isTempId, setIdMapping, resolveId } from '@nuzlify/shared/offline/idMap';

describe('idMap', () => {
  beforeEach(async () => { await db.idMap.clear(); });

  it('nextTempId is negative and strictly decreasing', () => {
    const a = nextTempId();
    const b = nextTempId();
    expect(isTempId(a)).toBe(true);
    expect(b).toBeLessThan(a);
  });

  it('resolveId returns server id for mapped temp id, throws for unmapped', async () => {
    const tmp = nextTempId();
    await setIdMapping(tmp, 500);
    expect(await resolveId(tmp)).toBe(500);
    expect(await resolveId(42)).toBe(42);      // real id passes through
    await expect(resolveId(nextTempId())).rejects.toThrow('No server id mapping');
  });
});
