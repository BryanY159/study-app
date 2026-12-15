import { useEffect, useRef } from 'react';

/** True when a key belongs to something else: a text field, an open dialog, or a browser shortcut. */
export function ignoresShortcut(e: KeyboardEvent): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey) return true;
  const t = e.target instanceof HTMLElement ? e.target : null;
  if (t && (t.matches('input, textarea, select') || t.closest('[contenteditable]:not([contenteditable="false"])'))) return true;
  return document.querySelector('[role="dialog"]') !== null;
}

/** Window-level keyboard shortcuts for the full-screen study flows. */
export function useShortcuts(onKey: (e: KeyboardEvent) => void) {
  // A ref, so the listener is added once and still sees the latest state.
  const latest = useRef(onKey);
  useEffect(() => {
    latest.current = onKey;
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => {
      if (!ignoresShortcut(e)) latest.current(e);
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);
}
