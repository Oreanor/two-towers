'use client';

import { useEffect, useState } from 'react';

/**
 * Module-level image cache: each URL is fetched (and, best effort, decoded)
 * once per page session. The Image objects are kept alive so the bitmaps stay
 * in the browser's memory cache — later <img> / background-image uses paint at once.
 */
const pending = new Map<string, Promise<void>>();
const settled = new Set<string>();
const retained: HTMLImageElement[] = [];

/** Upper bound on waiting for decode(): it only resolves once the page renders
 *  frames, so in a background tab it would otherwise hang until shown. */
const DECODE_WAIT_MS = 150;

function loaded(img: HTMLImageElement): Promise<void> {
  if (img.complete) return Promise.resolve();
  return new Promise((resolve) => {
    // A broken image must not block the UI forever — errors count as done.
    img.addEventListener('load', () => resolve(), { once: true });
    img.addEventListener('error', () => resolve(), { once: true });
  });
}

/** Start fetching an image. Resolves (never rejects) once it is usable. */
export function preloadImage(url: string): Promise<void> {
  let promise = pending.get(url);
  if (!promise) {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    retained.push(img);
    promise = loaded(img)
      .then(() =>
        Promise.race([
          img.decode().catch(() => {}),
          new Promise<void>((resolve) => setTimeout(resolve, DECODE_WAIT_MS)),
        ]),
      )
      .then(() => {
        settled.add(url);
      });
    pending.set(url, promise);
  }
  return promise;
}

/** True once every URL is loaded. Synchronously true for URLs that already
 *  settled, so revisiting a cached view never flashes a loader. */
export function useImagesReady(urls: readonly string[]): boolean {
  const key = urls.join('\n');
  const [readyKey, setReadyKey] = useState<string | null>(null);
  const alreadySettled = urls.every((url) => settled.has(url));

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    Promise.all(key.split('\n').map(preloadImage)).then(() => {
      if (!cancelled) setReadyKey(key);
    });
    return () => {
      cancelled = true;
    };
  }, [key]);

  return alreadySettled || readyKey === key;
}
