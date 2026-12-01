import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as boardGenerator from './game/boardGenerator.js';
import App from './App.jsx';

describe('App', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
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
      )
    );
  });

  it('renders Mars Rover Mission Control header, grid, and controls without crashing', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /mars rover mission control/i })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /mars rover level 1 grid/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/route commands/i)).toBeInTheDocument();
  });

  it('remembers generated boards when switching away from a level and returning to it', async () => {
    const user = userEvent.setup();
    const spy = vi.spyOn(boardGenerator, 'generateBoard');

    render(<App />);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenLastCalledWith(1);

    // Go to Level 2 -> generates Level 2 once
    await user.click(screen.getByRole('button', { name: /^L2\b/i }));
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenLastCalledWith(2);

    // Return to Level 1 -> must reuse remembered Level 1 board, NOT regenerate
    await user.click(screen.getByRole('button', { name: /^L1\b/i }));
    expect(spy).toHaveBeenCalledTimes(2);

    // Return to Level 2 -> must reuse remembered Level 2 board too
    await user.click(screen.getByRole('button', { name: /^L2\b/i }));
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('generates and remembers a fresh board only when New Board is clicked', async () => {
    const user = userEvent.setup();
    const spy = vi.spyOn(boardGenerator, 'generateBoard');

    render(<App />);
    expect(spy).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /new board/i }));
    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy).toHaveBeenLastCalledWith(1);

    // Switching away and back should now remember the newly generated Level 1 board
    await user.click(screen.getByRole('button', { name: /^L2\b/i }));
    await user.click(screen.getByRole('button', { name: /^L1\b/i }));
    expect(spy).toHaveBeenCalledTimes(3); // 1 (initial L1) + 1 (New Board L1) + 1 (initial L2)
  });
});
