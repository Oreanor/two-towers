import { resolveFactions, type FactionId } from './factions';
import { resolveControllers } from './controllers';
import { createInitialState } from './initialState';
import { startTurn } from './rules';
import type { ControllerKind, GameState } from './types';

export function normalizeState(state: GameState): GameState {
  const { humanFaction, botFaction } = resolveFactions(state);
  const { humanController, botController } = resolveControllers(state);
  return {
    ...state,
    humanFaction,
    botFaction,
    humanController,
    botController,
  };
}

export type GameSetup = {
  humanFaction: FactionId;
  botFaction: FactionId;
  humanController: ControllerKind;
  botController: ControllerKind;
};

/** A fresh game, ready for the first (left-side) turn. */
export function createNewGame(setup: GameSetup): GameState {
  return startTurn(
    createInitialState(
      setup.humanFaction,
      setup.botFaction,
      setup.humanController,
      setup.botController,
    ),
    'human',
  );
}

/** Rematch with the same sides. */
export function newGameFrom(prev: GameState): GameState {
  return createNewGame(normalizeState(prev));
}
