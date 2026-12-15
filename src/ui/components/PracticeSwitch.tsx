/** Drill | Mock exam: the two sides of the Practice tab, as links so each keeps its own address. */
export function PracticeSwitch({ side }: { side: 'drill' | 'mock' }) {
  return (
    <nav className="segmented" aria-label="Practice" style={{ gridTemplateColumns: '1fr 1fr' }}>
      <a href="#/drill" aria-current={side === 'drill' ? 'page' : undefined}>
        Drill
      </a>
      <a href="#/mock" aria-current={side === 'mock' ? 'page' : undefined}>
        Mock exam
      </a>
    </nav>
  );
}
