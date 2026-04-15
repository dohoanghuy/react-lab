// ============================================================
// LAB 2.1 — TanStack Router
// ============================================================
//
// KEY CONCEPTS:
//   1. createRootRoute / createRoute — define the route tree
//   2. createRouter — assemble routes into a router instance
//   3. RouterProvider — mounts the router in your React tree
//   4. Link — type-safe navigation (catches bad paths at compile time)
//   5. useParams — typed route path parameters
//   6. useSearch — typed URL search parameters (query string)
//   7. Route loaders — fetch data before rendering (like Next.js getServerSideProps)
//   8. Outlet — where child routes render inside a parent
//
// BACKEND ANALOGY:
//   createRootRoute  ≈ Express app (the root handler)
//   createRoute      ≈ an individual route handler (router.get('/path', handler))
//   Route loader     ≈ middleware that pre-fetches data before the handler runs
//   useParams        ≈ req.params (path params)
//   useSearch        ≈ req.query  (query string params)
//   Outlet           ≈ a layout template slot filled by sub-routes
//
// WHAT MAKES TANSTACK ROUTER SPECIAL vs React Router:
//   - 100% type-safe: bad paths, wrong params → compile error, not runtime crash
//   - Built-in search param validation (like Zod for the URL)
//   - Built-in route data loading that integrates with TanStack Query
// ============================================================

import { lazy, Suspense } from 'react';
import {
    createRootRoute,
    createRoute,
    createRouter,
    Link,
    Outlet,
    useParams,
    useSearch,
} from '@tanstack/react-router';
import { TanStackRouterDevtools } from '@tanstack/router-devtools';
import { z } from 'zod';

// Lazy-loaded lab modules — each is a standalone page with its own QueryClient
const Lab22Query = lazy(() => import('./labs/22-query/index'));
const Lab23Mutation = lazy(() => import('./labs/23-mutation/index'));
const Lab24Suspense = lazy(() => import('./labs/24-suspense/index'));
const Lab25Charts = lazy(() => import('./labs/25-charts/index'));

function LabShell({ children }: { children: React.ReactNode }) {
    return (
        <Suspense fallback={<div className="loading">Loading lab…</div>}>
            {children}
        </Suspense>
    );
}

// ============================================================
// We need zod for search param validation.
// TanStack Router uses it to parse + validate the URL.
// ============================================================

// ------------------------------------------------------------------
// Root route — the layout shell (like a top-level _layout.tsx)
// ------------------------------------------------------------------
const rootRoute = createRootRoute({
    component: RootLayout,
});

function RootLayout() {
    return (
        <div className="layout">
            <nav className="sidebar">
                <div className="sidebar-title">Phase 2 — Labs</div>
                <Link to="/" className="sidebar-btn" activeProps={{ className: 'sidebar-btn active' }}>
                    2.1 Router
                </Link>
                <Link to="/lab/22" className="sidebar-btn" activeProps={{ className: 'sidebar-btn active' }}>
                    2.2 useQuery
                </Link>
                <Link to="/lab/23" className="sidebar-btn" activeProps={{ className: 'sidebar-btn active' }}>
                    2.3 useMutation
                </Link>
                <Link to="/lab/24" className="sidebar-btn" activeProps={{ className: 'sidebar-btn active' }}>
                    2.4 Suspense
                </Link>
                <Link to="/lab/25" className="sidebar-btn" activeProps={{ className: 'sidebar-btn active' }}>
                    2.5 Charts
                </Link>

                <div className="sidebar-title" style={{ marginTop: 16 }}>Router Sub-pages</div>
                <Link to="/markets" className="sidebar-btn" activeProps={{ className: 'sidebar-btn active' }}>
                    Markets
                </Link>
                <Link to="/orders" className="sidebar-btn" activeProps={{ className: 'sidebar-btn active' }}>
                    Orders
                </Link>
            </nav>

            <main className="main">
                {/* Outlet renders the matched child route's component */}
                <Outlet />
            </main>

            {/* TanStack Router devtools — shows matched routes, params, search */}
            <TanStackRouterDevtools position="bottom-right" />
        </div>
    );
}

// ------------------------------------------------------------------
// Index route — /
// ------------------------------------------------------------------
const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/',
    component: IndexPage,
});

function IndexPage() {
    return (
        <div>
            <h2>Lab 2.1 — TanStack Router</h2>
            <p className="lab-description">
                TanStack Router is fully type-safe — the compiler catches bad paths, wrong params,
                and invalid search params. Open DevTools (bottom-right) to inspect the router state.
            </p>

            <div className="section">
                <div className="card">
                    <h3>Navigate to a market detail page</h3>
                    <div className="flex" style={{ marginTop: 12 }}>
                        {['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT'].map(symbol => (
                            <Link
                                key={symbol}
                                to="/markets/$symbol"
                                params={{ symbol }}
                                search={{ interval: '5m', limit: 50 }}
                                className="btn btn-ghost"
                            >
                                {symbol}
                            </Link>
                        ))}
                    </div>
                </div>
            </div>

            <div className="section">
                <div className="card">
                    <h3>Navigate with search params (query string)</h3>
                    <p className="muted" style={{ fontSize: 12, marginBottom: 12 }}>
                        Search params are typed and validated with Zod. Try the links below — check the URL.
                    </p>
                    <div className="flex">
                        {(['1m', '5m', '15m', '1h'] as const).map(interval => (
                            <Link
                                key={interval}
                                to="/markets/$symbol"
                                params={{ symbol: 'BTCUSDT' }}
                                search={{ interval, limit: 20 }}
                                className="btn btn-ghost"
                            >
                                BTC {interval}
                            </Link>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}

// ------------------------------------------------------------------
// Markets list route — /markets
// ------------------------------------------------------------------
const marketsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/markets',
    component: MarketsPage,
});

const MARKET_SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'XRPUSDT', 'ADAUSDT'];

function MarketsPage() {
    return (
        <div>
            <h2>Markets</h2>
            <p className="lab-description">Market list — click a symbol to see its detail route.</p>
            <div className="card">
                <table>
                    <thead>
                        <tr><th>Symbol</th><th>Action</th></tr>
                    </thead>
                    <tbody>
                        {MARKET_SYMBOLS.map(symbol => (
                            <tr key={symbol}>
                                <td><strong>{symbol}</strong></td>
                                <td>
                                    <Link
                                        to="/markets/$symbol"
                                        params={{ symbol }}
                                        search={{ interval: '5m', limit: 50 }}
                                        className="btn btn-ghost"
                                        style={{ padding: '2px 10px', fontSize: 12 }}
                                    >
                                        View →
                                    </Link>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

// ------------------------------------------------------------------
// Market detail route — /markets/:symbol
//
// Key features:
//  1. Path param: $symbol ($ prefix = dynamic segment in TanStack Router)
//  2. Search params: validated with Zod → typed access via useSearch()
// ------------------------------------------------------------------

// Zod schema for search params — the URL query string is parsed and validated
const marketSearchSchema = z.object({
    interval: z.enum(['1m', '5m', '15m', '1h', '4h', '1d']).default('5m'),
    limit: z.number().int().min(10).max(200).default(50),
});

type MarketSearch = z.infer<typeof marketSearchSchema>;

const marketDetailRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/markets/$symbol',

    // validateSearch: runs Zod parse on the query string every navigation
    // Returns typed + default-filled search params
    validateSearch: (raw): MarketSearch => marketSearchSchema.parse(raw),

    component: MarketDetailPage,
});

function MarketDetailPage() {
    // useParams is fully typed — TS knows $symbol exists here
    const { symbol } = useParams({ from: '/markets/$symbol' });

    // useSearch is typed to MarketSearch — no need for manual parsing
    const { interval, limit } = useSearch({ from: '/markets/$symbol' });

    return (
        <div>
            <div className="flex-between mb-16">
                <div>
                    <h2>{symbol}</h2>
                    <p className="lab-description">
                        Route: <code style={{ color: '#58a6ff' }}>/markets/{symbol}?interval={interval}&amp;limit={limit}</code>
                    </p>
                </div>
                <Link to="/markets" className="btn btn-ghost">← Markets</Link>
            </div>

            {/* Interval selector — updates search params (URL) not useState */}
            <div className="card mb-16">
                <div className="flex">
                    <label>Interval (search param):</label>
                    {(['1m', '5m', '15m', '1h', '4h', '1d'] as const).map(iv => (
                        <Link
                            key={iv}
                            to="/markets/$symbol"
                            params={{ symbol }}
                            search={{ interval: iv, limit }}
                            className="btn btn-ghost"
                            style={{
                                padding: '4px 10px', fontSize: 12,
                                fontWeight: interval === iv ? 700 : 400,
                                color: interval === iv ? '#58a6ff' : undefined
                            }}
                        >
                            {iv}
                        </Link>
                    ))}
                </div>
            </div>

            <div className="card">
                <h3>Route State</h3>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 8 }}>
                    <div>
                        <div className="muted" style={{ fontSize: 11 }}>Path param (useParams)</div>
                        <div style={{ fontWeight: 700, color: '#58a6ff' }}>{symbol}</div>
                    </div>
                    <div>
                        <div className="muted" style={{ fontSize: 11 }}>Search param: interval (useSearch)</div>
                        <div style={{ fontWeight: 700, color: '#3fb950' }}>{interval}</div>
                    </div>
                    <div>
                        <div className="muted" style={{ fontSize: 11 }}>Search param: limit (useSearch)</div>
                        <div style={{ fontWeight: 700, color: '#3fb950' }}>{limit}</div>
                    </div>
                    <div>
                        <div className="muted" style={{ fontSize: 11 }}>Full URL pattern</div>
                        <div style={{ fontSize: 11, color: '#8b949e' }}>/markets/{'{symbol}'}?interval=&amp;limit=</div>
                    </div>
                </div>
                <div className="muted" style={{ marginTop: 16, fontSize: 12 }}>
                    In Lab 2.2, this route will use a route <strong>loader</strong> to pre-fetch
                    candle data via TanStack Query before the page renders.
                </div>
            </div>
        </div>
    );
}

// ------------------------------------------------------------------
// Orders route — /orders
// ------------------------------------------------------------------
const ordersRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/orders',
    component: OrdersPage,
});

function OrdersPage() {
    return (
        <div>
            <h2>Orders</h2>
            <p className="lab-description">
                This route is a placeholder — Lab 2.3 adds mutation + optimistic updates here.
            </p>
            <div className="card">
                <div className="empty-state">Order management coming in Lab 2.3</div>
            </div>
        </div>
    );
}

// ------------------------------------------------------------------
// Lab routes — each lab is lazy-loaded for code splitting
// ------------------------------------------------------------------
const lab22Route = createRoute({
    getParentRoute: () => rootRoute,
    path: '/lab/22',
    component: () => <LabShell><Lab22Query /></LabShell>,
});

const lab23Route = createRoute({
    getParentRoute: () => rootRoute,
    path: '/lab/23',
    component: () => <LabShell><Lab23Mutation /></LabShell>,
});

const lab24Route = createRoute({
    getParentRoute: () => rootRoute,
    path: '/lab/24',
    component: () => <LabShell><Lab24Suspense /></LabShell>,
});

const lab25Route = createRoute({
    getParentRoute: () => rootRoute,
    path: '/lab/25',
    component: () => <LabShell><Lab25Charts /></LabShell>,
});

// ------------------------------------------------------------------
// Build and export the router
//
// Route tree structure:
//   root
//   ├── / (index)
//   ├── /markets
//   ├── /markets/:symbol
//   ├── /orders
//   ├── /lab/22
//   ├── /lab/23
//   ├── /lab/24
//   └── /lab/25
// ------------------------------------------------------------------
const routeTree = rootRoute.addChildren([
    indexRoute,
    marketsRoute,
    marketDetailRoute,
    ordersRoute,
    lab22Route,
    lab23Route,
    lab24Route,
    lab25Route,
]);

export const router = createRouter({
    routeTree,
    defaultPreload: 'intent',  // preload on hover, like Next.js Link prefetch
});

// Module augmentation — required by TanStack Router for full type inference
declare module '@tanstack/react-router' {
    interface Register {
        router: typeof router;
    }
}

// Also export zod for use in other route files
export { z };
