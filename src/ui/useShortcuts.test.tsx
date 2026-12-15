import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useShortcuts } from './useShortcuts';

afterEach(cleanup);

function Host({ onKey, dialog }: { onKey: (e: KeyboardEvent) => void; dialog?: boolean }) {
  useShortcuts(onKey);
  return (
    <div>
      <input aria-label="name" />
      <textarea aria-label="note" />
      <select aria-label="reason" />
      <div contentEditable suppressContentEditableWarning data-testid="rich">
        <span>x</span>
      </div>
      <button type="button">go</button>
      {dialog && <div role="dialog" />}
    </div>
  );
}

describe('useShortcuts', () => {
  it('fires from the page and from buttons', () => {
    const onKey = vi.fn();
    const r = render(<Host onKey={onKey} />);
    fireEvent.keyDown(window, { key: 'a' });
    fireEvent.keyDown(r.getByRole('button'), { key: 'a' });
    expect(onKey).toHaveBeenCalledTimes(2);
  });

  it('never fires from a text field, with a modifier, or behind a dialog', () => {
    const onKey = vi.fn();
    const r = render(<Host onKey={onKey} />);
    for (const el of [r.getByLabelText('name'), r.getByLabelText('note'), r.getByLabelText('reason'), r.getByTestId('rich').firstElementChild!]) {
      fireEvent.keyDown(el, { key: 'a' });
    }
    fireEvent.keyDown(window, { key: 'a', ctrlKey: true });
    r.rerender(<Host onKey={onKey} dialog />);
    fireEvent.keyDown(window, { key: 'a' });
    expect(onKey).not.toHaveBeenCalled();
  });
});
