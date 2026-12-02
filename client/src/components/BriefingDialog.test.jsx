import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BriefingDialog from './BriefingDialog.jsx';

describe('BriefingDialog', () => {
  it('renders title, message, and calls onClose when the action button is clicked', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <BriefingDialog
        badge="Level 3"
        title="New Hazard: Curious Martians"
        message="Keep at least two squares away from alien rocks in every direction."
        buttonLabel="Got it"
        onClose={onClose}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Level 3')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /curious martians/i })).toBeInTheDocument();
    expect(screen.getByText(/two squares away/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /got it/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when Escape is pressed', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();

    render(
      <BriefingDialog
        title="Mission Briefing"
        message="Avoid rocks and reach Beacon B."
        onClose={onClose}
      />
    );

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
