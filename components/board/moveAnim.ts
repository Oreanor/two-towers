import { getCell } from '@/lib/game/selectors';
import type { GameState } from '@/lib/game/types';
import type { MoveAnim } from './types';

/** Slide (0.85s in globals.css) plus a little slack. */
const SLIDE_MS = 940;
/** 3D: the defender's death (220ms delay before the slide) adds this much. */
const KILL_EXTRA_MS = 220;

/** The animation for the move that turned `prev` into `next`, if one happened. */
export function moveAnimFor(prev: GameState, next: GameState): MoveAnim | null {
  const move = next.lastMove;
  if (!move || move.id === prev.lastMove?.id) return null;
  return {
    id: move.id,
    from: move.from,
    to: move.to,
    player: move.player,
    kind: move.kind,
    faction: move.player === 'human' ? next.humanFaction : next.botFaction,
    flip: move.player === 'human',
    // What stood on the target before the move — shown until the slide lands.
    holdCell: getCell(prev.board, move.to),
  };
}

/** An attack that wipes out a defending garrison (3D plays a death animation). */
export function moveKillsDefender(anim: MoveAnim): boolean {
  const hold = anim.holdCell;
  return (
    anim.kind === 'attack' &&
    !!hold &&
    hold.owner != null &&
    hold.owner !== anim.player &&
    hold.soldiers > 0
  );
}

export function moveAnimDuration(anim: MoveAnim, view: '2d' | '3d'): number {
  return view === '3d' && moveKillsDefender(anim) ? SLIDE_MS + KILL_EXTRA_MS : SLIDE_MS;
}
