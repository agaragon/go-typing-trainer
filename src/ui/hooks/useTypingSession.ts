import { useCallback, useEffect, useRef, useState } from 'react';
import { InputCapture } from '../../capture/inputCapture';
import type { InputEvent } from '../../domain/types';

export interface TypingSession {
  textareaRef: (el: HTMLTextAreaElement | null) => void;
  events: readonly InputEvent[];
  /** Timestamp (capture clock) of the first event, or null before typing. */
  startedAt: number | null;
  restart: () => void;
  insertTab: () => void;
  now: () => number;
}

/**
 * Glue between the capture layer and React. The timer starts at the first
 * input event, not when the challenge opens: reading the prompt is not typing.
 */
export function useTypingSession(now: () => number = () => performance.now(), indentSpaces: number | null = null): TypingSession {
  const [events, setEvents] = useState<InputEvent[]>([]);
  const captureRef = useRef<InputCapture | null>(null);
  const [el, setEl] = useState<HTMLTextAreaElement | null>(null);
  const elRef = useRef<HTMLTextAreaElement | null>(null);
  elRef.current = el;
  const nowRef = useRef(now);

  if (!captureRef.current) {
    captureRef.current = new InputCapture({
      now: () => nowRef.current(),
      onEvent: (ev) => setEvents((prev) => [...prev, ev]),
    });
  }

  captureRef.current.setIndentSpaces(indentSpaces);

  // Attaching in an effect (not in the ref callback) keeps listeners correct
  // across StrictMode's mount → unmount → mount cycle.
  useEffect(() => (el ? captureRef.current!.attach(el) : undefined), [el]);

  const restart = useCallback(() => {
    if (elRef.current) {
      elRef.current.value = '';
      elRef.current.focus();
    }
    captureRef.current!.sync();
    setEvents([]);
  }, []);

  const insertTab = useCallback(() => {
    captureRef.current!.insertTab();
    elRef.current?.focus();
  }, []);

  return {
    textareaRef: setEl,
    events,
    startedAt: events[0]?.t ?? null,
    restart,
    insertTab,
    now: () => nowRef.current(),
  };
}
