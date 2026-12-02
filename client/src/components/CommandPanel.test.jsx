import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CommandPanel from './CommandPanel.jsx';

describe('CommandPanel', () => {
  it('appends commands via quick buttons and submits route', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onRun = vi.fn();
    const onReset = vi.fn();
    const onNewBoard = vi.fn();

    render(
      <CommandPanel
        value="FF"
        onChange={onChange}
        onRun={onRun}
        onReset={onReset}
        onNewBoard={onNewBoard}
        isAnimating={false}
      />
    );

    await user.click(screen.getByRole('button', { name: /turn right/i }));
    expect(onChange).toHaveBeenCalledWith('FFR');

    await user.click(screen.getByRole('button', { name: /launch route/i }));
    expect(onRun).toHaveBeenCalledTimes(1);
  });

  it('shows a validation warning and disables launch on invalid characters', () => {
    render(
      <CommandPanel
        value="FFXZ"
        onChange={() => {}}
        onRun={() => {}}
        onReset={() => {}}
        onNewBoard={() => {}}
        onResetAll={() => {}}
        isAnimating={false}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/invalid/i);
    expect(screen.getByRole('button', { name: /launch route/i })).toBeDisabled();
  });

  it('triggers onResetAll when Reset All Levels is clicked', async () => {
    const user = userEvent.setup();
    const onResetAll = vi.fn();

    render(
      <CommandPanel
        value=""
        onChange={() => {}}
        onRun={() => {}}
        onReset={() => {}}
        onNewBoard={() => {}}
        onResetAll={onResetAll}
        isAnimating={false}
      />
    );

    await user.click(screen.getByRole('button', { name: /reset all levels/i }));
    expect(onResetAll).toHaveBeenCalledTimes(1);
  });

  it('provides helpful hover tooltips for movement and action buttons', () => {
    render(
      <CommandPanel
        value="F"
        onChange={() => {}}
        onRun={() => {}}
        onReset={() => {}}
        onNewBoard={() => {}}
        onResetAll={() => {}}
        isAnimating={false}
      />
    );

    expect(screen.getByRole('button', { name: /turn left/i })).toHaveAccessibleDescription(
      /90° anti-clockwise/i
    );
    expect(screen.getByRole('button', { name: /move forward/i })).toHaveAccessibleDescription(
      /orange nose arrow/i
    );
    expect(screen.getByRole('button', { name: /turn right/i })).toHaveAccessibleDescription(
      /90° clockwise/i
    );
    expect(screen.getByRole('button', { name: /move backward/i })).toHaveAccessibleDescription(
      /reverse one tile/i
    );
    expect(screen.getByRole('button', { name: /new board/i })).toHaveAccessibleDescription(
      /score.*wiped/i
    );
    expect(screen.getByRole('button', { name: /reset all levels/i })).toHaveAccessibleDescription(
      /wipe all saved scores/i
    );

    // Quick-control tooltips open below the buttons so they never obscure the route input
    const moveTooltips = [
      screen.getByText(/90° anti-clockwise/i),
      screen.getByText(/move forward one tile/i),
      screen.getByText(/90° clockwise/i),
      screen.getByText(/reverse one tile/i),
    ];
    for (const tip of moveTooltips) {
      expect(tip).toHaveAttribute('data-position', 'bottom');
    }
  });
});
