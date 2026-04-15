// ============================================================
// LAB 1.3 — useEffect & Data Fetching (Binance REST API)
// ============================================================
//
// KEY CONCEPTS:
//   1. useEffect — runs side effects AFTER render
//   2. Dependency array — controls when the effect re-runs
//   3. Cleanup function — returned from useEffect (like a destructor)
//   4. AbortController — cancel in-flight requests on cleanup
//   5. Loading / error / data state pattern (the async state machine)
//
// BACKEND ANALOGY:
//   useEffect([deps]) ≈ a database trigger / event listener:
//     - runs when deps change
//     - cleanup = tearing down a connection or cancelling a job
//   The loading/error/data trio mirrors async middleware in any backend.
//
// IMPORTANT — React Strict Mode (dev only) runs effects TWICE deliberately.
// This catches missing cleanups. Your effect must be safe to re-run.
// ============================================================

import { useEffect, useState } from 'react';
import type { Candle } from '../../types';
import { fmt } from '../../types';

// Binance public REST API — no API key required for klines
const BINANCE_URL = 'https://api.binance.com/api/v3/klines';

// Binance returns each candle as a number[] array (index-based, not named):
// [openTime, open, high, low, close, volume, closeTime, ...]
type BinanceKlineRaw = [
    number, string, string, string, string, string,  // openTime, O, H, L, C, V
    number, string, number, string, string, string   // closeTime, quoteVol, ...
];

function parseCandle(raw: BinanceKlineRaw): Candle {
    return {
        openTime: raw[0],
        open: parseFloat(raw[1]),
        high: parseFloat(raw[2]),
        low: parseFloat(raw[3]),
        close: parseFloat(raw[4]),
        volume: parseFloat(raw[5]),
        closeTime: raw[6],
    };
}

// ------------------------------------------------------------------
// Async state machine — a clean pattern for any async operation.
// Model it as a discriminated union (like a Rust Result or Go error pattern).
// ------------------------------------------------------------------
type AsyncState<T> =
    | { status: 'idle' }
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'success'; data: T };

// ------------------------------------------------------------------
// CandleChart — fetches and displays OHLCV data
// ------------------------------------------------------------------
interface CandleTableProps {
    symbol: string;
    interval: string;
    limit: number;
}

function CandleTable({ symbol, interval, limit }: CandleTableProps) {
    const [state, setState] = useState<AsyncState<Candle[]>>({ status: 'idle' });

    // ------------------------------------------------------------------
    // useEffect(fn, deps):
    //   - fn runs after every render where deps changed
    //   - deps = [] → runs once after first render (like componentDidMount)
    //   - deps = [symbol, interval] → re-runs whenever symbol or interval changes
    //   - no deps array → runs after EVERY render (almost never what you want)
    // ------------------------------------------------------------------
    useEffect(() => {
        // AbortController = native browser API to cancel a fetch
        const controller = new AbortController();

        async function fetchCandles() {
            setState({ status: 'loading' });
            try {
                const url = `${BINANCE_URL}?symbol=${symbol}&interval=${interval}&limit=${limit}`;

                const res = await fetch(url, { signal: controller.signal });

                if (!res.ok) {
                    throw new Error(`Binance API error: ${res.status} ${res.statusText}`);
                }

                const raw: BinanceKlineRaw[] = await res.json() as BinanceKlineRaw[];
                const candles = raw.map(parseCandle);
                setState({ status: 'success', data: candles });

            } catch (err) {
                // AbortError is not a real error — it's the cleanup doing its job
                if (err instanceof DOMException && err.name === 'AbortError') return;
                setState({ status: 'error', message: err instanceof Error ? err.message : 'Unknown error' });
            }
        }

        void fetchCandles();

        // CLEANUP FUNCTION — returned from useEffect.
        // React calls this:
        //   (a) before re-running the effect (when deps change)
        //   (b) when the component unmounts
        // This cancels the in-flight request — critical for avoiding
        // "setState on unmounted component" warnings.
        return () => {
            controller.abort();
        };
    }, [symbol, interval, limit]); // re-fetch whenever these change

    // Render based on state — exhaustive switch over the discriminated union
    if (state.status === 'idle' || state.status === 'loading') {
        return <div className="loading">Fetching {symbol} {interval} candles…</div>;
    }
    if (state.status === 'error') {
        return <div className="error">Error: {state.message}</div>;
    }

    const candles = state.data;
    const last = candles[candles.length - 1];

    return (
        <div className="card">
            <div className="flex-between mb-16">
                <div className="flex">
                    <strong>{symbol}</strong>
                    <span className="muted">{interval}</span>
                </div>
                {last && (
                    <div>
                        <span style={{ fontSize: 18, fontWeight: 700 }}>{fmt.price(last.close)}</span>
                        <span
                            className={last.close >= last.open ? 'up' : 'down'}
                            style={{ marginLeft: 8 }}
                        >
                            {last.close >= last.open ? '▲' : '▼'}
                            {Math.abs(((last.close - last.open) / last.open) * 100).toFixed(2)}%
                        </span>
                    </div>
                )}
            </div>
            <table>
                <thead>
                    <tr><th>Time</th><th>Open</th><th>High</th><th>Low</th><th>Close</th><th>Volume</th></tr>
                </thead>
                <tbody>
                    {candles.slice(-10).map(c => (
                        <tr key={c.openTime}>
                            <td className="muted">{fmt.date(c.openTime)}</td>
                            <td>{fmt.price(c.open)}</td>
                            <td className="up">{fmt.price(c.high)}</td>
                            <td className="down">{fmt.price(c.low)}</td>
                            <td className={c.close >= c.open ? 'up' : 'down'}>{fmt.price(c.close)}</td>
                            <td className="muted">{fmt.vol(c.volume)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

// ------------------------------------------------------------------
// Lab page — parent controls symbol & interval via useState
// Changing them triggers a new fetch (deps change → effect re-runs)
// ------------------------------------------------------------------
const SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT'] as const;
const INTERVALS = ['1m', '5m', '15m', '1h', '4h', '1d'] as const;

export default function Lab03Effects() {
    const [symbol, setSymbol] = useState<string>('BTCUSDT');
    const [interval, setInterval] = useState<string>('1m');

    return (
        <div>
            <h2>Lab 1.3 — useEffect &amp; Data Fetching</h2>
            <p className="lab-description">
                useEffect bridges the declarative React world to the imperative outside world
                (network, timers, DOM). The cleanup function is your destructor — always cancel
                in-flight requests to avoid race conditions.
            </p>

            {/* Controls — changing these updates deps → re-triggers the effect */}
            <div className="card mb-16">
                <div className="flex">
                    <div>
                        <label>Symbol</label>
                        <select value={symbol} onChange={e => setSymbol(e.target.value)}>
                            {SYMBOLS.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>
                    <div>
                        <label>Interval</label>
                        <select value={interval} onChange={e => setInterval(e.target.value)}>
                            {INTERVALS.map(i => <option key={i} value={i}>{i}</option>)}
                        </select>
                    </div>
                </div>
            </div>

            {/*
       * KEY: when symbol or interval changes, React destroys the old CandleTable
       * and mounts a new one (because key changes). This is the "key trick" for
       * resetting component state declaratively instead of manually.
       * Alternatively we could pass them as props and let the effect deps handle it
       * (which is what CandleTable above actually does — try removing `key` and see
       * what happens).
       */}
            <CandleTable key={`${symbol}-${interval}`} symbol={symbol} interval={interval} limit={20} />
        </div>
    );
}
