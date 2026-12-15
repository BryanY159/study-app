import { cleanup, render, screen } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { afterEach, expect, it } from 'vitest';
import { useRoute } from './router';

afterEach(cleanup);

// The address can change after the first paint but before the app starts listening for changes.
it('a hash change made between the first render and the listener is not lost', async () => {
  window.location.hash = '#/data';
  function Probe() {
    const route = useRoute();
    // Runs after the first render and before useRoute's effect, with no hashchange heard.
    useLayoutEffect(() => {
      window.history.replaceState(null, '', '#/flags');
    }, []);
    return <p data-testid="path">{route.path}</p>;
  }
  render(<Probe />);
  expect(await screen.findByText('/flags')).toBeInTheDocument();
});
