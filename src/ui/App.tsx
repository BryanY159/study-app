import { Sidebar, TabBar, TopBar } from './components/Nav';
import { chipKind, CHIP_TEXT } from './components/SaveStatus';
import { useBreakpoint } from './useBreakpoint';
import { UpdateBanner } from './components/UpdateBanner';
import { useApp } from '../state/AppProvider';
import { useRoute } from './router';
import { Dashboard } from './screens/Dashboard';
import { DataPage } from './screens/DataPage';
import { PacksPage } from './screens/PacksPage';
import { ProgressPage } from './screens/ProgressPage';
import { DrillRun } from './screens/DrillRun';
import { DrillSetup } from './screens/DrillSetup';
import { CardRun } from './screens/CardRun';
import { CardSetup } from './screens/CardSetup';
import { Flags } from './screens/Flags';
import { InstallHelp } from './screens/InstallHelp';
import { MockRun, MockStart } from './screens/Mock';
import { MockResults } from './screens/MockResults';
import { Settings } from './screens/Settings';
import { IconPicker } from './screens/IconPicker';

export function App() {
  const route = useRoute();
  const app = useApp();
  const { newerVersionData, appearance } = app;
  const phone = useBreakpoint() === 'phone';
  const [a, b, c] = route.parts;
  // Runs (drill, mock, card session) use their own focused header.
  // Full-screen flows: the runs, and a mock's results.
  const inRun = ((a === 'drill' || a === 'mock' || a === 'cards') && b === 'run') || (a === 'mock' && b === 'results');

  let screen;
  if (a === 'drill' && b === 'run') screen = <DrillRun />;
  else if (a === 'drill') screen = <DrillSetup key={route.query.toString()} route={route} />;
  else if (a === 'mock' && b === 'run') screen = <MockRun />;
  else if (a === 'mock' && b === 'results' && c) screen = <MockResults sessionId={c} />;
  else if (a === 'mock') screen = <MockStart />;
  else if (a === 'cards' && b === 'run') screen = <CardRun />;
  else if (a === 'cards') screen = <CardSetup key={route.query.toString()} route={route} />;
  else if (a === 'flags') screen = <Flags />;
  else if (a === 'data') screen = <DataPage />;
  else if (a === 'packs') screen = <PacksPage />;
  else if (a === 'progress') screen = <ProgressPage />;
  else if (a === 'settings' && b === 'icon') screen = <IconPicker />;
  else if (a === 'settings') screen = <Settings />;
  else if (a === 'install') screen = <InstallHelp />;
  else screen = <Dashboard />;

  // Full-screen flows (drill, cards, mock) show no navigation at all. Otherwise a phone has a header and
  // bottom tabs; wider screens have the sidebar or the top bar, whichever is chosen in Settings.
  // Welcome on a wider screen is full screen too. Settings and the restore page keep the navigation,
  // so there is a way back from them before any pack is imported.
  const welcome = !phone && !app.ix && !['data', 'packs', 'settings', 'flags', 'install'].includes(a);
  const bare = inRun || welcome;
  const sidebar = !phone && !bare && appearance.laptopNav === 'sidebar';
  return (
    <div className={sidebar ? 'shell with-sidebar' : 'shell'}>
      {sidebar && <Sidebar route={route} />}
      <div className="shell-main">
        {!bare && !sidebar && <TopBar route={route} />}
        <UpdateBanner path={route.path} />
        {chipKind(app) === 'failed' && (
          <div className="banner error page-banner" role="alert" data-testid="save-failed">
            {CHIP_TEXT.failed}
          </div>
        )}
        {newerVersionData && (
          <div className="banner warn page-banner" role="alert" data-testid="newer-version">
            This device’s data was saved by a newer version of the app, so saving is paused to protect it. Reload to update the app.
          </div>
        )}
        {screen}
      </div>
      {phone && !inRun && <TabBar route={route} />}
    </div>
  );
}
