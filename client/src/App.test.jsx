import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as boardGenerator from './game/boardGenerator.js';
import App from './App.jsx';

describe('App', () => {
  let fetchMock;
  let storageMap;

  function setupWithFakeTimers() {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    return userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
  }

  async function finishRoverAnimation() {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  beforeEach(() => {
    vi.restoreAllMocks();
    storageMap = new Map([
      ['mars_rover_player', 'Explorer'],
      ['mars_rover_briefings', JSON.stringify(['level1', 'level3', 'level5', 'level7'])],
    ]);
    vi.stubGlobal('localStorage', {
      getItem: (key) => (storageMap.has(key) ? storageMap.get(key) : null),
      setItem: (key, val) => storageMap.set(key, String(val)),
      removeItem: (key) => storageMap.delete(key),
      clear: () => storageMap.clear(),
    });
    fetchMock = vi.fn(() =>
      Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve({
            playerName: 'Explorer',
            highestLevel: 0,
            completedCount: 0,
            maxLevel: 10,
            levels: [],
            leaderboard: [],
          }),
      })
    );
    vi.stubGlobal('fetch', fetchMock);
  });

  it('renders Mars Rover Mission Control header, grid, controls, and Optimal label', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /mars rover mission control/i })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /mars rover level 1 grid/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/route commands/i)).toBeInTheDocument();
    expect(screen.getByText(/optimal:/i)).toBeInTheDocument();
    expect(screen.queryByText(/par/i)).not.toBeInTheDocument();
  });

  it('remembers generated boards when switching away from a level and returning to it', async () => {
    const user = userEvent.setup();
    const spy = vi.spyOn(boardGenerator, 'generateBoard');

    render(<App />);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenLastCalledWith(1);

    await user.click(screen.getByRole('button', { name: /^L2\b/i }));
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenLastCalledWith(2);

    await user.click(screen.getByRole('button', { name: /^L1\b/i }));
    expect(spy).toHaveBeenCalledTimes(2);

    await user.click(screen.getByRole('button', { name: /^L2\b/i }));
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('asks for confirmation on New Board, does nothing on cancel, and resets level score on confirm', async () => {
    const user = userEvent.setup();
    const spy = vi.spyOn(boardGenerator, 'generateBoard');

    render(<App />);
    expect(spy).toHaveBeenCalledTimes(1);

    // Click New Board -> opens confirmation modal
    await user.click(screen.getByRole('button', { name: /new board/i }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(/reset.*score/i);

    // Cancel -> board is NOT regenerated and DELETE is NOT called
    await user.click(within(dialog).getByRole('button', { name: /cancel/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(spy).toHaveBeenCalledTimes(1);

    // Open again and Confirm -> calls DELETE /api/progress/1 and regenerates board
    await user.click(screen.getByRole('button', { name: /new board/i }));
    const dialog2 = screen.getByRole('dialog');
    await user.click(within(dialog2).getByRole('button', { name: /confirm|new board/i }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenLastCalledWith(1);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/progress/1?player=Explorer',
      expect.objectContaining({ method: 'DELETE' })
    );

    // Switching away and back should remember the newly generated Level 1 board
    await user.click(screen.getByRole('button', { name: /^L2\b/i }));
    await user.click(screen.getByRole('button', { name: /^L1\b/i }));
    expect(spy).toHaveBeenCalledTimes(3);
  });

  it('asks for confirmation on Reset All Levels, clears all scores and boards, and returns to Level 1', async () => {
    const user = userEvent.setup();
    const spy = vi.spyOn(boardGenerator, 'generateBoard');

    render(<App />);
    // Visit Level 2 first so both L1 and L2 are cached
    await user.click(screen.getByRole('button', { name: /^L2\b/i }));
    expect(spy).toHaveBeenCalledTimes(2);

    // Click Reset All Levels and confirm
    await user.click(screen.getByRole('button', { name: /reset all levels/i }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent(/all levels/i);
    await user.click(within(dialog).getByRole('button', { name: /confirm|reset all/i }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/progress?player=Explorer',
      expect.objectContaining({ method: 'DELETE' })
    );
    // Should now be back on Level 1 with a freshly generated board
    expect(screen.getByRole('img', { name: /mars rover level 1 grid/i })).toBeInTheDocument();
    expect(spy).toHaveBeenCalledTimes(3);
    expect(spy).toHaveBeenLastCalledWith(1);

    // Clicking L2 again must generate a fresh Level 2 board since cache was cleared
    await user.click(screen.getByRole('button', { name: /^L2\b/i }));
    expect(spy).toHaveBeenCalledTimes(4);
    expect(spy).toHaveBeenLastCalledWith(2);
  });

  it('prompts first-time visitors to claim a callsign with a PIN and remembers it on return visits', async () => {
    const user = userEvent.setup();
    storageMap.clear();
    storageMap.set('mars_rover_briefings', JSON.stringify(['level1', 'level3', 'level5', 'level7']));

    fetchMock.mockImplementation((url) => {
      if (url === '/api/auth/claim') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ playerName: 'Fern', token: 'tok-fern', created: true }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve({
            playerName: 'Fern',
            highestLevel: 0,
            completedCount: 0,
            maxLevel: 10,
            levels: [],
            leaderboard: [],
          }),
      });
    });

    const { unmount } = render(<App />);

    // First visit: welcome callsign dialog appears
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText(/pilot callsign/i), 'Fern');
    await user.click(within(dialog).getByLabelText(/pin digit 1/i));
    await user.keyboard('4321');
    await user.click(within(dialog).getByRole('button', { name: /start mission/i }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(storageMap.get('mars_rover_player')).toBe('Fern');
    expect(storageMap.get('mars_rover_token')).toBe('tok-fern');
    expect(screen.getByText('Fern')).toBeInTheDocument();

    // Return visit: dialog does NOT appear again and Switch Pilot button is available
    unmount();
    render(<App />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Fern')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /switch pilot/i })).toBeInTheDocument();
  });

  it('executes a winning route entered via CommandPanel, displays confirmed scan report, saves attempt, and resets cleanly', async () => {
    const user = setupWithFakeTimers();
    vi.spyOn(boardGenerator, 'generateBoard').mockReturnValue({
      level: 1,
      gridSize: 6,
      start: { x: 2, y: 4, dir: 'N' },
      goal: { x: 4, y: 2 },
      obstacles: [{ x: 2, y: 1 }],
      minSteps: 4,
      parMoves: 5,
    });

    render(<App />);

    // Queue FFRFF using the actual CommandPanel buttons
    await user.click(screen.getByRole('button', { name: /move forward/i }));
    await user.click(screen.getByRole('button', { name: /move forward/i }));
    await user.click(screen.getByRole('button', { name: /turn right/i }));
    await user.click(screen.getByRole('button', { name: /move forward/i }));
    await user.click(screen.getByRole('button', { name: /move forward/i }));

    expect(screen.getByLabelText(/route commands/i)).toHaveValue('FFRFF');

    await user.click(screen.getByRole('button', { name: /launch route/i }));
    await finishRoverAnimation();

    expect(screen.getByText(/target confirmed/i)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/beacon reached in 5 moves \(optimal: 5\)/i);
    expect(screen.getByText(/beacon b signal locked/i)).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/attempts',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          playerName: 'Explorer',
          level: 1,
          moveCount: 5,
          parMoves: 5,
          commands: 'FFRFF',
        }),
      })
    );

    // Reset Rover clears scan report and returns rover to Pad A
    await user.click(screen.getByRole('button', { name: /reset rover/i }));
    expect(screen.queryByText(/target confirmed/i)).not.toBeInTheDocument();
    expect(screen.getByText('(2, 4) N')).toBeInTheDocument();
  });

  it('shows mismatch scan report and does not save an attempt when the rover overshoots Beacon B', async () => {
    const user = setupWithFakeTimers();
    vi.spyOn(boardGenerator, 'generateBoard').mockReturnValue({
      level: 1,
      gridSize: 6,
      start: { x: 2, y: 4, dir: 'N' },
      goal: { x: 4, y: 2 },
      obstacles: [{ x: 2, y: 1 }],
      minSteps: 4,
      parMoves: 5,
    });

    render(<App />);

    await user.type(screen.getByLabelText(/route commands/i), 'FFRFFF');
    await user.click(screen.getByRole('button', { name: /launch route/i }));
    await finishRoverAnimation();

    expect(screen.getByText(/target mismatch/i)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/overshot beacon b/i);
    expect(screen.getByText(/1 tile from beacon b/i)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalledWith('/api/attempts', expect.anything());
  });

  it('shows a one-time Level 1 briefing on first access and a one-time Level 3 alien briefing when first reaching Level 3', async () => {
    const user = userEvent.setup();
    storageMap.delete('mars_rover_briefings');

    const { unmount } = render(<App />);

    // Level 1 briefing pops up once
    const l1Dialog = screen.getByRole('dialog');
    expect(l1Dialog).toHaveTextContent(/avoid.*rocks/i);
    expect(l1Dialog).toHaveTextContent(/beacon b/i);
    await user.click(within(l1Dialog).getByRole('button', { name: /start mission|got it/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Navigating to Level 2 should NOT show a briefing
    await user.click(screen.getByRole('button', { name: /^L2\b/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Navigating to Level 3 for the first time shows the alien briefing
    await user.click(screen.getByRole('button', { name: /^L3\b/i }));
    const l3Dialog = screen.getByRole('dialog');
    expect(l3Dialog).toHaveTextContent(/alien/i);
    expect(l3Dialog).toHaveTextContent(/two squares/i);
    await user.click(within(l3Dialog).getByRole('button', { name: /got it/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Navigating to Level 5 for the first time shows the loose-stones briefing
    await user.click(screen.getByRole('button', { name: /^L5\b/i }));
    const l5Dialog = screen.getByRole('dialog');
    expect(l5Dialog).toHaveTextContent(/loose stones/i);
    expect(l5Dialog).toHaveTextContent(/3 moves/i);
    await user.click(within(l5Dialog).getByRole('button', { name: /got it/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Navigating to Level 7 for the first time shows the wormhole briefing
    await user.click(screen.getByRole('button', { name: /^L7\b/i }));
    const l7Dialog = screen.getByRole('dialog');
    expect(l7Dialog).toHaveTextContent(/wormhole/i);
    expect(l7Dialog).toHaveTextContent(/alien/i);
    await user.click(within(l7Dialog).getByRole('button', { name: /got it/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Revisiting Level 3, Level 5, Level 7, and remounting on Level 1 should not show briefings again
    await user.click(screen.getByRole('button', { name: /^L2\b/i }));
    await user.click(screen.getByRole('button', { name: /^L3\b/i }));
    await user.click(screen.getByRole('button', { name: /^L5\b/i }));
    await user.click(screen.getByRole('button', { name: /^L7\b/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    unmount();
    render(<App />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows alien interference report and does not save an attempt when the rover gets too close to an alien rock', async () => {
    const user = setupWithFakeTimers();
    vi.spyOn(boardGenerator, 'generateBoard').mockImplementation((lvl) => ({
      level: lvl,
      gridSize: 7,
      start: { x: 1, y: 5, dir: 'N' },
      goal: { x: 6, y: 0 },
      obstacles: [{ x: 3, y: 3, hasAlien: true }],
      minSteps: 10,
      parMoves: 11,
    }));

    render(<App />);

    // Move to (1,4), (1,3), turn East, move to (2,3) right next to alien rock at (3,3)
    await user.type(screen.getByLabelText(/route commands/i), 'FFRF');
    await user.click(screen.getByRole('button', { name: /launch route/i }));
    await finishRoverAnimation();

    expect(screen.getByText(/alien interference/i)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/alien/i);
    expect(fetchMock).not.toHaveBeenCalledWith('/api/attempts', expect.anything());
  });

  it('shows obstacle collision report and highlights the struck rock square when crashing into a rock', async () => {
    const user = setupWithFakeTimers();
    vi.spyOn(boardGenerator, 'generateBoard').mockReturnValue({
      level: 1,
      gridSize: 6,
      start: { x: 2, y: 4, dir: 'N' },
      goal: { x: 4, y: 2 },
      obstacles: [{ x: 2, y: 1 }],
      minSteps: 4,
      parMoves: 5,
    });

    const { container } = render(<App />);

    // F->(2,3), F->(2,2), F hits rock at (2,1)
    await user.type(screen.getByLabelText(/route commands/i), 'FFF');
    await user.click(screen.getByRole('button', { name: /launch route/i }));
    await finishRoverAnimation();

    const report = screen.getByLabelText(/rover telemetry scan report/i);
    expect(within(report).getByText(/obstacle collision/i)).toBeInTheDocument();
    expect(within(report).getByText(/rock at \(2, 1\)/i)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/obstacle collision near \(2, 1\)/i);
    expect(container.querySelector('rect.collision-highlight')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalledWith('/api/attempts', expect.anything());
  });

  it('counts loose stones as 3 moves when completing a route and reports terrain slowdown', async () => {
    const user = setupWithFakeTimers();
    vi.spyOn(boardGenerator, 'generateBoard').mockReturnValue({
      level: 5,
      gridSize: 8,
      start: { x: 0, y: 0, dir: 'E' },
      goal: { x: 2, y: 0 },
      obstacles: [],
      hazards: [{ x: 1, y: 0 }],
      minSteps: 2,
      parMoves: 4,
    });

    const { container } = render(<App />);
    expect(container.querySelectorAll('g.hazard-stones')).toHaveLength(1);

    await user.type(screen.getByLabelText(/route commands/i), 'FF');
    await user.click(screen.getByRole('button', { name: /launch route/i }));
    await finishRoverAnimation();

    const report = screen.getByLabelText(/rover telemetry scan report/i);
    expect(within(report).getByText(/target confirmed/i)).toBeInTheDocument();
    expect(within(report).getByText(/1 loose-stone patch/i)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/beacon reached in 4 moves/i);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/attempts',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          playerName: 'Explorer',
          level: 5,
          moveCount: 4,
          parMoves: 4,
          commands: 'FF',
        }),
      })
    );
  });

  it('teleports through a wormhole pair to reach Beacon B and logs the shortcut', async () => {
    const user = setupWithFakeTimers();
    vi.spyOn(boardGenerator, 'generateBoard').mockReturnValue({
      level: 7,
      gridSize: 9,
      start: { x: 0, y: 0, dir: 'E' },
      goal: { x: 5, y: 4 },
      obstacles: [],
      hazards: [],
      wormholes: [{ a: { x: 1, y: 0 }, b: { x: 4, y: 4 } }],
      minSteps: 9,
      parMoves: 2,
    });

    const { container } = render(<App />);
    expect(container.querySelectorAll('g.wormhole-portal')).toHaveLength(2);

    await user.type(screen.getByLabelText(/route commands/i), 'FF');
    await user.click(screen.getByRole('button', { name: /launch route/i }));
    await finishRoverAnimation();

    const report = screen.getByLabelText(/rover telemetry scan report/i);
    expect(within(report).getByText(/target confirmed/i)).toBeInTheDocument();
    expect(within(report).getByText(/wormhole/i)).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/beacon reached in 2 moves/i);
  });
});
