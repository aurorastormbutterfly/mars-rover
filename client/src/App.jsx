import { useCallback, useEffect, useState } from 'react';
import { generateBoard, MAX_LEVEL } from './game/boardGenerator.js';
import {
  getBoardForLevel,
  regenerateBoardForLevel,
  loadBoardCache,
  saveBoardCache,
} from './game/boardCache.js';
import { parseCommands, simulateRoute } from './game/rover.js';
import { fetchLeaderboard, fetchProgress, saveAttempt } from './api/client.js';
import RoverGrid from './components/RoverGrid.jsx';
import CommandPanel from './components/CommandPanel.jsx';
import ProgressPanel from './components/ProgressPanel.jsx';
import styles from './App.module.scss';

const PLAYER_STORAGE_KEY = 'mars_rover_player';

function readStoredPlayer() {
  try {
    return window.localStorage?.getItem?.(PLAYER_STORAGE_KEY) || 'Explorer';
  } catch {
    return 'Explorer';
  }
}

function writeStoredPlayer(name) {
  try {
    window.localStorage?.setItem?.(PLAYER_STORAGE_KEY, name);
  } catch {
    // Ignore storage errors in restricted/private browser contexts
  }
}

export default function App() {
  const [playerName, setPlayerName] = useState(readStoredPlayer);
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
    writeStoredPlayer(playerName);
    const trimmed = playerName.trim() || 'Explorer';
    const timer = setTimeout(() => {
      loadBackendData(trimmed);
    }, 250);
    return () => clearTimeout(timer);
  }, [playerName, loadBackendData]);

  function applyBoard(targetLevel, nextBoard, nextCache, statusText) {
    setLevel(targetLevel);
    if (nextCache !== boardsByLevel) {
      setBoardsByLevel(nextCache);
      saveBoardCache(window.localStorage, nextCache);
    }
    setRoverPos(nextBoard.start);
    setSimulation(null);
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

  function handleNewBoard() {
    const { board: freshBoard, cache: nextCache } = regenerateBoardForLevel(
      boardsByLevel,
      level,
      generateBoard
    );
    applyBoard(
      level,
      freshBoard,
      nextCache,
      `Generated a new Level ${level} (${freshBoard.gridSize}×${freshBoard.gridSize}) board.`
    );
  }

  function handleResetRover() {
    setSimulation(null);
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
      commands: parsed.commands,
    });

    setRoverPos(board.start);
    setSimulation(result);
    setRunId((n) => n + 1);
    setIsAnimating(true);
    setStatus({ type: 'info', text: 'Transmitting route commands to rover…' });
  }

  async function handleAnimationEnd(result) {
    setIsAnimating(false);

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
        });
        recordNote = saved.record?.isNewBest ? ' New personal best saved!' : ' Record logged.';
        await loadBackendData(activePlayer);
      } catch {
        setApiOffline(true);
      }

      setStatus({
        type: 'success',
        text: `Beacon reached in ${result.moveCount} commands (Par ${board.parMoves}).${recordNote}`,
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

    setStatus({
      type: 'error',
      text: `Stopped at (${result.finalPosition.x}, ${result.finalPosition.y}) — short of Beacon B.`,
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
        </section>

        <section className={styles.rightColumn}>
          <CommandPanel
            value={commandInput}
            onChange={setCommandInput}
            onRun={handleRunRoute}
            onReset={handleResetRover}
            onNewBoard={handleNewBoard}
            isAnimating={isAnimating}
          />

          <ProgressPanel
            playerName={playerName}
            onPlayerNameChange={setPlayerName}
            currentLevel={level}
            onSelectLevel={startLevel}
            progress={progress}
            leaderboard={leaderboard}
            apiOffline={apiOffline}
          />
        </section>
      </main>
    </div>
  );
}
