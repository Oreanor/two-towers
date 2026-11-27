'use client';

import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { useModalDismiss } from './useModalDismiss';

/** Matches `animate-modal-out` duration in globals.css. */
const EXIT_MS = 180;

export function useAnimatedClose(onClose: () => void): {
  closing: boolean;
  close: () => void;
} {
  const [closing, setClosing] = useState(false);
  const finishClose = useEffectEvent(onClose);

  const close = useCallback(() => {
    setClosing(true);
  }, []);

  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(() => finishClose(), EXIT_MS);
    return () => clearTimeout(timer);
  }, [closing]);
  useModalDismiss(close);

  return { closing, close };
}
