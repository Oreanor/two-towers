import type { CSSProperties } from 'react';
import { cn } from '@/lib/cn';
import { includesRef, NO_FLOATS, sameRef } from '@/lib/game/boardUi';
import { factionAsset } from '@/lib/game/factions';
import type { CellRef, GameState } from '@/lib/game/types';
import type { IncomeFloat, MoveAnim } from '@/components/board/types';
import CellView from './CellView';

type Props = {
  state: GameState;
  selected: CellRef | null;
  legalTargets: CellRef[];
  mobilizationTargets: CellRef[];
  incomeFloats: IncomeFloat[];
  moveAnim: MoveAnim | null;
  onIncomeFloatEnd: (id: number) => void;
  onCellClick: (ref: CellRef) => void;
};

const CELL_PCT = 25;

export default function Board({
  state,
  selected,
  legalTargets,
  mobilizationTargets,
  incomeFloats,
  moveAnim,
  onIncomeFloatEnd,
  onCellClick,
}: Props) {
  return (
    <div className="relative aspect-square w-full bg-board-2d bg-contain bg-center bg-no-repeat">
      <div className="absolute inset-[10.4%] grid grid-cols-4 grid-rows-4 place-items-stretch">
        {state.board.flat().map((cell) => {
          const held =
            moveAnim?.holdCell && sameRef(cell, moveAnim.to) ? moveAnim.holdCell : cell;
          return (
            <CellView
              key={`${cell.row}-${cell.col}`}
              cell={held}
              humanFaction={state.humanFaction}
              botFaction={state.botFaction}
              isSelected={selected !== null && sameRef(selected, cell)}
              isLegalTarget={includesRef(legalTargets, cell)}
              isMobilizationTarget={includesRef(mobilizationTargets, cell)}
              // Only cells with a float get the list, so the others keep equal
              // props and the memoized CellView skips re-rendering.
              incomeFloats={
                incomeFloats.some((f) => sameRef(f.ref, cell)) ? incomeFloats : NO_FLOATS
              }
              onIncomeFloatEnd={onIncomeFloatEnd}
              onCellClick={onCellClick}
            />
          );
        })}

        {moveAnim && (() => {
          const { from, to } = moveAnim;
          return (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={moveAnim.id}
              className={cn(
                'pointer-events-none absolute z-30 size-1/4 object-contain p-[5%] drop-shadow-[0_3px_6px_rgba(0,0,0,0.45)] select-none animate-slide-to',
                moveAnim.flip && 'scale-x-[-1]',
              )}
              style={
                {
                  '--fx': `${from.col * CELL_PCT}%`,
                  '--fy': `${from.row * CELL_PCT}%`,
                  '--tx': `${to.col * CELL_PCT}%`,
                  '--ty': `${to.row * CELL_PCT}%`,
                } as CSSProperties
              }
              src={factionAsset(moveAnim.faction, 'soldier')}
              alt=""
              draggable={false}
            />
          );
        })()}
      </div>
    </div>
  );
}
