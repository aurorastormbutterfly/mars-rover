import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CallsignDialog from './CallsignDialog.jsx';

describe('CallsignDialog', () => {
  it('requires both a callsign and at least a 4-character PIN before submitting', async () => {
    const user = userEvent.setup();
    const onClaim = vi.fn().mockResolvedValue(undefined);

    render(<CallsignDialog onClaim={onClaim} onGuest={() => {}} />);

    const nameInput = screen.getByLabelText(/pilot callsign/i);
    const pinInput = screen.getByLabelText(/pin/i);
    const submitBtn = screen.getByRole('button', { name: /start mission/i });

    expect(submitBtn).toBeDisabled();

    await user.type(nameInput, '  CommanderFern  ');
    await user.type(pinInput, '12');
    expect(submitBtn).toBeDisabled();

    await user.type(pinInput, '34');
    expect(submitBtn).toBeEnabled();

    await user.click(submitBtn);
    expect(onClaim).toHaveBeenCalledWith({ playerName: 'CommanderFern', pin: '1234' });
  });

  it('displays a warning tooltip on Continue as Explorer and calls onGuest', async () => {
    const user = userEvent.setup();
    const onGuest = vi.fn();

    render(<CallsignDialog onClaim={vi.fn()} onGuest={onGuest} />);

    const guestBtn = screen.getByRole('button', { name: /continue as explorer/i });
    expect(guestBtn).toHaveAccessibleDescription(/shared guest account.*overwritten/i);

    await user.click(guestBtn);
    expect(onGuest).toHaveBeenCalledTimes(1);
  });

  it('shows an error alert when claiming fails (e.g. wrong PIN for taken callsign)', async () => {
    const user = userEvent.setup();
    const onClaim = vi.fn().mockRejectedValue(
      new Error('That callsign is already taken. Enter the matching PIN or choose a different callsign.')
    );

    render(<CallsignDialog onClaim={onClaim} onGuest={() => {}} />);

    await user.type(screen.getByLabelText(/pilot callsign/i), 'Fern');
    await user.type(screen.getByLabelText(/pin/i), '9999');
    await user.click(screen.getByRole('button', { name: /start mission/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/already taken/i);
  });
});
