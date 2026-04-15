// ============================================================
// LAB 1.5 — useRef, useMemo & useCallback
// ============================================================
//
// KEY CONCEPTS:
//   1. useMemo  — memoize expensive computations
//   2. useCallback — stable function references between renders
//   3. useRef   — mutable container that does NOT trigger re-renders
//      Also: DOM refs (access the actual DOM node)
//   4. React.memo — prevent child re-renders when props didn't change
//
// WHEN TO USE THESE:
//   - useMemo: computation is genuinely expensive (>1ms), and dep changes
//     are less frequent than renders
//   - useCallback: a function is passed as a prop to a memoized child
//     OR is in a useEffect dependency array
//   - useRef: you need a value that persists across renders but shouldn't
//     cause re-renders when it changes (timers, previous values, DOM refs)
//
// BACKEND ANALOGY:
//   useMemo    = in-process caching / memoisation
//   useCallback = ensuring a stable function pointer (pointer equality)
//   useRef     = a mutable cell on the heap (like an AtomicRef in Java)
// ============================================================

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Candle } from '../../types';
import { fmt } from '../../types';

// ------------------------------------------------------------------
// 1. useMemo — expensive portfolio analytics
// ------------------------------------------------------------------

interface TradeStats {
    totalVolume: number;
    avgClose: number;
    maxHigh: number;
    minLow: number;
    volatility: number;  // simple std-dev of close prices
    winRate: number;     // % of green candles
}

function computeStats(candles: Candle[]): TradeStats {
    if (candles.length === 0) {
        return { totalVolume: 0, avgClose: 0, maxHigh: 0, minLow: Infinity, volatility: 0, winRate: 0 };
    }
    console.log('⚙️  [useMemo] computing stats — runs only when candles changes');

    const closes = candles.map(c => c.close);
    const avgClose = closes.reduce((a, b) => a + b, 0) / closes.length;
    const variance = closes.reduce((acc, c) => acc + (c - avgClose) ** 2, 0) / closes.length;

    return {
        totalVolume: candles.reduce((s, c) => s + c.volume, 0),
        avgClose,
        maxHigh: Math.max(...candles.map(c => c.high)),
        minLow: Math.min(...candles.map(c => c.low)),
        volatility: Math.sqrt(variance),
        winRate: (candles.filter(c => c.close >= c.open).length / candles.length) * 100,
    };
}

// ------------------------------------------------------------------
// 2. React.memo — prevents re-render when parent renders but props didn't change
//    Without memo: StatsPanel re-renders every time the parent renders
//    With    memo: only re-renders when `stats` reference changes
// ------------------------------------------------------------------
const StatsPanel = memo(function StatsPanel({ stats }: { stats: TradeStats }) {
    console.log('📊 [memo] StatsPanel render');
    return (
        <div className="card">
            <h3>Portfolio Stats <span className="muted" style={{ fontWeight: 400 }}>(memoized)</span></h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginTop: 8 }}>
                {[
                    ['Total Volume', fmt.vol(stats.totalVolume)],
                    ['Avg Close', fmt.price(stats.avgClose)],
                    ['Max High', fmt.price(stats.maxHigh)],
                    ['Min Low', fmt.price(stats.minLow)],
                    ['Volatility', fmt.price(stats.volatility)],
                    ['Win Rate', `${stats.winRate.toFixed(1)}%`],
                ].map(([label, value]) => (
                    <div key={label}>
                        <div className="muted" style={{ fontSize: 11 }}>{label}</div>
                        <div style={{ fontWeight: 600 }}>{value}</div>
                    </div>
                ))}
            </div>
        </div>
    );
});

// ------------------------------------------------------------------
// 3. useCallback — stable alert handler passed to memoized child
//    Without useCallback: new function reference each render
//    → memo() on AlertPanel would be bypassed (props changed!)
// ------------------------------------------------------------------
const AlertPanel = memo(function AlertPanel({ onDismiss }: { onDismiss: () => void }) {
    console.log('🔔 [memo] AlertPanel render');
    return (
        <div className="card" style={{ borderColor: '#e3b341' }}>
            <div className="flex-between">
                <span style={{ color: '#e3b341' }}>⚠ Price alert: BTC above 67,000</span>
                <button className="btn btn-ghost" style={{ padding: '2px 8px', fontSize: 11 }} onClick={onDismiss}>
                    Dismiss
                </button>
            </div>
        </div>
    );
});

// ------------------------------------------------------------------
// 4. useRef — two use cases shown side-by-side
//   A. DOM ref: attach to a DOM element
//   B. Mutable ref: store previous value without causing re-render
// ------------------------------------------------------------------
function PriceWithRef({ price, symbol }: { price: number; symbol: string }) {
    // Case A: DOM ref — ref.current points to the <div> DOM node
    const boxRef = useRef<HTMLDivElement>(null);

    // Case B: Mutable ref — stores previous price, doesn't cause re-render
    const prevPriceRef = useRef<number>(price);

    // Update prevPriceRef in an effect — happens AFTER render
    useEffect(() => {
        prevPriceRef.current = price;
    });

    const prevPrice = prevPriceRef.current;
    const direction = price > prevPrice ? 'up' : price < prevPrice ? 'down' : '';

    // Flash the box border on price change (direct DOM manipulation via ref)
    useEffect(() => {
        const el = boxRef.current;
        if (!el || !direction) return;
        el.style.borderColor = direction === 'up' ? '#3fb950' : '#f85149';
        const timer = setTimeout(() => { el.style.borderColor = ''; }, 600);
        return () => clearTimeout(timer);
    }, [price, direction]);

    return (
        <div ref={boxRef} className="card" style={{ transition: 'border-color 0.3s' }}>
            <div className="flex-between">
                <span>{symbol}</span>
                <span style={{ fontSize: 18, fontWeight: 700 }}>{fmt.price(price)}</span>
            </div>
            <div className="muted" style={{ fontSize: 11, marginTop: 4 }}>
                Previous: {fmt.price(prevPrice)} | Change: <span className={direction}>{fmt.price(price - prevPrice)}</span>
            </div>
        </div>
    );
}

// ------------------------------------------------------------------
// Generate fake candle data that grows over time
// ------------------------------------------------------------------
function generateCandles(count: number): Candle[] {
    return Array.from({ length: count }, (_, i) => {
        const base = 67000 + Math.sin(i * 0.3) * 500;
        const open = base + (Math.random() - 0.5) * 200;
        const close = open + (Math.random() - 0.5) * 300;
        return {
            openTime: Date.now() - (count - i) * 60_000,
            open, close,
            high: Math.max(open, close) + Math.random() * 100,
            low: Math.min(open, close) - Math.random() * 100,
            volume: 50 + Math.random() * 200,
            closeTime: Date.now() - (count - i - 1) * 60_000,
        };
    });
}

// ------------------------------------------------------------------
// Lab page
// ------------------------------------------------------------------
export default function Lab05Performance() {
    const [candleCount, setCandleCount] = useState(50);
    const [price, setPrice] = useState(67420);
    const [showAlert, setShowAlert] = useState(true);
    const [unrelatedCounter, setUnrelatedCounter] = useState(0);

    // Generate candles — memoized on candleCount
    const candles = useMemo(() => generateCandles(candleCount), [candleCount]);

    // Stats — memoized on candles. Does NOT re-run when price/counter changes.
    const stats = useMemo(() => computeStats(candles), [candles]);

    // useCallback — stable reference for AlertPanel.
    // Without this: new function each render → AlertPanel always re-renders.
    const handleDismiss = useCallback(() => setShowAlert(false), []);

    function randomPrice() {
        setPrice(p => +(p + (Math.random() - 0.5) * 200).toFixed(2));
    }

    return (
        <div>
            <h2>Lab 1.5 — useMemo, useCallback &amp; useRef</h2>
            <p className="lab-description">
                Open the browser console to see which components actually re-render.
                <strong> Clicking "Re-render parent" should NOT re-render StatsPanel or AlertPanel</strong> — that's
                memo + useCallback working. Changing candle count WILL re-run computeStats.
            </p>

            {/* Controls */}
            <div className="card mb-16">
                <div className="flex">
                    <div>
                        <label>Candle count (triggers stats recompute)</label>
                        <input type="range" min={10} max={500} value={candleCount}
                            onChange={e => setCandleCount(Number(e.target.value))}
                            style={{ width: 140 }}
                        />
                        <span className="muted" style={{ marginLeft: 8 }}>{candleCount}</span>
                    </div>
                    <button className="btn btn-ghost" onClick={randomPrice}>
                        Update Price (useRef demo)
                    </button>
                    <button className="btn btn-ghost" onClick={() => setUnrelatedCounter(c => c + 1)}>
                        Re-render parent ({unrelatedCounter})
                    </button>
                </div>
            </div>

            <div className="section">
                <PriceWithRef price={price} symbol="BTCUSDT" />
            </div>

            {showAlert && (
                <div className="section">
                    <AlertPanel onDismiss={handleDismiss} />
                </div>
            )}

            <div className="section">
                {/* stats object only changes identity when candles changes */}
                <StatsPanel stats={stats} />
            </div>
        </div>
    );
}
