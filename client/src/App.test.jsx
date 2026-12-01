import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import App from './App.jsx';

describe('App', () => {
  beforeEach(() => {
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
});
