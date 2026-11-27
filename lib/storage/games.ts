import type { GameState } from '@/lib/game/types';

/** localStorage-backed game list — the prototype's stand-in for a networked API. */

export interface SavedGame {
  id: string;
  createdAt: string;
  updatedAt: string;
  state: GameState;
}

const GAMES_KEY = 'two-towers.games';

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function listGames(): SavedGame[] {
  const games = readJson<unknown>(GAMES_KEY, []);
  return Array.isArray(games) ? games : [];
}

export function getGame(id: string): SavedGame | null {
  return listGames().find((g) => g.id === id) ?? null;
}

export function createGame(state: GameState): SavedGame {
  const now = new Date().toISOString();
  const game: SavedGame = {
    id: createGameId(),
    createdAt: now,
    updatedAt: now,
    state,
  };
  writeGames([game, ...listGames()]);
  return game;
}

function createGameId(): string {
  // Web Crypto exposes getRandomValues on HTTP LAN origins as well as HTTPS.
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

export function saveGame(game: SavedGame) {
  writeGames(listGames().map((saved) => (saved.id === game.id ? game : saved)));
}

export function deleteGame(id: string) {
  writeGames(listGames().filter((g) => g.id !== id));
}

function writeGames(games: SavedGame[]) {
  localStorage.setItem(GAMES_KEY, JSON.stringify(games));
}
