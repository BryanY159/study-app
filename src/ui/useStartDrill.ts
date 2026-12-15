import { useMemo } from 'react';
import { mulberry32, randomSeed } from '../engine/rng';
import { buildDrill, type DrillFilter } from '../engine/select';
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
    const build = (ids: ReadonlySet<string>, filter: DrillFilter) => {
      if (!ix) return;
      const excludeIds = new Set(progress.settings.hideFlagged ? flags.flags.map((f) => f.questionId) : []);
      const qs = buildDrill(ix, progress.attempts, { topicIds: ids, filter, source: 'all', count: 20, excludeIds }, mulberry32(randomSeed()));
      run(qs.map((q) => q.id), drillLabel(ix, ids));
    };
    return {
      topics: (topicIds: readonly string[]) => build(new Set(topicIds), 'all'),
      filtered: (filter: DrillFilter) => build(new Set(ix?.topic.keys()), filter),
      questions: run,
    };
  }, [ix, progress.attempts, progress.settings.hideFlagged, flags.flags, startSession, setDrill]);
}
