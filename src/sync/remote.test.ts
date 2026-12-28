import { describe, expect, it, vi } from 'vitest';

const query = vi.fn();
const mutation = vi.fn();
vi.mock('convex/browser', () => ({
  ConvexHttpClient: vi.fn(function (this: object, url: string) {
    Object.assign(this, { url, query, mutation });
  }),
}));

describe('convexRemote', () => {
  it('calls the Convex functions by name with the sync key', async () => {
    const { convexRemote } = await import('./remote');
    const { getFunctionName } = await import('convex/server');
    const remote = convexRemote('https://example.convex.cloud');
    query.mockResolvedValue([]);
    await remote.list('k');
    await remote.upsert('k', { id: 's' } as never);
    await remote.clear('k');
    expect(getFunctionName(query.mock.calls[0]![0])).toBe('sessions:list');
    expect(query.mock.calls[0]![1]).toEqual({ syncKey: 'k' });
    expect(getFunctionName(mutation.mock.calls[0]![0])).toBe('sessions:upsert');
    expect(mutation.mock.calls[0]![1]).toEqual({ syncKey: 'k', session: { id: 's' } });
    expect(getFunctionName(mutation.mock.calls[1]![0])).toBe('sessions:clear');
  });
});
