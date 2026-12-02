import { useCallback, useEffect, useState } from 'react';
import { generateBoard, MAX_LEVEL } from './game/boardGenerator.js';
import {
  getBoardForLevel,
  regenerateBoardForLevel,
  resetAllBoards,
  loadBoardCache,
  saveBoardCache,
} from './game/boardCache.js';
import { parseCommands, simulateRoute } from './game/rover.js';
import {
  claimCallsign,
  deleteAllProgress,
  deleteLevelProgress,
  fetchLeaderboard,
  fetchProgress,
  saveAttempt,
} from './api/client.js';
import RoverGrid from './components/RoverGrid.jsx';
import CommandPanel from './components/CommandPanel.jsx';
import ProgressPanel from './components/ProgressPanel.jsx';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import BriefingDialog from './components/BriefingDialog.jsx';
import ScanReport from './components/ScanReport.jsx';
import CallsignDialog from './components/CallsignDialog.jsx';
import styles from './App.module.scss';

const PLAYER_STORAGE_KEY = 'mars_rover_player';
const TOKEN_STORAGE_KEY = 'mars_rover_token';
const BRIEFINGS_STORAGE_KEY = 'mars_rover_briefings';

const LEVEL_BRIEFINGS = {
  level1: {
    badge: 'Level 1 Briefing',
    title: 'Welcome to Mars Mission Control',
    message:
      'Use F, B, L, and R to guide your rover from Pad A to Beacon B. Avoid rocks and sector edges, and try to find the quickest route to the beacon.',
    buttonLabel: 'Start Mission',
  },
  level3: {
    badge: 'Level 3 Briefing',
    title: 'New Hazard: Curious Martians',
    message:
      'Some rocks now have an alien peeking out from behind them. Keep the rover at least two squares away from alien rocks in every direction, including diagonals. Normal rocks are still safe to pass right next to.',
    buttonLabel: 'Got it',
  },
  level5: {
    badge: 'Level 5 Briefing',
    title: 'New Terrain: Loose Stones',
    message:
      'Patches of small loose stones now appear on the grid. You can drive over them without crashing, but the rough surface slows the rover down so entering a stone square counts as 3 moves instead of 1. Decide whether it is quicker to power through or detour around.',
    buttonLabel: 'Got it',
  },
  level7: {
    badge: 'Level 7 Briefing',
    title: 'New Feature: Wormhole Pair',
    message:
      'A linked pair of glowing purple wormholes now appears on the grid. Driving onto either swirl teleports the rover straight to the other one in a single move, keeping the same facing direction. Check the exit before jumping in, as a wormhole can occasionally drop you next to an alien.',
    buttonLabel: 'Got it',
  },
};

function readSeenBriefings() {
  try {
    if (typeof window.localStorage?.getItem !== 'function') {
      return new Set(['level1', 'level3', 'level5', 'level7']);
    }
    const raw = window.localStorage.getItem(BRIEFINGS_STORAGE_KEY);
    if (!raw) {
      return new Set();
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

function writeSeenBriefings(seenSet) {
  try {
    window.localStorage?.setItem?.(BRIEFINGS_STORAGE_KEY, JSON.stringify([...seenSet]));
  } catch {
    // Ignore storage errors in restricted/private browser contexts
  }
}

function readInitialPlayerState() {
  try {
    if (typeof window.localStorage?.getItem !== 'function') {
      return { name: 'Explorer', token: null, isFirstVisit: false };
    }
    const saved = window.localStorage.getItem(PLAYER_STORAGE_KEY);
    const token = window.localStorage.getItem(TOKEN_STORAGE_KEY) || null;
    if (saved && saved.trim()) {
      return { name: saved.trim(), token, isFirstVisit: false };
    }
    return { name: 'Explorer', token: null, isFirstVisit: true };
  } catch {
    return { name: 'Explorer', token: null, isFirstVisit: true };
  }
}

function writeStoredSession(name, token) {
  try {
    window.localStorage?.setItem?.(PLAYER_STORAGE_KEY, name);
    if (token) {
      window.localStorage?.setItem?.(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage?.removeItem?.(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted/private browser contexts
  }
}

export default function App() {
  const [initialPlayer] = useState(readInitialPlayerState);
  const [playerName, setPlayerName] = useState(initialPlayer.name);
  const [authToken, setAuthToken] = useState(initialPlayer.token);
  const [showCallsignPrompt, setShowCallsignPrompt] = useState(initialPlayer.isFirstVisit);
  const [canCancelPrompt, setCanCancelPrompt] = useState(false);
  const [level, setLevel] = useState(1);
  const [boardsByLevel, setBoardsByLevel] = useState(() => {
    const stored = loadBoardCache(window.localStorage);
    const { cache } = getBoardForLevel(stored, 1, generateBoard);
    saveBoardCache(window.localStorage, cache);
    return cache;
  });
  const board = boardsByLevel[level];
  const [commandInput, setCommandInput] = useState('');
  const [simulation, setSimulation] = useState(null);
  const [runId, setRunId] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const [roverPos, setRoverPos] = useState(() => board.start);
  const [status, setStatus] = useState({
    type: 'info',
    text: 'Plot a route from Pad A to Beacon B using F, B, L, and R.',
  });

  const [progress, setProgress] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [apiOffline, setApiOffline] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [lastReport, setLastReport] = useState(null);
  const [seenBriefings, setSeenBriefings] = useState(readSeenBriefings);

  const activeBriefingKey =
    showCallsignPrompt || pendingAction
      ? null
      : level === 1 && !seenBriefings.has('level1')
        ? 'level1'
        : level >= 3 && !seenBriefings.has('level3')
          ? 'level3'
          : level >= 5 && !seenBriefings.has('level5')
            ? 'level5'
            : level >= 7 && !seenBriefings.has('level7')
              ? 'level7'
              : null;

  function handleDismissBriefing(key) {
    setSeenBriefings((prev) => {
      const next = new Set(prev);
      next.add(key);
      writeSeenBriefings(next);
      return next;
    });
  }

  const loadBackendData = useCallback(async (activePlayer) => {
    try {
      const [prog, boardData] = await Promise.all([
        fetchProgress(activePlayer),
        fetchLeaderboard(),
      ]);
      setProgress(prog);
      setLeaderboard(boardData.leaderboard || []);
      setApiOffline(false);
    } catch {
      setApiOffline(true);
    }
  }, []);

  useEffect(() => {
    if (showCallsignPrompt) {
      return undefined;
    }
    const trimmed = playerName.trim() || 'Explorer';
    const timer = setTimeout(() => {
      loadBackendData(trimmed);
    }, 150);
    return () => clearTimeout(timer);
  }, [playerName, showCallsignPrompt, loadBackendData]);

  async function handleClaimCallsign({ playerName: desiredName, pin }) {
    try {
      const result = await claimCallsign({ playerName: desiredName, pin });
      setPlayerName(result.playerName);
      setAuthToken(result.token);
      writeStoredSession(result.playerName, result.token);
      setShowCallsignPrompt(false);
      setCanCancelPrompt(false);
      setApiOffline(false);
    } catch (err) {
      // Surface validation/PIN errors (400/401) in the modal; fall back gracefully only if API is unreachable
      if (err.status === 400 || err.status === 401) {
        throw err;
      }
      setPlayerName(desiredName);
      setAuthToken(null);
      writeStoredSession(desiredName, null);
      setShowCallsignPrompt(false);
      setCanCancelPrompt(false);
      setApiOffline(true);
    }
  }

  function handleContinueAsGuest() {
    setPlayerName('Explorer');
    setAuthToken(null);
    writeStoredSession('Explorer', null);
    setShowCallsignPrompt(false);
    setCanCancelPrompt(false);
  }

  function openSwitchPilot() {
    setCanCancelPrompt(true);
    setShowCallsignPrompt(true);
  }

  function applyBoard(targetLevel, nextBoard, nextCache, statusText) {
    setLevel(targetLevel);
    if (nextCache !== boardsByLevel) {
      setBoardsByLevel(nextCache);
      saveBoardCache(window.localStorage, nextCache);
    }
    setRoverPos(nextBoard.start);
    setSimulation(null);
    setLastReport(null);
    setCommandInput('');
    setIsAnimating(false);
    setStatus({ type: 'info', text: statusText });
  }

  function startLevel(nextLevel) {
    const { board: nextBoard, cache: nextCache } = getBoardForLevel(
      boardsByLevel,
      nextLevel,
      generateBoard
    );
    applyBoard(
      nextLevel,
      nextBoard,
      nextCache,
      `Level ${nextLevel} (${nextBoard.gridSize}×${nextBoard.gridSize}) - navigate from A to B.`
    );
  }

  async function confirmNewBoard() {
    setPendingAction(null);
    const activePlayer = playerName.trim() || 'Explorer';

    try {
      await deleteLevelProgress(activePlayer, level, authToken);
      await loadBackendData(activePlayer);
    } catch (err) {
      if (err.status === 401) {
        setStatus({
          type: 'error',
          text: 'Your callsign session expired or needs your PIN. Click Switch Pilot to unlock it.',
        });
        return;
      }
      setApiOffline(true);
    }

    const { board: freshBoard, cache: nextCache } = regenerateBoardForLevel(
      boardsByLevel,
      level,
      generateBoard
    );
    applyBoard(
      level,
      freshBoard,
      nextCache,
      `Generated a new Level ${level} (${freshBoard.gridSize}×${freshBoard.gridSize}) board and reset its score.`
    );
  }

  async function confirmResetAll() {
    setPendingAction(null);
    const activePlayer = playerName.trim() || 'Explorer';

    try {
      await deleteAllProgress(activePlayer, authToken);
      await loadBackendData(activePlayer);
    } catch (err) {
      if (err.status === 401) {
        setStatus({
          type: 'error',
          text: 'Your callsign session expired or needs your PIN. Click Switch Pilot to unlock it.',
        });
        return;
      }
      setApiOffline(true);
    }

    const { board: freshLevel1, cache: nextCache } = resetAllBoards(generateBoard);
    applyBoard(
      1,
      freshLevel1,
      nextCache,
      'Reset all levels and generated fresh boards starting at Level 1.'
    );
  }

  function handleResetRover() {
    setSimulation(null);
    setLastReport(null);
    setRoverPos(board.start);
    setIsAnimating(false);
    setStatus({
      type: 'info',
      text: 'Rover reset to Pad A. Adjust your route and relaunch.',
    });
  }

  function handleRunRoute() {
    const parsed = parseCommands(commandInput);
    if (!parsed.valid || parsed.commands.length === 0) return;

    const result = simulateRoute({
      gridSize: board.gridSize,
      start: board.start,
      goal: board.goal,
      obstacles: board.obstacles,
      hazards: board.hazards || [],
      wormholes: board.wormholes || [],
      commands: parsed.commands,
    });

    setRoverPos(board.start);
    setSimulation(result);
    setLastReport(null);
    setRunId((n) => n + 1);
    setIsAnimating(true);
    setStatus({ type: 'info', text: 'Transmitting route commands to rover…' });
  }

  async function handleAnimationEnd(result) {
    setIsAnimating(false);
    setLastReport(result.scanReport ?? null);

    if (result.outcome === 'reached_goal') {
      const cleanedCommands = parseCommands(commandInput).commands.join('');
      let recordNote = '';

      try {
        const activePlayer = playerName.trim() || 'Explorer';
        const saved = await saveAttempt({
          playerName: activePlayer,
          level: board.level,
          moveCount: result.moveCount,
          parMoves: board.parMoves,
          commands: cleanedCommands,
          token: authToken,
        });
        recordNote = saved.record?.isNewBest ? ' New personal best saved!' : ' Record logged.';
        await loadBackendData(activePlayer);
      } catch (err) {
        if (err.status === 401) {
          recordNote = ' (Unlock this callsign with your PIN via Switch Pilot to save scores.)';
        } else {
          setApiOffline(true);
        }
      }

      const hazardNote =
        result.hazardPenalty > 0 ? `, includes +${result.hazardPenalty} from loose stones` : '';
      setStatus({
        type: 'success',
        text: `Beacon reached in ${result.moveCount} moves (Optimal: ${board.parMoves}${hazardNote}).${recordNote}`,
      });
      return;
    }

    if (result.outcome === 'hit_obstacle') {
      setStatus({
        type: 'error',
        text: `Obstacle collision near (${result.blockedAt.x}, ${result.blockedAt.y})! Tweak your route and try again.`,
      });
      return;
    }

    if (result.outcome === 'out_of_bounds') {
      setStatus({
        type: 'error',
        text: 'Rover hit the sector boundary! Adjust your commands to stay on the grid.',
      });
      return;
    }

    if (result.outcome === 'alien_encounter') {
      setStatus({
        type: 'error',
        text: `Curious alien spotted near (${result.blockedAt.x}, ${result.blockedAt.y})! Stay at least two squares away from alien rocks.`,
      });
      return;
    }

    if (result.scanReport?.overshotTarget) {
      setStatus({
        type: 'error',
        text: `Overshot Beacon B and stopped at (${result.finalPosition.x}, ${result.finalPosition.y}). Scan report failed target check.`,
      });
      return;
    }

    setStatus({
      type: 'error',
      text: `Stopped at (${result.finalPosition.x}, ${result.finalPosition.y}): scan report did not detect Beacon B.`,
    });
  }

  const bannerClasses = [
    styles.statusBanner,
    status.type === 'success' ? styles.statusSuccess : '',
    status.type === 'error' ? styles.statusError : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Mars Rover Mission Control</h1>
          <p className={styles.subtitle}>
            Guide the rover from Pad A to Beacon B around Martian obstacles.
          </p>
        </div>
        <span className={styles.badge}>
          Level {level} / {MAX_LEVEL} · {board.gridSize}×{board.gridSize}
        </span>
      </header>

      <main className={styles.layout}>
        <section className={styles.leftColumn}>
          <RoverGrid
            board={board}
            simulation={simulation}
            runId={runId}
            roverPos={roverPos}
            onStep={(step) => setRoverPos({ x: step.x, y: step.y, dir: step.dir })}
            onAnimationEnd={handleAnimationEnd}
          />

          <div className={bannerClasses} role="status">
            <span>{status.text}</span>
            {status.type === 'success' && level < MAX_LEVEL && (
              <button
                type="button"
                className={styles.nextButton}
                onClick={() => startLevel(level + 1)}
              >
                Next Level →
              </button>
            )}
          </div>

          <ScanReport report={lastReport} />
        </section>

        <section className={styles.rightColumn}>
          <CommandPanel
            value={commandInput}
            onChange={setCommandInput}
            onRun={handleRunRoute}
            onReset={handleResetRover}
            onNewBoard={() => setPendingAction('new_board')}
            onResetAll={() => setPendingAction('reset_all')}
            isAnimating={isAnimating}
          />

          <ProgressPanel
            playerName={playerName}
            isPinLocked={Boolean(authToken)}
            onSwitchPilot={openSwitchPilot}
            currentLevel={level}
            onSelectLevel={startLevel}
            progress={progress}
            leaderboard={leaderboard}
            apiOffline={apiOffline}
          />
        </section>
      </main>

      {showCallsignPrompt && (
        <CallsignDialog
          onClaim={handleClaimCallsign}
          onGuest={handleContinueAsGuest}
          onCancel={() => setShowCallsignPrompt(false)}
          canCancel={canCancelPrompt}
        />
      )}

      {pendingAction === 'new_board' && (
        <ConfirmDialog
          title={`Generate a new Level ${level} board?`}
          message={`This will replace the current Level ${level} layout and reset your saved best score for this level.`}
          confirmLabel="New Board"
          onConfirm={confirmNewBoard}
          onCancel={() => setPendingAction(null)}
        />
      )}

      {pendingAction === 'reset_all' && (
        <ConfirmDialog
          title="Reset all levels?"
          message={`This will clear all saved scores for ${playerName.trim() || 'Explorer'} and generate fresh boards for every level.`}
          confirmLabel="Reset All"
          onConfirm={confirmResetAll}
          onCancel={() => setPendingAction(null)}
        />
      )}

      {activeBriefingKey && (
        <BriefingDialog
          badge={LEVEL_BRIEFINGS[activeBriefingKey].badge}
          title={LEVEL_BRIEFINGS[activeBriefingKey].title}
          message={LEVEL_BRIEFINGS[activeBriefingKey].message}
          buttonLabel={LEVEL_BRIEFINGS[activeBriefingKey].buttonLabel}
          onClose={() => handleDismissBriefing(activeBriefingKey)}
        />
      )}
    </div>
  );
}
