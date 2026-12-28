import { ConvexHttpClient } from 'convex/browser';
import { anyApi } from 'convex/server';
import type { RemoteSession } from './merge';

/** What the sync service needs from a server. Convex is one implementation. */
export interface RemoteHistory {
  list(syncKey: string): Promise<RemoteSession[]>;
  upsert(syncKey: string, session: RemoteSession): Promise<void>;
  clear(syncKey: string): Promise<void>;
}

/**
 * Convex implementation over HTTP. `anyApi` references the functions in
 * convex/sessions.ts by name, so the web app does not import server code.
 */
export function convexRemote(url: string): RemoteHistory {
  const client = new ConvexHttpClient(url);
  const fns = anyApi.sessions!;
  return {
    list: (syncKey) => client.query(fns.list!, { syncKey }) as Promise<RemoteSession[]>,
    upsert: async (syncKey, session) => {
      await client.mutation(fns.upsert!, { syncKey, session });
    },
    clear: async (syncKey) => {
      await client.mutation(fns.clear!, { syncKey });
    },
  };
}
