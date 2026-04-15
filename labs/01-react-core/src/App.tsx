import { lazy, Suspense, useState } from 'react';

// Lazy-load each lab — code-split per lab, loads only when navigated to.
// React.lazy + Suspense is the standard way to do this.
const Lab01 = lazy(() => import('./labs/01-components'));
const Lab02 = lazy(() => import('./labs/02-state'));
const Lab03 = lazy(() => import('./labs/03-effects'));
const Lab04 = lazy(() => import('./labs/04-lists'));
const Lab05 = lazy(() => import('./labs/05-performance'));
const Lab06 = lazy(() => import('./labs/06-custom-hooks'));
const Lab07 = lazy(() => import('./labs/07-context'));
const Lab08 = lazy(() => import('./labs/08-reducer'));

const LABS = [
  { id: '1.1', label: '1.1 Components & Props',   component: Lab01 },
  { id: '1.2', label: '1.2 useState & Events',     component: Lab02 },
  { id: '1.3', label: '1.3 useEffect & Fetch',     component: Lab03 },
  { id: '1.4', label: '1.4 Lists & Conditional',   component: Lab04 },
  { id: '1.5', label: '1.5 useMemo / useCallback', component: Lab05 },
  { id: '1.6', label: '1.6 Custom Hooks',          component: Lab06 },
  { id: '1.7', label: '1.7 Context API',           component: Lab07 },
  { id: '1.8', label: '1.8 useReducer',            component: Lab08 },
] as const;

type LabId = typeof LABS[number]['id'];

function LabFallback() {
  return <div className="loading">Loading lab…</div>;
}

export default function App() {
  const [activeId, setActiveId] = useState<LabId>('1.1');

  const ActiveLab = LABS.find(l => l.id === activeId)?.component ?? Lab01;

  return (
    <div className="layout">
      <nav className="sidebar">
        <div className="sidebar-title">Phase 1 · React Core</div>
        {LABS.map(lab => (
          <button
            key={lab.id}
            className={`sidebar-btn ${activeId === lab.id ? 'active' : ''}`}
            onClick={() => setActiveId(lab.id)}
          >
            {lab.label}
          </button>
        ))}
        <div className="sidebar-title" style={{ marginTop: 'auto' }}>Phase 2 → coming soon</div>
      </nav>

      <main className="main">
        <Suspense fallback={<LabFallback />}>
          <ActiveLab />
        </Suspense>
      </main>
    </div>
  );
}
