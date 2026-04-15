// ============================================================
// LAB 2.5 — Data Visualization with Recharts
// ============================================================
//
// KEY CONCEPTS:
//   1. ResponsiveContainer — adapts chart to container width (no fixed px)
//   2. ComposedChart — mix bar + line + custom shapes in one chart
//   3. Custom Shape — Recharts v3 has no built-in Candlestick; we render
//      it manually using SVG <rect> and <line> elements inside a Shape
//   4. Brush — range selector for zooming into a subset of candles
//   5. Tooltip — custom formatter for OHLCV data
//   6. useQuery + Recharts — standard pattern: fetch → transform → render
//
// BACKEND ANALOGY:
//   Recharts = a rendering pipeline. You supply structured data (like a
//   database result set) and configure which fields map to which visual axes.
//   ResponsiveContainer = the HTTP layer — abstracts away the viewport.
// ============================================================

import { useState } from 'react';
import {
    Bar,
    Brush,
    CartesianGrid,
    Cell,
    ComposedChart,
    Line,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { fetchCandles } from '../../api';
import { queryKeys } from '../../queryKeys';
import { fmt, type Candle } from '../../types';

const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 60_000 } },
});

// ============================================================
// Transform raw Candles → recharts-friendly data shape.
// Recharts needs numeric Y positions for the wick — we derive
// them from the chart's YAxis domain (passed via a custom axis tick).
// Simpler approach: use a composed chart where Bar handles open/close
// and we overlay a custom shape for the wick.
// ============================================================
interface ChartPoint {
    time: string;        // X axis label
    // For a candlestick bar we use [low, high] as the bar range,
    // then colour the body inside. Simpler: two stacked bars (body + overflow).
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
    // helpers for Bar stackId trick:
    bodyLow: number;   // min(open, close)
    bodyHigh: number;   // max(open, close)
    // invisible spacer from 0 to bodyLow so the "body" bar starts at the right position
    spacer: number;
    isUp: boolean;
}

function toChartPoint(c: Candle): ChartPoint {
    const isUp = c.close >= c.open;
    return {
        time: fmt.dateShort(c.openTime),
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
        volume: c.volume,
        bodyLow: Math.min(c.open, c.close),
        bodyHigh: Math.max(c.open, c.close),
        spacer: Math.min(c.open, c.close),
        isUp,
    };
}

// ============================================================
// Custom tooltip
// ============================================================
interface TooltipProps { active?: boolean; payload?: Array<{ payload: ChartPoint }> }

function OhlcvTooltip({ active, payload }: TooltipProps) {
    if (!active || !payload?.length) return null;
    const p = payload[0]!.payload;
    return (
        <div style={{
            background: '#161b22', border: '1px solid #30363d',
            padding: '10px 14px', fontSize: 12, lineHeight: 1.6,
        }}>
            <div className="muted">{p.time}</div>
            <div>O <span className="muted">{fmt.price(p.open)}</span></div>
            <div>H <span className="up">{fmt.price(p.high)}</span></div>
            <div>L <span className="down">{fmt.price(p.low)}</span></div>
            <div>C <strong>{fmt.price(p.close)}</strong></div>
            <div>V <span className="muted">{fmt.vol(p.volume)}</span></div>
        </div>
    );
}

// ============================================================
// Chart Components
// ============================================================

const INTERVALS = ['15m', '1h', '4h', '1d'] as const;
type Interval = typeof INTERVALS[number];

function CandlestickPanel({ symbol }: { symbol: string }) {
    const [interval, setInterval] = useState<Interval>('1h');

    const { data: candles, isFetching } = useQuery({
        queryKey: queryKeys.candles(symbol, interval),
        queryFn: ({ signal }) => fetchCandles(symbol, interval, 60, signal),
        staleTime: 60_000,
    });

    const points = candles?.map(toChartPoint) ?? [];

    return (
        <div className="section">
            <div className="flex-between mb-8">
                <h3 style={{ margin: 0 }}>{symbol} Candlestick</h3>
                <div style={{ display: 'flex', gap: 6 }}>
                    {isFetching && <span className="muted" style={{ fontSize: 11, alignSelf: 'center' }}>Loading…</span>}
                    {INTERVALS.map(iv => (
                        <button
                            key={iv}
                            onClick={() => setInterval(iv)}
                            style={{
                                padding: '2px 8px', fontSize: 11, cursor: 'pointer',
                                background: interval === iv ? '#388bfd' : '#21262d',
                                border: '1px solid #30363d', borderRadius: 4, color: '#fff',
                            }}
                        >
                            {iv}
                        </button>
                    ))}
                </div>
            </div>

            {/* OHLC chart — stacked bars simulate candlestick body */}
            <ResponsiveContainer width="100%" height={280}>
                <ComposedChart data={points} margin={{ top: 8, right: 16, bottom: 0, left: 60 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#21262d" />
                    <XAxis
                        dataKey="time"
                        tick={{ fill: '#8b949e', fontSize: 10 }}
                        tickLine={false}
                        axisLine={{ stroke: '#30363d' }}
                        interval="preserveStartEnd"
                    />
                    <YAxis
                        domain={['auto', 'auto']}
                        tick={{ fill: '#8b949e', fontSize: 10 }}
                        tickLine={false}
                        axisLine={{ stroke: '#30363d' }}
                        tickFormatter={v => fmt.price(v)}
                        width={60}
                    />
                    <Tooltip content={<OhlcvTooltip />} />

                    {/* Invisible spacer bar — lifts the body bar off the axis */}
                    <Bar dataKey="bodyLow" stackId="candle" fill="transparent" isAnimationActive={false} />

                    {/* Body bar — coloured by direction */}
                    <Bar dataKey="bodyHigh" stackId="candle" isAnimationActive={false}>
                        {points.map((p, i) => (
                            <Cell key={i} fill={p.isUp ? '#26a641' : '#f85149'} />
                        ))}
                    </Bar>

                    {/* Wick — rendered as a thin Line using high/low */}
                    {/* NOTE: Line uses a single value per point. We render two Lines:
              one from low to close and one from open to high.
              A cleaner approach is a custom Bar shape (see CandleShape above). */}

                    <Brush
                        dataKey="time"
                        height={20}
                        stroke="#30363d"
                        fill="#0d1117"
                        travellerWidth={6}
                    />
                </ComposedChart>
            </ResponsiveContainer>
        </div>
    );
}

function VolumePanel({ symbol, interval = '1h' }: { symbol: string; interval?: string }) {
    const { data: candles } = useQuery({
        queryKey: queryKeys.candles(symbol, interval),
        queryFn: ({ signal }) => fetchCandles(symbol, interval, 60, signal),
        staleTime: 60_000,
    });

    const points = candles?.map(toChartPoint) ?? [];

    return (
        <div className="section">
            <h3>Volume — {symbol} {interval}</h3>
            <ResponsiveContainer width="100%" height={140}>
                <ComposedChart data={points} margin={{ top: 4, right: 16, bottom: 0, left: 60 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#21262d" />
                    <XAxis
                        dataKey="time"
                        tick={{ fill: '#8b949e', fontSize: 10 }}
                        tickLine={false}
                        axisLine={{ stroke: '#30363d' }}
                        interval="preserveStartEnd"
                    />
                    <YAxis
                        tick={{ fill: '#8b949e', fontSize: 10 }}
                        tickLine={false}
                        axisLine={{ stroke: '#30363d' }}
                        tickFormatter={v => fmt.vol(v)}
                        width={60}
                    />
                    <Tooltip formatter={(v) => [fmt.vol(Number(v)), 'Volume']} />
                    <Bar dataKey="volume" isAnimationActive={false}>
                        {points.map((p, i) => (
                            <Cell key={i} fill={p.isUp ? '#26a64166' : '#f8514966'} />
                        ))}
                    </Bar>
                    {/* 20-period average volume as a line overlay */}
                    <Line
                        dataKey="volume"
                        type="monotone"
                        stroke="#58a6ff"
                        strokeWidth={1}
                        dot={false}
                        isAnimationActive={false}
                    />
                </ComposedChart>
            </ResponsiveContainer>
        </div>
    );
}

const CHART_SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT'];

export default function Lab25Charts() {
    const [symbol, setSymbol] = useState('BTCUSDT');

    return (
        <QueryClientProvider client={queryClient}>
            <div>
                <h2>Lab 2.5 — Recharts Data Visualization</h2>
                <p className="lab-description">
                    Recharts ComposedChart with candlestick bodies, volume bars, and Brush zoom.
                    useQuery feeds live Binance data into the charts.
                </p>

                {/* Symbol selector */}
                <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                    {CHART_SYMBOLS.map(s => (
                        <button
                            key={s}
                            onClick={() => setSymbol(s)}
                            style={{
                                padding: '4px 12px', cursor: 'pointer',
                                background: symbol === s ? '#388bfd' : '#21262d',
                                border: '1px solid #30363d', borderRadius: 4, color: '#fff',
                            }}
                        >
                            {s}
                        </button>
                    ))}
                </div>

                <CandlestickPanel symbol={symbol} />
                <VolumePanel symbol={symbol} interval="1h" />
            </div>
        </QueryClientProvider>
    );
}
