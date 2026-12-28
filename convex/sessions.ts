import { mutation, query } from './_generated/server';
import { ConvexError, v } from 'convex/values';
import { sessionValidator } from './schema';

/** Mirrors MAX_SESSIONS on the client. */
const MAX_SESSIONS = 1000;
const MAX_CHARSTATS_LENGTH = 20_000;
const MAX_CODE_LENGTH = 50_000;

function assertKey(syncKey: string): void {
  if (!/^[a-z0-9]{24,64}$/.test(syncKey)) throw new ConvexError('Invalid sync key');
}

export const list = query({
  args: { syncKey: v.string() },
  handler: async (ctx, { syncKey }) => {
    assertKey(syncKey);
    const rows = await ctx.db
      .query('sessions')
      .withIndex('by_key_session', (q) => q.eq('syncKey', syncKey))
      .take(MAX_SESSIONS);
    return rows.map((r) => r.session);
  },
});

/** Idempotent: re-sending a session is harmless; the newest `updatedAt` wins. */
export const upsert = mutation({
  args: { syncKey: v.string(), session: sessionValidator },
  handler: async (ctx, { syncKey, session }) => {
    assertKey(syncKey);
    if (session.charStats.length > MAX_CHARSTATS_LENGTH) throw new ConvexError('charStats too large');
    if ((session.code?.length ?? 0) > MAX_CODE_LENGTH) throw new ConvexError('code too large');
    if ((session.evaluation?.messages.length ?? 0) > 20) throw new ConvexError('too many messages');
    const existing = await ctx.db
      .query('sessions')
      .withIndex('by_key_session', (q) => q.eq('syncKey', syncKey).eq('sessionId', session.id))
      .unique();
    if (!existing) {
      await ctx.db.insert('sessions', { syncKey, sessionId: session.id, session });
    } else if (existing.session.updatedAt < session.updatedAt) {
      await ctx.db.patch(existing._id, { session });
    }
    return null;
  },
});

export const clear = mutation({
  args: { syncKey: v.string() },
  handler: async (ctx, { syncKey }) => {
    assertKey(syncKey);
    const rows = await ctx.db
      .query('sessions')
      .withIndex('by_key_session', (q) => q.eq('syncKey', syncKey))
      .take(MAX_SESSIONS);
    for (const r of rows) await ctx.db.delete(r._id);
    return rows.length;
  },
});
