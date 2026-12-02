import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CallsignDialog from './CallsignDialog.jsx';

describe('CallsignDialog', () => {
  it('auto-advances across 4 separate numeric PIN boxes and submits when all 4 digits are entered', async () => {
    const user = userEvent.setup();
    const onClaim = vi.fn().mockResolvedValue(undefined);

    render(<CallsignDialog onClaim={onClaim} onGuest={() => {}} />);

    const nameInput = screen.getByLabelText(/pilot callsign/i);
    const digit1 = screen.getByLabelText(/pin digit 1/i);
    const digit2 = screen.getByLabelText(/pin digit 2/i);
    const digit3 = screen.getByLabelText(/pin digit 3/i);
    const digit4 = screen.getByLabelText(/pin digit 4/i);
    const submitBtn = screen.getByRole('button', { name: /start mission/i });

    expect(submitBtn).toBeDisabled();

    await user.type(nameInput, '  CommanderFern  ');
    await user.click(digit1);
    await user.keyboard('12a3');
    expect(submitBtn).toBeDisabled();
    expect(digit1).toHaveValue('1');
    expect(digit2).toHaveValue('2');
    expect(digit3).toHaveValue('3');
    expect(digit4).toHaveValue('');

    await user.keyboard('4');
    expect(digit4).toHaveValue('4');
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
    await user.click(screen.getByLabelText(/pin digit 1/i));
    await user.keyboard('9999');
    await user.click(screen.getByRole('button', { name: /start mission/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/already taken/i);
  });
});
