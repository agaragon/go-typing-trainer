import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

/**
 * Remote copy of the session history. A "sync key" (a long random secret shared
 * between the user's devices) plays the role of the user id: no login required.
 */
export const metricsValidator = v.object({
  keystrokes: v.number(),
  typedChars: v.number(),
  deletions: v.number(),
  deletedChars: v.number(),
  immediateCorrections: v.number(),
  lateCorrections: v.number(),
  accuracy: v.number(),
  elapsedMs: v.number(),
  activeMs: v.number(),
  cpm: v.number(),
  wpm: v.number(),
  finalLength: v.number(),
});

export const sessionValidator = v.object({
  id: v.string(),
  languageId: v.string(),
  challengeId: v.string(),
  startedAt: v.number(),
  endedAt: v.number(),
  updatedAt: v.number(),
  inputSource: v.union(v.literal('physical'), v.literal('virtual')),
  layoutId: v.string(),
  metrics: metricsValidator,
  /**
   * Per-character counts as JSON. Stored as a string because the keys are
   * arbitrary characters ("{", " ", "\n"), which are not valid Convex field names.
   */
  charStats: v.string(),
  /** Code typed in the session. */
  code: v.optional(v.string()),
  /** Result of the automatic evaluation (see src/evaluation). */
  evaluation: v.optional(
    v.object({
      verdict: v.union(
        v.literal('passed'),
        v.literal('failed'),
        v.literal('compile-error'),
        v.literal('requirements'),
        v.literal('timeout'),
        v.literal('crashed'),
      ),
      messages: v.array(v.string()),
    }),
  ),
});

export default defineSchema({
  sessions: defineTable({
    syncKey: v.string(),
    sessionId: v.string(),
    session: sessionValidator,
  }).index('by_key_session', ['syncKey', 'sessionId']),
});
