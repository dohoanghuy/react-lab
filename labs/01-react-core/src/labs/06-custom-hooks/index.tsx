// ============================================================
// LAB 1.6 — Custom Hooks
// ============================================================
//
// KEY CONCEPTS:
//   1. Custom hooks = plain functions that START with "use" and call other hooks
//   2. Extract logic, not JSX (hooks return data/callbacks, not components)
//   3. Composability: hooks can call other custom hooks
//   4. Testing: custom hooks are unit-testable in isolation
//
// BUILT IN THIS LAB:
//   - useWebSocket(url) — real-time Binance price stream
//   - usePrevious(value) — track previous render value
//   - useInterval(fn, ms) — safe setInterval with cleanup
//   - useLocalStorage(key, initial) — persisted state
//
// BACKEND ANALOGY:
//   Custom hook ≈ a service/repository class, but as a function
//   that shares its lifecycle with the component that uses it.
//   The "rules of hooks" (no conditionals, top-level only) ensure
//   React can track the call order between renders.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react';
import { fmt } from '../../types';

// ============================================================
// HOOK 1: usePrevious
// Stores the value from the previous render.
// Useful for detecting direction of change.
// ============================================================
function usePrevious<T>(value: T): T | undefined {
    const ref = useRef<T | undefined>(undefined);

    useEffect(() => {
        ref.current = value;
    }); // no deps → runs after every render, updates ref AFTER component sees it

    return ref.current;
}

// ============================================================
// HOOK 2: useInterval
// Safe wrapper around setInterval with automatic cleanup.
// Based on Dan Abramov's classic pattern.
// ============================================================
function useInterval(callback: () => void, delay: number | null) {
    const savedCallback = useRef(callback);

    // Keep ref up to date (avoids stale closure in setInterval)
    useEffect(() => {
        savedCallback.current = callback;
    }, [callback]);

    useEffect(() => {
        if (delay === null) return;  // null delay = paused
        const id = setInterval(() => savedCallback.current(), delay);
        return () => clearInterval(id);
    }, [delay]);
}

// ============================================================
// HOOK 3: useLocalStorage
// Persists state to localStorage. Stays in sync across renders.
// ============================================================
function useLocalStorage<T>(key: string, initial: T): [T, (value: T) => void] {
    const [value, setValue] = useState<T>(() => {
        // useState lazy initializer — runs only once on mount
        try {
            const stored = localStorage.getItem(key);
            return stored !== null ? (JSON.parse(stored) as T) : initial;
        } catch {
            return initial;
        }
    });

    const setAndStore = useCallback((newValue: T) => {
        setValue(newValue);
        try {
            localStorage.setItem(key, JSON.stringify(newValue));
        } catch {
            // Silently handle storage quota exceeded etc.
        }
    }, [key]);

    return [value, setAndStore];
}

// ============================================================
// HOOK 4: useWebSocket
// Connects to Binance WebSocket stream for live price ticks.
// Encapsulates connect/reconnect/cleanup logic.
//
// Binance stream URL format:
//   wss://stream.binance.com:9443/ws/{symbol}@trade
// Each message: { p: "price", q: "quantity", T: timestamp, m: isBuyerMaker }
// ============================================================
interface TradeEvent {
    price: number;
    quantity: number;
    timestamp: number;
    isBuyerMaker: boolean;  // true = sell, false = buy
}

type WsStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

interface UseWebSocketReturn {
    lastTrade: TradeEvent | null;
    status: WsStatus;
    tradeCount: number;
}

function useWebSocket(symbol: string, enabled: boolean): UseWebSocketReturn {
    const [lastTrade, setLastTrade] = useState<TradeEvent | null>(null);
    const [status, setStatus] = useState<WsStatus>('disconnected');
    const [tradeCount, setTradeCount] = useState(0);
    const wsRef = useRef<WebSocket | null>(null);

    useEffect(() => {
        if (!enabled) {
            setStatus('disconnected');
            return;
        }

        setStatus('connecting');
        const url = `wss://stream.binance.com:9443/ws/${symbol.toLowerCase()}@trade`;
        const ws = new WebSocket(url);
        wsRef.current = ws;

        ws.onopen = () => setStatus('connected');

        ws.onmessage = (event: MessageEvent<string>) => {
            // Type assertion needed — WebSocket messages are always strings
            const raw = JSON.parse(event.data) as {
                p: string; q: string; T: number; m: boolean;
            };
            setLastTrade({
                price: parseFloat(raw.p),
                quantity: parseFloat(raw.q),
                timestamp: raw.T,
                isBuyerMaker: raw.m,
            });
            setTradeCount(c => c + 1);
        };

        ws.onerror = () => setStatus('error');
        ws.onclose = () => setStatus('disconnected');

        // Cleanup: close socket when symbol changes or component unmounts
        return () => {
            ws.close();
        };
    }, [symbol, enabled]);

    return { lastTrade, status, tradeCount };
}

// ------------------------------------------------------------------
// UI Components that USE the custom hooks
// ------------------------------------------------------------------

function WsStatusBadge({ status }: { status: WsStatus }) {
    const colors: Record<WsStatus, string> = {
        connected: '#3fb950',
        connecting: '#e3b341',
        disconnected: '#6e7681',
        error: '#f85149',
    };
    return (
        <span style={{ color: colors[status], fontSize: 11 }}>
            ● {status}
        </span>
    );
}

function LiveTicker({ symbol }: { symbol: string }) {
    const [enabled, setEnabled] = useState(false);
    const { lastTrade, status, tradeCount } = useWebSocket(symbol, enabled);
    const prevPrice = usePrevious(lastTrade?.price);

    const direction = lastTrade && prevPrice !== undefined
        ? lastTrade.price > prevPrice ? 'up'
            : lastTrade.price < prevPrice ? 'down' : ''
        : '';

    return (
        <div className="card">
            <div className="flex-between mb-8">
                <div className="flex">
                    <strong>{symbol}</strong>
                    <WsStatusBadge status={status} />
                </div>
                <button
                    className={`btn ${enabled ? 'btn-sell' : 'btn-buy'}`}
                    style={{ padding: '4px 12px', fontSize: 11 }}
                    onClick={() => setEnabled(e => !e)}
                >
                    {enabled ? 'Disconnect' : 'Connect'}
                </button>
            </div>

            {lastTrade ? (
                <div>
                    <div className={direction} style={{ fontSize: 22, fontWeight: 700 }}>
                        {fmt.price(lastTrade.price)}
                        {direction && <span style={{ fontSize: 14, marginLeft: 6 }}>{direction === 'up' ? '▲' : '▼'}</span>}
                    </div>
                    <div className="flex" style={{ marginTop: 8, fontSize: 11 }}>
                        <span className="muted">Qty: {lastTrade.quantity}</span>
                        <span className={lastTrade.isBuyerMaker ? 'down' : 'up'}>
                            {lastTrade.isBuyerMaker ? 'SELL' : 'BUY'}
                        </span>
                        <span className="muted">{fmt.date(lastTrade.timestamp)}</span>
                    </div>
                    <div className="muted" style={{ fontSize: 11 }}>Trades received: {tradeCount}</div>
                </div>
            ) : (
                <div className="muted">{enabled ? 'Waiting for first trade…' : 'Connect to start streaming'}</div>
            )}
        </div>
    );
}

function IntervalDemo() {
    const [count, setCount] = useState(0);
    const [running, setRunning] = useState(false);
    const [speed, setSpeed] = useLocalStorage('interval-speed', 1000);

    // useInterval with null = paused; number = active
    useInterval(() => setCount(c => c + 1), running ? speed : null);

    return (
        <div className="card">
            <h3>useInterval + useLocalStorage</h3>
            <p className="muted" style={{ fontSize: 12, marginBottom: 12 }}>
                Speed is persisted in localStorage — try changing it and refreshing.
            </p>
            <div className="flex mb-8">
                <span style={{ fontSize: 24, fontWeight: 700 }}>{count}</span>
                <button className="btn btn-ghost" onClick={() => setRunning(r => !r)}>
                    {running ? 'Pause' : 'Start'}
                </button>
                <button className="btn btn-ghost" onClick={() => setCount(0)}>Reset</button>
            </div>
            <div className="flex">
                <label>Interval (ms):</label>
                <input
                    type="range" min={100} max={2000} step={100} value={speed}
                    onChange={e => setSpeed(Number(e.target.value))}
                    style={{ width: 120 }}
                />
                <span className="muted">{speed}ms</span>
            </div>
        </div>
    );
}

// ------------------------------------------------------------------
// Lab page
// ------------------------------------------------------------------
const SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'] as const;

export default function Lab06CustomHooks() {
    return (
        <div>
            <h2>Lab 1.6 — Custom Hooks</h2>
            <p className="lab-description">
                Custom hooks extract stateful logic from components. They're plain functions starting with "use".
                The rule: a hook must be called at the top level, unconditionally — so React can track call order.
            </p>

            <div className="section">
                <h3>useWebSocket — real-time Binance trade stream</h3>
                <p className="muted" style={{ fontSize: 12, marginBottom: 12 }}>
                    Each ticker manages its own WebSocket connection independently.
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
                    {SYMBOLS.map(s => <LiveTicker key={s} symbol={s} />)}
                </div>
            </div>

            <div className="section">
                <IntervalDemo />
            </div>
        </div>
    );
}
