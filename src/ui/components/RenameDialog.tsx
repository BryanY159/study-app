import { useEffect, useRef, useState } from 'react';

export const MAX_PACK_NAME = 80;

/** A device-only name for a pack. `onSave(null)` goes back to the pack's own title. */
export function RenameDialog({ name, renamed, onSave, onClose }: { name: string; renamed: boolean; onSave: (name: string | null) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(name);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Selected from the end backwards, so a long name shows its start.
    input.current?.setSelectionRange(0, input.current.value.length, 'backward');
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="dialog-backdrop sheet-like" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rename-title"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(draft);
        }}
      >
        <h2 id="rename-title">Rename pack</h2>
        <input ref={input} className="text-input" value={draft} maxLength={MAX_PACK_NAME} aria-label="Pack name" autoFocus onChange={(e) => setDraft(e.target.value)} />
        <button type="button" className="link-action" disabled={!renamed} onClick={() => onSave(null)}>
          Reset to original name
        </button>
        <div className="row">
          <button type="submit" className="btn primary" disabled={!draft.trim()}>
            Save
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
