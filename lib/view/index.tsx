'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useBrowserReady } from '@/lib/useBrowserReady';

export type BoardView = '2d' | '3d';

const STORAGE_KEY = 'two-towers.boardview';

interface BoardViewContextValue {
  view: BoardView;
  setView: (view: BoardView) => void;
}

const BoardViewContext = createContext<BoardViewContextValue | null>(null);

function storedView(): BoardView {
  try {
    return localStorage.getItem(STORAGE_KEY) === '3d' ? '3d' : '2d';
  } catch {
    return '2d';
  }
}

export function BoardViewProvider({ children }: { children: ReactNode }) {
  const browserReady = useBrowserReady();
  const [viewOverride, setViewState] = useState<BoardView>();
  const view = useMemo(
    () => viewOverride ?? (browserReady ? storedView() : '2d'),
    [browserReady, viewOverride],
  );

  const setView = useCallback((next: BoardView) => {
    setViewState(next);
    localStorage.setItem(STORAGE_KEY, next);
  }, []);

  const value = useMemo<BoardViewContextValue>(() => ({ view, setView }), [view, setView]);

  return (
    <BoardViewContext.Provider value={value}>
      {children}
    </BoardViewContext.Provider>
  );
}

export function useBoardView(): BoardViewContextValue {
  const ctx = useContext(BoardViewContext);
  if (!ctx) throw new Error('useBoardView must be used within BoardViewProvider');
  return ctx;
}
