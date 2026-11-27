'use client';

import { memo, type CSSProperties } from 'react';
import { cn } from '@/lib/cn';
import { includesRef, factionOf, ownerBg, NO_FLOATS, sameRef } from '@/lib/game/boardUi';
import { BOARD_SIZE } from '@/lib/game/constants';
import { moveKillsDefender } from '@/components/board/moveAnim';
import { rotateRef, type BoardRotation } from '@/lib/game/boardRotation';
import {
  isoFigCenter,
  isoStackOffsets,
  isoTileCenter,
  isoTileHighlight,
  isoTileOwner,
  ISO_CASTLE_LIFT,
  ISO_CASTLE_W,
  ISO_FORT_W,
  ISO_SOLDIER_W,
  ISO_TILE_H_ADJ,
  ISO_TILE_W_ADJ,
} from '@/lib/game/isoLayout';
import { factionAsset, soldierSpriteAdjust } from '@/lib/game/factions';
import type { Cell, CellRef, GameState, PlayerId } from '@/lib/game/types';
import type { FactionId } from '@/lib/game/factions';
import type { IncomeFloat, MoveAnim } from '@/components/board/types';

type Props = {
  state: GameState;
  selected: CellRef | null;
  legalTargets: CellRef[];
  mobilizationTargets: CellRef[];
  incomeFloats: IncomeFloat[];
  moveAnim: MoveAnim | null;
  rotation: BoardRotation;
  userSide: PlayerId | null;
  onIncomeFloatEnd: (id: number) => void;
  onCellClick: (ref: CellRef) => void;
  className?: string;
};

function Fig({
  left,
  top,
  width,
  src,
  flip,
  className,
  style,
  z,
  onClick,
}: {
  left: number;
  top: number;
  width: number;
  src: string;
  flip: boolean;
  className?: string;
  style?: CSSProperties;
  z?: number;
  onClick?: () => void;
}) {
  return (
    <div
      className={cn(
        'iso-fig pointer-events-none absolute h-auto -translate-x-1/2 -translate-y-[82%] origin-bottom select-none drop-shadow-[0_4px_5px_rgba(0,0,0,0.45)]',
        onClick && 'iso-fig-click pointer-events-auto cursor-pointer',
        className,
      )}
      style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, zIndex: z, ...style }}
      onClick={onClick}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className={cn('block size-full h-auto', flip && 'scale-x-[-1]')}
        src={src}
        alt=""
        draggable={false}
      />
    </div>
  );
}

function cellFigs(
  cell: Cell,
  faction: FactionId,
  center: { left: number; top: number },
  className?: string,
  onClick?: () => void,
  zBase = 0,
) {
  if (cell.building === 'mainCastle' || cell.building === 'fort') {
    const asset = cell.building === 'mainCastle' ? 'castle' : 'fort';
    return [
      <Fig
        key="b"
        left={center.left}
        top={center.top + (cell.building === 'mainCastle' ? ISO_CASTLE_LIFT : 0)}
        width={cell.building === 'mainCastle' ? ISO_CASTLE_W : ISO_FORT_W}
        src={factionAsset(faction, asset)}
        flip={false}
        className={className}
        onClick={onClick}
        z={zBase}
      />,
    ];
  }
  if (cell.soldiers <= 0) return [];
  const adj = soldierSpriteAdjust(faction, cell.owner === 'human');
  const src = factionAsset(faction, 'soldier');
  return isoStackOffsets(cell.soldiers).map(({ dx, dy }, i) => (
    <Fig
      key={`s${i}`}
      z={zBase + i}
      left={center.left + dx}
      top={center.top + dy}
      width={ISO_SOLDIER_W * adj.scale}
      src={src}
      flip={cell.owner === 'human'}
      className={className}
      onClick={onClick}
    />
  ));
}

export default function IsoBoard({
  state,
  selected,
  legalTargets,
  mobilizationTargets,
  incomeFloats,
  moveAnim,
  rotation,
  userSide,
  onIncomeFloatEnd,
  onCellClick,
  className,
}: Props) {
  return (
    <div
      className={cn(
        'relative isolate z-0 aspect-[1449/604] h-full w-auto bg-board-3d bg-contain bg-center bg-no-repeat',
        className,
      )}
    >
      {ISO_SLOTS[rotation].map((slot) => {
        const cell = state.board[slot.row][slot.col];
        return (
          <IsoCell
            key={`${slot.row}-${slot.col}`}
            slot={slot}
            cell={cell}
            faction={factionOf(cell, state.humanFaction, state.botFaction)}
            hideFigures={!!moveAnim && sameRef(moveAnim.to, slot)}
            mine={userSide != null && cell.owner === userSide}
            isSelected={selected !== null && sameRef(selected, slot)}
            isLegal={includesRef(legalTargets, slot)}
            isMobilize={includesRef(mobilizationTargets, slot)}
            incomeFloats={
              incomeFloats.some((f) => sameRef(f.ref, slot)) ? incomeFloats : NO_FLOATS
            }
            onIncomeFloatEnd={onIncomeFloatEnd}
            onCellClick={onCellClick}
          />
        );
      })}

      {moveAnim && <MoveLayer state={state} anim={moveAnim} rotation={rotation} />}
    </div>
  );
}

/** Screen placement of each logical cell, per rotation, in back-to-front
 *  paint order. Pure geometry — computed once instead of on every render. */
type IsoSlot = {
  row: number;
  col: number;
  tile: { left: number; top: number };
  fig: { left: number; top: number };
  depth: number;
};

const ISO_SLOTS: Record<BoardRotation, IsoSlot[]> = {
  0: buildIsoSlots(0),
  1: buildIsoSlots(1),
  2: buildIsoSlots(2),
  3: buildIsoSlots(3),
};

function buildIsoSlots(rotation: BoardRotation): IsoSlot[] {
  const slots: IsoSlot[] = [];
  for (let row = 0; row < BOARD_SIZE; row++) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      const s = rotateRef({ row, col }, rotation);
      slots.push({
        row,
        col,
        tile: isoTileCenter(s.row, s.col),
        fig: isoFigCenter(s.row, s.col),
        depth: s.row + s.col,
      });
    }
  }
  return slots.sort((a, b) => a.depth - b.depth);
}

/** Memoized: on a typical move only the two touched cells re-render. */
const IsoCell = memo(function IsoCell({
  slot,
  cell,
  faction,
  hideFigures,
  mine,
  isSelected,
  isLegal,
  isMobilize,
  incomeFloats,
  onIncomeFloatEnd,
  onCellClick,
}: {
  slot: IsoSlot;
  cell: Cell;
  faction: FactionId | null;
  hideFigures: boolean;
  mine: boolean;
  isSelected: boolean;
  isLegal: boolean;
  isMobilize: boolean;
  incomeFloats: readonly IncomeFloat[];
  onIncomeFloatEnd: (id: number) => void;
  onCellClick: (ref: CellRef) => void;
}) {
  const { row: r, col: c, tile: tilePos, fig: fpos, depth } = slot;
  const onClick = () => onCellClick({ row: r, col: c });
  const lift = cell.building ? 20 : 14;
  const cellFloats = incomeFloats.filter((f) => sameRef(f.ref, slot));

  return (
    <div
      className={cn('pointer-events-none absolute inset-0', mine && 'iso-cell-mine')}
    >
      <button
        className={cn(
          'iso-tile pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer border-none p-0 transition-colors [clip-path:polygon(50%_0,100%_50%,50%_100%,0_50%)]',
          isoTileOwner(cell.owner),
          isoTileHighlight(isSelected, isLegal, isMobilize),
        )}
        style={{
          left: `${tilePos.left}%`,
          top: `${tilePos.top}%`,
          width: `${ISO_TILE_W_ADJ}%`,
          height: `${ISO_TILE_H_ADJ}%`,
        }}
        onClick={onClick}
        aria-label={`${r},${c}`}
      />

      {!hideFigures &&
        faction &&
        cellFigs(
          cell,
          faction,
          fpos,
          undefined,
          onClick,
          // Front cells (higher depth) sit above back ones; +i within stack.
          depth * 10,
        )}

      {!hideFigures && cell.owner !== null && cell.soldiers > 0 && (
        <span
          className={cn(
            'iso-count absolute -translate-x-1/2 -translate-y-full min-w-6 rounded-full px-[7px] py-px text-center text-[15px] leading-snug font-extrabold text-white tabular-nums shadow-[0_1px_4px_rgba(0,0,0,0.45)]',
            ownerBg(cell.owner),
          )}
          style={{
            left: `${fpos.left}%`,
            top: `${fpos.top - lift}%`,
            // Always above every figure (max ~64) so neighbours never hide it.
            zIndex: 200 + depth,
          }}
        >
          {cell.soldiers}
        </span>
      )}

      {cellFloats.map((f) => (
        <span
          key={f.id}
          className={cn(
            'pointer-events-none absolute z-[300] rounded-full px-[9px] py-0.5 text-lg leading-tight font-extrabold text-white shadow-[0_2px_6px_rgba(0,0,0,0.4)] animate-float-up-iso',
            ownerBg(cell.owner),
          )}
          style={{ left: `${tilePos.left}%`, top: `${tilePos.top}%` }}
          onAnimationEnd={() => onIncomeFloatEnd(f.id)}
        >
          +{f.amount}
        </span>
      ))}
    </div>
  );
});

function MoveLayer({
  state,
  anim,
  rotation,
}: {
  state: GameState;
  anim: MoveAnim;
  rotation: BoardRotation;
}) {
  const fromSlot = rotateRef(anim.from, rotation);
  const toSlot = rotateRef(anim.to, rotation);
  const from = isoFigCenter(fromSlot.row, fromSlot.col);
  const to = isoFigCenter(toSlot.row, toSlot.col);
  const arrived = state.board[anim.to.row][anim.to.col];
  const hold = anim.holdCell;

  const killsDefender = moveKillsDefender(anim);
  const holdStays =
    !killsDefender && !!hold && hold.owner === anim.player && hold.soldiers > 0;

  const defenderFaction = hold
    ? factionOf(hold, state.humanFaction, state.botFaction)
    : null;

  const slideDelay = killsDefender ? 220 : 0;
  const adj = soldierSpriteAdjust(anim.faction, anim.flip);
  const offsets = isoStackOffsets(arrived.soldiers > 0 ? arrived.soldiers : 1);
  const soldierSrc = factionAsset(anim.faction, 'soldier');

  return (
    <div className="pointer-events-none absolute inset-0 z-[400]">
      {killsDefender &&
        defenderFaction &&
        cellFigs(hold!, defenderFaction, to, 'animate-iso-fig-die')}

      {holdStays && defenderFaction && cellFigs(hold!, defenderFaction, to)}

      {offsets.map(({ dx, dy }, i) => (
        <Fig
          key={`m${i}`}
          left={from.left + dx}
          top={from.top + dy}
          width={ISO_SOLDIER_W * adj.scale}
          src={soldierSrc}
          flip={anim.flip}
          className="animate-slide-to"
          z={50 + i}
          style={
            {
              '--fx': `${from.left + dx}%`,
              '--fy': `${from.top + dy}%`,
              '--tx': `${to.left + dx}%`,
              '--ty': `${to.top + dy}%`,
              animationDelay: `${slideDelay}ms`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
