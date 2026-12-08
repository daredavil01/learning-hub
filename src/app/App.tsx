// The React island. Thin: providers, then the shell. Rendered on every page by src/layouts/Base.astro.
import data from 'virtual:roadmap';
import type { Route } from '../lib/router.ts';
import { ToastProvider } from '../ui/Toast.tsx';
import { RouterProvider } from './router.tsx';
import { HubProvider } from './hub.tsx';
import { Shell } from './Shell.tsx';

const titles = {
  appName: data.meta.name,
  week: (id: string) => {
    const w = data.weeks.find((x) => x.id === id);
    return w ? (w.number ? `Week ${w.number}: ${w.title}` : w.title) : undefined;
  },
  project: (id: string) => data.projects.find((p) => p.id === id)?.title,
};

export default function App({ route, builtAt }: { route: Route; builtAt: string }) {
  return (
    <ToastProvider>
      <RouterProvider initial={route} titles={titles}>
        <HubProvider data={data} builtAt={builtAt}>
          <Shell />
        </HubProvider>
      </RouterProvider>
    </ToastProvider>
  );
}
