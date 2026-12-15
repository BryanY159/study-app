import { useMemo } from 'react';
import { mulberry32, randomSeed } from '../engine/rng';
import { buildDrill } from '../engine/select';
import { useApp } from '../state/AppProvider';
import { navigate } from './router';
import { drillLabel } from './screens/DrillSetup';

/** Start a drill straight away, without the setup screen (Home and All progress). */
export function useStartDrill() {
  const { ix, progress, flags, startSession, setDrill } = useApp();
  return useMemo(() => {
    const run = (questionIds: string[], label: string) => {
      if (!ix || !questionIds.length) return;
      const sessionId = startSession({ mode: 'drill', packId: ix.pack.packId, label, questionIds });
      setDrill({ sessionId, questionIds, index: 0, answers: {} });
      navigate('/drill/run');
    };
    return {
      topics(topicIds: readonly string[]) {
        if (!ix) return;
        const ids = new Set(topicIds);
        const excludeIds = new Set(progress.settings.hideFlagged ? flags.flags.map((f) => f.questionId) : []);
        const qs = buildDrill(ix, progress.attempts, { topicIds: ids, filter: 'all', source: 'all', count: 20, excludeIds }, mulberry32(randomSeed()));
        run(qs.map((q) => q.id), drillLabel(ix, ids));
      },
      questions: run,
    };
  }, [ix, progress.attempts, progress.settings.hideFlagged, flags.flags, startSession, setDrill]);
}
