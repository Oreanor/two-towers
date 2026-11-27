'use client';

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

export function useBrowserReady(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
