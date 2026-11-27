import type { Cell, CellRef } from './types';
import type { FactionId } from './factions';
import type { IncomeFloat } from '@/components/board/types';

export function sameRef(a: CellRef, b: CellRef): boolean {
  return a.row === b.row && a.col === b.col;
}

export function includesRef(list: CellRef[], ref: CellRef): boolean {
  return list.some((r) => sameRef(r, ref));
}

/** Shared empty list, so cells without income floats get a stable prop. */
export const NO_FLOATS: readonly IncomeFloat[] = [];

/** Solid side colour for badges and income floats. */
export function ownerBg(owner: Cell['owner']): string | null {
  if (owner === 'human') return 'bg-human';
  if (owner === 'bot') return 'bg-bot';
  return null;
}

export function factionOf(
  cell: Cell,
  humanFaction: FactionId,
  botFaction: FactionId,
): FactionId | null {
  if (cell.owner === 'human') return humanFaction;
  if (cell.owner === 'bot') return botFaction;
  return null;
}
