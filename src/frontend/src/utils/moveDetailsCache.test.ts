import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { fetchMoveDetailsCached, moveDetailKey } from './moveDetailsCache';
import { getTrainerMoveDetails } from '../services/trainerService';
import type { TrainerMoveDetail } from '../types/trainer';

vi.mock('../services/trainerService', () => ({
  getTrainerMoveDetails: vi.fn(),
}));

const mockFetch = vi.mocked(getTrainerMoveDetails);

const detail = (name: string): TrainerMoveDetail =>
  ({ requested_name: name, name, power: 40 } as unknown as TrainerMoveDetail);

describe('fetchMoveDetailsCached', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches missing moves once and seeds the per-move cache', async () => {
    const qc = new QueryClient();
    mockFetch.mockResolvedValue([detail('tackle'), detail('growl')]);

    const first = await fetchMoveDetailsCached(qc, ['Tackle', 'Growl']);
    expect(first).toHaveLength(2);
    expect(mockFetch).toHaveBeenCalledOnce();
    expect(qc.getQueryData(moveDetailKey('tackle'))).toEqual(detail('tackle'));

    // Second call is served entirely from cache — no new request.
    const second = await fetchMoveDetailsCached(qc, ['tackle', 'growl']);
    expect(second).toHaveLength(2);
    expect(mockFetch).toHaveBeenCalledOnce();
  });

  it('returns the cached subset instead of throwing when the fetch fails offline', async () => {
    const qc = new QueryClient();
    qc.setQueryData(moveDetailKey('tackle'), detail('tackle'));
    expect(qc.getQueryData(moveDetailKey('tackle'))).toBeTruthy(); // cache readback sanity
    mockFetch.mockImplementation(async () => { throw new Error('network down'); });

    const result = await fetchMoveDetailsCached(qc, ['tackle', 'hyper-beam']);
    expect(result.map((d) => d.requested_name)).toEqual(['tackle']);
  });

  it('still throws when nothing is cached and the fetch fails', async () => {
    const qc = new QueryClient();
    mockFetch.mockImplementation(async () => { throw new Error('network down'); });
    await expect(fetchMoveDetailsCached(qc, ['surf'])).rejects.toThrow('network down');
  });
});
