// ============================================================
// LAB 2.4 — Suspense & ErrorBoundary
// ============================================================
//
// KEY CONCEPTS:
//   1. React.Suspense — declaratively handle async loading states
//   2. ErrorBoundary — class component that catches render errors
//      (React doesn't have a hook equivalent yet — class is still required)
//   3. useSuspenseQuery — TanStack Query variant that suspends instead
//      of returning isPending (eliminates loading branches in your component)
//   4. useErrorBoundary (TanStack Query) — throw errors to the nearest ErrorBoundary
//   5. Streaming with multiple Suspense boundaries (concurrent rendering)
//
// BACKEND ANALOGY:
//   Suspense  = a Promise boundary — the component "awaits" its data
//   ErrorBoundary = a try/catch at the component tree level
//   useSuspenseQuery = await fetch(...) — the component suspends until data is ready
//                       (instead of manually handling isPending/isError)
//
// KEY INSIGHT:
//   Without Suspense: component owns loading/error state → imperative
//   With Suspense:    parent owns loading/error UI → declarative
//   This matches the backend pattern of middleware/interceptor handling
//   errors rather than every route handler doing it manually.
// ============================================================

import { Component, type ErrorInfo, type ReactNode, Suspense } from 'react';
import {
    QueryClient,
    QueryClientProvider,
    useSuspenseQuery,
} from '@tanstack/react-query';
import { fetchCandles, fetchTicker } from '../../api';
import { queryKeys } from '../../queryKeys';
import { fmt } from '../../types';

const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000 } },
});

// ============================================================
// ErrorBoundary — still requires a class component in React 19
// In practice: use the `react-error-boundary` package which wraps this.
// ============================================================
interface EBState { hasError: boolean; error: Error | null }

class ErrorBoundary extends Component<
    { children: ReactNode; fallback?: (error: Error) => ReactNode },
    EBState
> {
    constructor(props: ErrorBoundary['props']) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    // getDerivedStateFromError is called when a descendant throws
    // — here we transition to the error state
    static getDerivedStateFromError(error: Error): EBState {
        return { hasError: true, error };
    }

    // componentDidCatch is for side effects (logging, reporting)
    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error('[ErrorBoundary]', error, info.componentStack);
    }

    render() {
        if (this.state.hasError && this.state.error) {
            return this.props.fallback
                ? this.props.fallback(this.state.error)
                : (
                    <div className="error">
                        Something went wrong: {this.state.error.message}
                    </div>
                );
        }
        return this.props.children;
    }
}

// ============================================================
// useSuspenseQuery components — NO isPending / isError branches.
// The component ASSUMES data is available. Suspense handles loading,
// ErrorBoundary handles errors — at the BOUNDARY level.
// ============================================================

// Compare with Lab 2.2 TickerCard which had explicit isPending/isError checks.
// This version is much cleaner — it only contains the happy path.
function SuspenseTicker({ symbol }: { symbol: string }) {
    // useSuspenseQuery throws a Promise if data isn't ready → Suspense catches it
    // useSuspenseQuery throws an Error if the request fails → ErrorBoundary catches it
    const { data: ticker } = useSuspenseQuery({
        queryKey: queryKeys.ticker(symbol),
        queryFn: ({ signal }) => fetchTicker(symbol, signal),
    });

    // Guaranteed: if we get here, `ticker` is defined. No optional chaining needed.
    return (
        <div className="card">
            <div className="flex-between mb-8">
                <strong>{ticker.symbol}</strong>
                <span className="muted" style={{ fontSize: 11 }}>
                    {ticker.baseAsset}/{ticker.quoteAsset}
                </span>
            </div>
            <div style={{ fontSize: 18, fontWeight: 700 }}>{fmt.price(ticker.price)}</div>
            <div className={ticker.change24h >= 0 ? 'up' : 'down'}>{fmt.pct(ticker.change24h)}</div>
        </div>
    );
}

function SuspenseCandleSummary({ symbol, interval }: { symbol: string; interval: string }) {
    const { data: candles } = useSuspenseQuery({
        queryKey: queryKeys.candles(symbol, interval),
        queryFn: ({ signal }) => fetchCandles(symbol, interval, 20, signal),
    });

    const last = candles[candles.length - 1]!;
    return (
        <div className="card">
            <div className="flex-between mb-8">
                <strong>{symbol} {interval}</strong>
                <span className="muted" style={{ fontSize: 11 }}>{candles.length} candles</span>
            </div>
            <div style={{ fontSize: 18, fontWeight: 700 }}>{fmt.price(last.close)}</div>
            <div className={last.close >= last.open ? 'up' : 'down'}>
                H {fmt.price(last.high)} · L {fmt.price(last.low)}
            </div>
        </div>
    );
}

// Component that deliberately throws to demo the ErrorBoundary
function BrokenComponent() {
    const { data } = useSuspenseQuery({
        queryKey: ['broken-query'],
        queryFn: async (): Promise<never> => {
            await new Promise(r => setTimeout(r, 500));
            throw new Error('Simulated server error (404 Not Found)');
        },
        retry: false,
    });
    return <div>{String(data)}</div>;
}

// Skeleton loading placeholder
function TickerSkeleton() {
    return (
        <div className="card">
            {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} style={{
                    height: 14, borderRadius: 4, background: '#21262d',
                    marginBottom: 8, width: i === 0 ? '60%' : i === 1 ? '40%' : '30%',
                }} />
            ))}
        </div>
    );
}

// ============================================================
// Lab page — shows Suspense boundaries at different granularities
// ============================================================
const SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT'];

export default function Lab24Suspense() {
    return (
        <QueryClientProvider client={queryClient}>
            <div>
                <h2>Lab 2.4 — Suspense &amp; ErrorBoundary</h2>
                <p className="lab-description">
                    Suspense + ErrorBoundary = declarative async. Move loading/error UI to boundaries,
                    not inside every component. Components only write the happy path.
                </p>

                {/* One Suspense boundary for ALL the cards — they all load together */}
                <div className="section">
                    <h3>Single boundary — all cards load together</h3>
                    <Suspense
                        fallback={
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
                                {SYMBOLS.map(s => <TickerSkeleton key={s} />)}
                            </div>
                        }
                    >
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
                            {SYMBOLS.map(s => (
                                <SuspenseTicker key={s} symbol={s} />
                            ))}
                        </div>
                    </Suspense>
                </div>

                {/* Individual Suspense boundaries — each card loads independently */}
                <div className="section">
                    <h3>Per-card boundaries — cards load independently (concurrent)</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
                        {SYMBOLS.map(s => (
                            <Suspense key={s} fallback={<TickerSkeleton />}>
                                <SuspenseTicker symbol={s} />
                            </Suspense>
                        ))}
                    </div>
                </div>

                {/* Multiple data sources, nested boundaries */}
                <div className="section">
                    <h3>Nested Suspense — ticker + candles stream in independently</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                        <Suspense fallback={<TickerSkeleton />}>
                            <SuspenseTicker symbol="BTCUSDT" />
                        </Suspense>
                        <Suspense fallback={<TickerSkeleton />}>
                            <SuspenseCandleSummary symbol="BTCUSDT" interval="1h" />
                        </Suspense>
                    </div>
                </div>

                {/* ErrorBoundary catching a failing query */}
                <div className="section">
                    <h3>ErrorBoundary — catches thrown errors from failed queries</h3>
                    <ErrorBoundary
                        fallback={(error) => (
                            <div className="card">
                                <div className="error">
                                    <strong>Caught by ErrorBoundary:</strong><br />
                                    {error.message}
                                </div>
                                <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>
                                    In production: log to Sentry here, show a retry button.
                                </div>
                            </div>
                        )}
                    >
                        <Suspense fallback={<div className="loading">Fetching (will fail in 500ms)…</div>}>
                            <BrokenComponent />
                        </Suspense>
                    </ErrorBoundary>
                </div>
            </div>
        </QueryClientProvider>
    );
}
