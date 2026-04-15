// ============================================================
// LAB 2.2 — TanStack Query: useQuery
// ============================================================
//
// KEY CONCEPTS:
//   1. QueryClient — the cache (singleton, created once at app root)
//   2. QueryClientProvider — injects QueryClient into the tree
//   3. useQuery(options) — declare a data dependency for a component
//      - queryKey: cache identifier
//      - queryFn:  the async function to fetch data
//      - staleTime: how long before the cache entry is "stale"
//      - refetchInterval: poll on a timer (live data)
//   4. query.status / query.data / query.error — discriminated result
//   5. select: transform/filter data in the query, not in the component
//   6. Parallel queries — multiple useQuery calls in one component
//   7. Dependent queries — one query depends on another's result
//   8. Query invalidation — force re-fetch after a mutation
//
// BACKEND ANALOGY:
//   QueryClient  = a distributed cache (Redis) scoped to your React app
//   queryKey     = the cache key (like a Redis key)
//   staleTime    = TTL before the cache is considered stale
//   queryFn      = the loader that re-fills the cache on miss
//   select       = a cache-level projection (like a DB view)
//   invalidation = cache busting (cache.del(key))
//
// WHY TANSTACK QUERY >>> raw useEffect for server data:
//   ✅ Automatic deduplication (two components requesting same key → one request)
//   ✅ Background refetch when window regains focus
//   ✅ Stale-while-revalidate pattern built-in
//   ✅ Devtools to inspect the cache live
//   ✅ No manual loading/error state management
// ============================================================

import {
    QueryClient,
    QueryClientProvider,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { useState } from 'react';
import { fetchCandles, fetchTicker } from '../../api';
import { queryKeys } from '../../queryKeys';
import type { Candle } from '../../types';
import { fmt } from '../../types';

// ============================================================
// QueryClient config — one instance, shared across the whole app.
// Later we'll hoist this to main.tsx.
// ============================================================
const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            staleTime: 30_000,       // cache considered fresh for 30s
            gcTime: 5 * 60_000,   // remove unused entries after 5 min
            retry: 1,                // retry failed requests once
        },
    },
});

// ============================================================
// 1. Simple useQuery — fetch a single ticker
// ============================================================
function TickerCard({ symbol }: { symbol: string }) {
    const query = useQuery({
        queryKey: queryKeys.ticker(symbol),
        queryFn: ({ signal }) => fetchTicker(symbol, signal),
        staleTime: 10_000,           // fresh for 10s
        refetchInterval: 15_000,     // auto-refetch every 15s (live prices)
    });

    // Status-based rendering — matches the discriminated union from Lab 1.3
    // but now the state machine is managed FOR us by TanStack Query
    if (query.isPending) {
        return (
            <div className="card" style={{ minHeight: 80 }}>
                <div className="loading">{symbol} loading…</div>
            </div>
        );
    }
    if (query.isError) {
        return (
            <div className="card">
                <div className="error">{String(query.error)}</div>
            </div>
        );
    }

    const t = query.data;
    return (
        <div className="card" style={{ position: 'relative' }}>
            {/* isFetching = true during background refetch, even while showing stale data */}
            {query.isFetching && (
                <div style={{ position: 'absolute', top: 8, right: 8, fontSize: 10, color: '#6e7681' }}>
                    ↻ refreshing
                </div>
            )}
            <div className="flex-between mb-8">
                <strong>{t.symbol}</strong>
                <span className="muted" style={{ fontSize: 11 }}>{t.baseAsset}/{t.quoteAsset}</span>
            </div>
            <div style={{ fontSize: 20, fontWeight: 700 }}>{fmt.price(t.price)}</div>
            <div className={t.change24h >= 0 ? 'up' : 'down'}>{fmt.pct(t.change24h)}</div>
            <div className="muted" style={{ marginTop: 4, fontSize: 11 }}>
                Vol: {fmt.vol(t.volume24h)}
            </div>
        </div>
    );
}

// ============================================================
// 2. Parallel queries — multiple useQuery in one component
//    All fire concurrently (not sequentially)
// ============================================================
function MarketSummary({ symbols }: { symbols: string[] }) {
    // Each useQuery call is independent — React runs them in parallel
    // This is simpler than Promise.all and each one has its own loading state
    const queries = symbols.map(symbol => ({
        symbol,
        query: useQuery({ // eslint-disable-line react-hooks/rules-of-hooks
            queryKey: queryKeys.ticker(symbol),
            queryFn: ({ signal }) => fetchTicker(symbol, signal),
            staleTime: 10_000,
        }),
    }));

    // Alternatively — ONE query fetching all tickers at once:
    // const allQuery = useQuery({
    //   queryKey: queryKeys.tickers(symbols),
    //   queryFn: ({ signal }) => fetchTickers(symbols, signal),
    // });
    // Use whichever matches your API. Here we show the parallel pattern.

    const loaded = queries.filter(q => q.query.isSuccess);

    return (
        <div className="card">
            <div className="flex-between mb-8">
                <h3>Market Summary (parallel queries)</h3>
                <span className="muted" style={{ fontSize: 11 }}>
                    {loaded.length}/{symbols.length} loaded
                </span>
            </div>
            <table>
                <thead>
                    <tr><th>Symbol</th><th>Price</th><th>24h %</th><th>Volume</th><th>Status</th></tr>
                </thead>
                <tbody>
                    {queries.map(({ symbol, query }) => (
                        <tr key={symbol}>
                            <td><strong>{symbol}</strong></td>
                            <td>{query.data ? fmt.price(query.data.price) : '—'}</td>
                            <td>
                                {query.data ? (
                                    <span className={query.data.change24h >= 0 ? 'up' : 'down'}>
                                        {fmt.pct(query.data.change24h)}
                                    </span>
                                ) : '—'}
                            </td>
                            <td className="muted">{query.data ? fmt.vol(query.data.volume24h) : '—'}</td>
                            <td className="muted" style={{ fontSize: 11 }}>
                                {query.isPending ? '⟳ loading' : query.isError ? '✕ error' : '✓'}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

// ============================================================
// 3. select — transform data in the query layer
//    The component only sees what it needs; the full data stays cached
// ============================================================
function HighLowPanel({ symbol, interval }: { symbol: string; interval: string }) {
    // select: transform the raw Candle[] into just the stats we need.
    // The full candle data stays in cache; the component receives summary only.
    const summaryQuery = useQuery({
        queryKey: queryKeys.candles(symbol, interval),
        queryFn: ({ signal }) => fetchCandles(symbol, interval, 50, signal),
        // select runs whenever data changes — acts like a memoized selector
        select: (candles: Candle[]) => ({
            high: Math.max(...candles.map(c => c.high)),
            low: Math.min(...candles.map(c => c.low)),
            lastClose: candles[candles.length - 1]?.close ?? 0,
            count: candles.length,
        }),
        staleTime: 60_000,
    });

    if (summaryQuery.isPending) return <div className="loading">Loading stats…</div>;
    if (summaryQuery.isError) return <div className="error">{String(summaryQuery.error)}</div>;

    const s = summaryQuery.data;
    return (
        <div className="card">
            <div className="flex-between mb-8">
                <h3>{symbol} Range ({interval})</h3>
                <span className="muted" style={{ fontSize: 11 }}>{s.count} candles</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
                <StatCell label="Period High" value={fmt.price(s.high)} color="up" />
                <StatCell label="Period Low" value={fmt.price(s.low)} color="down" />
                <StatCell label="Last Close" value={fmt.price(s.lastClose)} />
            </div>
        </div>
    );
}

function StatCell({ label, value, color }: { label: string; value: string; color?: string }) {
    return (
        <div>
            <div className="muted" style={{ fontSize: 11 }}>{label}</div>
            <div className={color ?? ''} style={{ fontWeight: 600 }}>{value}</div>
        </div>
    );
}

// ============================================================
// 4. Dependent query — one query depends on another's result
// ============================================================
function DependentQueryDemo({ symbol }: { symbol: string }) {
    // Step 1: get the current price
    const tickerQuery = useQuery({
        queryKey: queryKeys.ticker(symbol),
        queryFn: ({ signal }) => fetchTicker(symbol, signal),
    });

    // Step 2: only fetch candles AFTER we have the ticker price (to show 5% swing)
    // enabled: false = query is disabled. enabled: true = query runs normally.
    const candlesQuery = useQuery({
        queryKey: queryKeys.candles(symbol, '1h'),
        queryFn: ({ signal }) => fetchCandles(symbol, '1h', 24, signal),
        enabled: tickerQuery.isSuccess,   // ← dependency: runs only after ticker is loaded
        select: (candles: Candle[]) => {
            const currentPrice = tickerQuery.data?.price ?? 0;
            // Flag candles where the close was within 5% of current price
            return candles.map(c => ({
                ...c,
                nearCurrentPrice: Math.abs((c.close - currentPrice) / currentPrice) < 0.05,
            }));
        },
    });

    return (
        <div className="card">
            <h3>Dependent Query — {symbol} 1h candles (depends on ticker)</h3>
            <div className="muted" style={{ fontSize: 12, marginBottom: 12 }}>
                Candle query only starts after ticker price is loaded.
                Ticker: {tickerQuery.isPending ? '⟳ loading…' : tickerQuery.isSuccess ? '✓ ready' : '✕ error'}
                {' → '}
                Candles: {
                    !tickerQuery.isSuccess ? '⏸ waiting' :
                        candlesQuery.isPending ? '⟳ loading…' :
                            candlesQuery.isSuccess ? `✓ ${candlesQuery.data.length} candles` :
                                '✕ error'
                }
            </div>
            {candlesQuery.isSuccess && (
                <table>
                    <thead>
                        <tr><th>Time</th><th>Close</th><th>Note</th></tr>
                    </thead>
                    <tbody>
                        {candlesQuery.data.slice(-5).map(c => (
                            <tr key={c.openTime}>
                                <td className="muted">{fmt.date(c.openTime)}</td>
                                <td className={c.close >= c.open ? 'up' : 'down'}>{fmt.price(c.close)}</td>
                                <td style={{ fontSize: 11 }}>
                                    {c.nearCurrentPrice && <span style={{ color: '#e3b341' }}>≈ near current</span>}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </div>
    );
}

// ============================================================
// 5. Manual refetch + cache invalidation demo
// ============================================================
function RefetchDemo({ symbol }: { symbol: string }) {
    const qc = useQueryClient();

    const query = useQuery({
        queryKey: queryKeys.ticker(symbol),
        queryFn: ({ signal }) => fetchTicker(symbol, signal),
        staleTime: 60_000,  // artificially long stale time so manual actions are visible
        refetchInterval: false,
        refetchOnWindowFocus: false,
    });

    const t = query.data;
    return (
        <div className="card">
            <h3>Manual Refetch &amp; Invalidation</h3>
            <div className="muted" style={{ fontSize: 12, marginBottom: 12 }}>
                staleTime=60s, refetchOnWindowFocus=false. Buttons show the difference.
            </div>
            <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>
                {t ? fmt.price(t.price) : '—'}
                {query.isFetching && <span className="muted" style={{ fontSize: 12, marginLeft: 8 }}>fetching…</span>}
            </div>
            <div className="flex">
                {/* refetch() — always fetches, even if data is fresh */}
                <button className="btn btn-ghost" onClick={() => void query.refetch()}>
                    query.refetch()
                </button>
                {/* invalidateQueries — marks stale → triggers background refetch */}
                <button className="btn btn-ghost"
                    onClick={() => void qc.invalidateQueries({ queryKey: queryKeys.ticker(symbol) })}>
                    invalidateQueries(ticker)
                </button>
                {/* Invalidate ALL — useful after a mutation that could affect multiple queries */}
                <button className="btn btn-ghost"
                    onClick={() => void qc.invalidateQueries({ queryKey: ['tickers'] })}>
                    invalidate all tickers
                </button>
            </div>
        </div>
    );
}

// ============================================================
// Lab page — wrapped in providers
// ============================================================
const SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT'];

export default function Lab22Query() {
    const [activeSymbol, setActiveSymbol] = useState('BTCUSDT');
    const [activeInterval, setActiveInterval] = useState('1h');

    return (
        <QueryClientProvider client={queryClient}>
            <div>
                <h2>Lab 2.2 — TanStack Query (useQuery)</h2>
                <p className="lab-description">
                    TanStack Query is a server-state manager, not a client-state manager.
                    It handles the fetch/cache/sync lifecycle automatically.
                    Open the DevTools (bottom-left) to inspect the cache live.
                </p>

                <div className="card mb-16">
                    <div className="flex">
                        <div>
                            <label>Active symbol</label>
                            <select value={activeSymbol} onChange={e => setActiveSymbol(e.target.value)} style={{ width: 'auto' }}>
                                {SYMBOLS.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>
                        <div>
                            <label>Interval</label>
                            <select value={activeInterval} onChange={e => setActiveInterval(e.target.value)} style={{ width: 'auto' }}>
                                {['1m', '5m', '15m', '1h', '4h'].map(i => <option key={i} value={i}>{i}</option>)}
                            </select>
                        </div>
                    </div>
                </div>

                {/* 1. Single ticker cards */}
                <div className="section">
                    <h3>1. Single useQuery per card (with refetchInterval)</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
                        {SYMBOLS.map(s => <TickerCard key={s} symbol={s} />)}
                    </div>
                </div>

                {/* 2. Parallel queries */}
                <div className="section">
                    <h3>2. Parallel queries in one component</h3>
                    <MarketSummary symbols={SYMBOLS} />
                </div>

                {/* 3. Select */}
                <div className="section">
                    <h3>3. select — transform data at the query layer</h3>
                    <HighLowPanel symbol={activeSymbol} interval={activeInterval} />
                </div>

                {/* 4. Dependent queries */}
                <div className="section">
                    <h3>4. Dependent queries (enabled flag)</h3>
                    <DependentQueryDemo symbol={activeSymbol} />
                </div>

                {/* 5. Manual refetch */}
                <div className="section">
                    <h3>5. Manual refetch vs. invalidation</h3>
                    <RefetchDemo symbol={activeSymbol} />
                </div>
            </div>

            {/* Devtools — inspect the cache, query status, and timing */}
            <ReactQueryDevtools initialIsOpen={false} />
        </QueryClientProvider>
    );
}
