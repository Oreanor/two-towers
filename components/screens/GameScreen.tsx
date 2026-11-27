'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import AmountModal from '@/components/AmountModal';
import AppHeader from '@/components/AppHeader';
import ResultModal from '@/components/ResultModal';
import Scoreboard from '@/components/Scoreboard';
import Button from '@/components/ui/Button';
import ScreenLayout, { SCREEN_BASE } from '@/components/ui/ScreenLayout';
import type { IncomeFloat, MoveAnim } from '@/components/board/types';
import GameBoardArea from '@/components/screens/game/GameBoardArea';
import GameHintBar from '@/components/screens/game/GameHintBar';
import { moveAnimDuration, moveAnimFor } from '@/components/board/moveAnim';
import { useAuth } from '@/lib/auth/AuthContext';
import { useI18n } from '@/lib/i18n';
import { cn } from '@/lib/cn';
import { useBoardView } from '@/lib/view';
import { BOARD_ART } from '@/lib/assets';
import { preloadImage, useImagesReady } from '@/lib/useImagesReady';
import { factionAsset, factionBoardSprites } from '@/lib/game/factions';
import { executeBotTurn } from '@/lib/game/bot';
import {
  humanControlledSide,
  isAiControlled,
} from '@/lib/game/controllers';
import { FORT_COST } from '@/lib/game/constants';
import { type BoardRotation } from '@/lib/game/boardRotation';
import { gameHintText, isHumanTurn } from '@/lib/game/gameHint';
import {
  attackCell,
  buildFort,
  canAttack,
  canBuildFort,
  canMove,
  canOccupy,
  canPlaceIncome,
  effectiveDefense,
  endTurn,
  moveSoldiers,
  occupyNeutralCell,
  passTurn,
  placeIncome,
} from '@/lib/game/rules';
import {
  autoCastleIncome,
  getCell,
  getMobilizationCells,
  getNeighbors,
  incomeTargetIsCastleOnly,
  opponentOf,
  refOf,
} from '@/lib/game/selectors';
import { newGameFrom, normalizeState } from '@/lib/game/session';
import { includesRef, sameRef } from '@/lib/game/boardUi';
import type { CellRef, GameState } from '@/lib/game/types';
import {
  getGame,
  saveGame,
  type SavedGame,
} from '@/lib/storage/games';

const AI_BEFORE_MIN_MS = 450;
const AI_BEFORE_MAX_MS = 900;
const AI_AFTER_MS = 350;

export default function GameScreen({ gameId }: { gameId: string }) {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const { view } = useBoardView();
  const router = useRouter();

  const [envelope, setEnvelope] = useState<SavedGame | null>(() => {
    const game = getGame(gameId);
    return game ? { ...game, state: normalizeState(game.state) } : null;
  });
  const envelopeRef = useRef(envelope);
  const [saveFailed, setSaveFailed] = useState(false);
  const [selected, setSelected] = useState<CellRef | null>(null);
  const [pendingTarget, setPendingTarget] = useState<CellRef | null>(null);
  const [allocTarget, setAllocTarget] = useState<CellRef | null>(null);
  const autoAllocTurnRef = useRef<string | null>(null);
  const lastAiCommitRef = useRef(0);
  const [incomeFloats, setIncomeFloats] = useState<IncomeFloat[]>([]);
  const [boardRotation, setBoardRotation] = useState<BoardRotation>(0);
  const [moveAnim, setMoveAnim] = useState<MoveAnim | null>(null);
  const [resultClosed, setResultClosed] = useState(false);
  // 2D is never rotated; 3D keeps its rotation across view switches.
  const rotation: BoardRotation = view === '3d' ? boardRotation : 0;

  const updateState = useCallback((fn: (s: GameState) => GameState) => {
    const previous = envelopeRef.current;
    if (!previous) return;
    const nextState = fn(previous.state);
    if (nextState === previous.state) return;
    const next = { ...previous, state: nextState, updatedAt: new Date().toISOString() };
    envelopeRef.current = next;
    setEnvelope(next);
    // Start the move animation in the same batch as the state change, so the
    // board never paints a frame of the arrived piece before the slide.
    const anim = moveAnimFor(previous.state, nextState);
    if (anim) setMoveAnim(anim);
    try {
      saveGame(next);
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  }, []);

  const addIncomeFloat = useCallback((ref: CellRef, amount: number) => {
    setIncomeFloats((prev) => [
      ...prev,
      { id: Date.now() + Math.random(), ref, amount },
    ]);
  }, []);

  const removeIncomeFloat = useCallback((id: number) => {
    setIncomeFloats((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const state = envelope?.state ?? null;

  // Fetch + decode every board image up front (both views, both factions), so
  // switching view or building the first fort never paints a half-loaded
  // board. The board for the current view stays hidden until its art is ready.
  const humanFaction = state?.humanFaction;
  const botFaction = state?.botFaction;
  const sprites = useMemo(
    () =>
      humanFaction && botFaction
        ? [...factionBoardSprites(humanFaction), ...factionBoardSprites(botFaction)]
        : [],
    [humanFaction, botFaction],
  );
  const boardImages = useMemo(() => [BOARD_ART[view], ...sprites], [view, sprites]);
  const boardReady = useImagesReady(boardImages);

  useEffect(() => {
    preloadImage(BOARD_ART['2d']);
    preloadImage(BOARD_ART['3d']);
    if (humanFaction) preloadImage(factionAsset(humanFaction, 'shield'));
    if (botFaction) preloadImage(factionAsset(botFaction, 'shield'));
  }, [humanFaction, botFaction]);

  // Clear the move animation once it has played out.
  useEffect(() => {
    if (!moveAnim) return;
    const timer = setTimeout(() => setMoveAnim(null), moveAnimDuration(moveAnim, view));
    return () => clearTimeout(timer);
  }, [moveAnim, view]);

  const activePlayer = state?.currentPlayer ?? null;
  const userSide = state ? humanControlledSide(state) : null;
  const userTurn = state ? isHumanTurn(state) : false;
  const isUserActing = userTurn && state!.phase === 'action';
  const isUserAllocating = userTurn && state!.phase === 'allocate';

  useEffect(() => {
    if (!state || state.phase === 'gameOver') return;
    if (!isAiControlled(state, state.currentPlayer)) return;
    // Don't let the bot move while the board is still hidden behind the loader.
    if (!boardReady) return;
    // Hold the bot's next move until the current move's animation has fully
    // played out — otherwise (esp. bot vs bot) moves commit faster than the
    // ~1s slide and the animations visibly skip. The effect re-runs when
    // moveAnim clears.
    if (moveAnim) return;
    const snapshot = state;
    const afterRemaining = Math.max(
      0,
      AI_AFTER_MS - (Date.now() - lastAiCommitRef.current),
    );
    const beforeDelay =
      AI_BEFORE_MIN_MS + Math.random() * (AI_BEFORE_MAX_MS - AI_BEFORE_MIN_MS);
    const timer = setTimeout(() => {
      const floater = autoCastleIncome(snapshot);
      if (floater) addIncomeFloat(floater.ref, floater.amount);
      updateState((s) =>
        s === snapshot && s.phase !== 'gameOver' && isAiControlled(s, s.currentPlayer)
          ? executeBotTurn(s)
          : s,
      );
      lastAiCommitRef.current = Date.now();
    }, afterRemaining + beforeDelay);
    return () => clearTimeout(timer);
  }, [state, moveAnim, boardReady, updateState, addIncomeFloat]);

  const sourceCell = state && selected ? getCell(state.board, selected) : null;

  const legalTargets = useMemo(() => {
    if (!state || !isUserActing || !selected || !sourceCell || !activePlayer)
      return [];
    return getNeighbors(state.board, selected)
      .filter(
        (n) =>
          canMove(state, selected, refOf(n), 1) ||
          canOccupy(state, selected, refOf(n), 1) ||
          canAttack(state, selected, refOf(n), sourceCell.soldiers),
      )
      .map(refOf);
  }, [state, selected, sourceCell, isUserActing, activePlayer]);

  const mobilizationTargets = useMemo(() => {
    if (!state || !isUserAllocating || !activePlayer) return [];
    if (incomeTargetIsCastleOnly(state.board, activePlayer)) return [];
    return getMobilizationCells(state.board, activePlayer).map(refOf);
  }, [state, isUserAllocating, activePlayer]);

  useEffect(() => {
    if (!state || !userTurn || !boardReady) return;
    const auto = autoCastleIncome(state);
    if (!auto) return;

    const turnKey = `${state.round}-${state.currentPlayer}`;
    if (autoAllocTurnRef.current === turnKey) return;
    autoAllocTurnRef.current = turnKey;

    addIncomeFloat(auto.ref, auto.amount);
    updateState((s) => placeIncome(s, auto.ref, auto.amount));
  }, [state, userTurn, boardReady, updateState, addIncomeFloat]);

  function finishUserAction(next: GameState) {
    setSelected(null);
    setPendingTarget(null);
    updateState(() => endTurn(next));
  }

  function handleCellClick(ref: CellRef) {
    if (!state || !activePlayer || state.phase === 'gameOver' || !userTurn) return;

    if (isUserAllocating) {
      if (incomeTargetIsCastleOnly(state.board, activePlayer)) return;
      if (canPlaceIncome(state, ref)) setAllocTarget(ref);
      return;
    }

    const cell = getCell(state.board, ref);

    if (!selected) {
      if (cell.owner === activePlayer && cell.soldiers > 0) setSelected(ref);
      return;
    }

    if (sameRef(selected, ref)) {
      setSelected(null);
      return;
    }

    if (includesRef(legalTargets, ref)) {
      setPendingTarget(ref);
      return;
    }

    if (cell.owner === activePlayer && cell.soldiers > 0) setSelected(ref);
  }

  // A click handler with a stable identity, so memoized cells don't all
  // re-render whenever the game state (and thus handleCellClick) changes.
  const cellClickRef = useRef(handleCellClick);
  useLayoutEffect(() => {
    cellClickRef.current = handleCellClick;
  });
  const onCellClick = useCallback((ref: CellRef) => cellClickRef.current(ref), []);

  function confirmAllocation(n: number) {
    const target = allocTarget;
    setAllocTarget(null);
    if (!state || !target || !canPlaceIncome(state, target)) return;
    updateState((s) => placeIncome(s, target, n));
  }

  function confirmMove(n: number) {
    if (!state || !selected || !pendingTarget || !activePlayer) return;
    if (canAttack(state, selected, pendingTarget, n)) {
      finishUserAction(attackCell(state, selected, pendingTarget, n));
    } else if (canOccupy(state, selected, pendingTarget, n)) {
      finishUserAction(occupyNeutralCell(state, selected, pendingTarget, n));
    } else if (canMove(state, selected, pendingTarget, n)) {
      finishUserAction(moveSoldiers(state, selected, pendingTarget, n));
    } else {
      setPendingTarget(null);
    }
  }

  function handleBuildFort() {
    if (state && selected && canBuildFort(state, selected)) {
      finishUserAction(buildFort(state, selected));
    }
  }

  function handlePass() {
    if (!isUserActing || !state) return;
    setSelected(null);
    updateState(passTurn);
  }

  function handleRestart() {
    setSelected(null);
    setPendingTarget(null);
    setAllocTarget(null);
    autoAllocTurnRef.current = null;
    setIncomeFloats([]);
    setBoardRotation(0);
    setMoveAnim(null);
    setResultClosed(false);
    updateState(newGameFrom);
  }

  if (!state) {
    return (
      <ScreenLayout centered>
        <p className="text-muted">{t('game.notFound')}</p>
        <Button onClick={() => router.push('/')}>{t('game.toLobby')}</Button>
      </ScreenLayout>
    );
  }

  const hint = gameHintText(state, selected !== null, t);
  const showFortButton =
    isUserActing && selected !== null && canBuildFort(state, selected);
  const showPlayAgain = state.phase === 'gameOver' && resultClosed;
  const showResult =
    state.phase === 'gameOver' && state.winner !== null && !resultClosed;

  const targetCell =
    pendingTarget ? getCell(state.board, pendingTarget) : null;
  const moveModal =
    sourceCell && targetCell && activePlayer
      ? targetCell.owner === opponentOf(activePlayer)
        ? {
            title: t('game.actAttack'),
            hint: t('game.defenseHint', { d: effectiveDefense(targetCell) }),
            min: effectiveDefense(targetCell) + 1,
          }
        : targetCell.owner === null
          ? { title: t('game.actOccupy'), hint: undefined, min: 1 }
          : { title: t('game.actMove'), hint: undefined, min: 1 }
      : null;

  return (
    <div
      className={cn(
        SCREEN_BASE,
        'items-center gap-3',
        view === '2d' && 'max-w-[520px] [--game-column-w:min(480px,92vw)]',
        view === '3d' && 'max-w-[min(96vw,1100px)] [--game-column-w:96vw] md:[--game-column-w:min(72vw,1200px)]',
      )}
    >
      <AppHeader name={user?.name} onLogout={logout} className="w-[var(--game-column-w)]" />

      {saveFailed && <p role="alert">{t('common.storageError')}</p>}

      <Scoreboard state={state} youName={user?.name ?? t('common.you')} />

      <GameHintBar
        hint={hint}
        showFortButton={showFortButton}
        showPass={isUserActing}
        showPlayAgain={showPlayAgain}
        onBuildFort={handleBuildFort}
        onPass={handlePass}
        onPlayAgain={handleRestart}
        buildFortLabel={t('game.buildFort', { cost: FORT_COST })}
        passLabel={t('game.pass')}
        playAgainLabel={t('result.again')}
      />

      <GameBoardArea
        view={view}
        ready={boardReady}
        loadingLabel={t('common.loading')}
        state={state}
        selected={selected}
        legalTargets={legalTargets}
        mobilizationTargets={mobilizationTargets}
        incomeFloats={incomeFloats}
        moveAnim={moveAnim}
        rotation={rotation}
        userSide={userSide}
        onRotationChange={setBoardRotation}
        onIncomeFloatEnd={removeIncomeFloat}
        onCellClick={onCellClick}
        rotateLabel={t('game.rotateBoard')}
      />

      {allocTarget && (
        <AmountModal
          title={t('game.allocateTitle')}
          min={1}
          max={state.pendingIncome}
          initial={state.pendingIncome}
          goLabel={
            getCell(state.board, allocTarget).building === 'fort'
              ? t('game.inFort')
              : t('game.inCastle')
          }
          stayLabel={t('game.reserveCount')}
          stayBase={state.pendingIncome}
          confirmLabel={t('common.ok')}
          onConfirm={confirmAllocation}
          onClose={() => setAllocTarget(null)}
        />
      )}

      {pendingTarget && sourceCell && moveModal && (
        <AmountModal
          title={moveModal.title}
          hint={moveModal.hint}
          min={moveModal.min}
          max={sourceCell.soldiers}
          initial={sourceCell.soldiers}
          goLabel={t('game.goCount')}
          stayLabel={t('game.stayCount')}
          stayBase={sourceCell.soldiers}
          confirmLabel={t('common.ok')}
          onConfirm={confirmMove}
          onClose={() => setPendingTarget(null)}
        />
      )}

      {showResult && state.winner && (
        <ResultModal
          state={state}
          winner={state.winner}
          onAgain={handleRestart}
          onClose={() => setResultClosed(true)}
        />
      )}
    </div>
  );
}
