import { useEffect, useRef } from 'react';
import type { TreeNode } from '../topicTree';
import { useExpanded } from '../useExpanded';
import { TopicTree } from './TopicTree';

const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), a[href]';

interface Props {
  packId: string;
  nodes: readonly TreeNode[];
  presetOpen: readonly string[];
  selected: ReadonlySet<string>;
  onChange: (next: Set<string>) => void;
  allIds: readonly string[];
  /** Questions under a node, and in the whole selection. */
  countFor: (node: TreeNode) => number;
  total: number;
  onClose: () => void;
}

/** The topic tree in a bottom sheet (phone) or a dialog (wider). Ticks apply at once. */
export function TopicsSheet({ packId, nodes, presetOpen, selected, onChange, allIds, countFor, total, onClose }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const expanded = useExpanded('drill', packId, presetOpen);

  // Focus moves in, stays in while Tab cycles, and Escape closes.
  useEffect(() => {
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onClose();
      if (e.key !== 'Tab' || !box.current) return;
      const items = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const at = items.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (at <= 0 ? items.length - 1 : at - 1) : at === items.length - 1 ? 0 : at + 1;
      e.preventDefault();
      items[next]?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="dialog-backdrop sheet-like" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={box} className="dialog topics-sheet" role="dialog" aria-modal="true" aria-label="Topics" tabIndex={-1}>
        <div className="card-head">
          <h2>Topics</h2>
          <div className="row">
            <button type="button" className="btn small" onClick={() => onChange(new Set(allIds))}>
              All
            </button>
            <button type="button" className="btn small" onClick={() => onChange(new Set())}>
              None
            </button>
          </div>
        </div>
        <div className="topics-scroll">
          <TopicTree label="Topics" nodes={nodes} expanded={expanded} selection={{ selected, onChange }} meta={(n) => <span aria-label={`${countFor(n)} questions`}>{countFor(n)}</span>} />
        </div>
        <button type="button" className="btn primary big" onClick={onClose}>
          Done · {total} question{total === 1 ? '' : 's'}
        </button>
      </div>
    </div>
  );
}
