// ============================================================
// LAB 1.1 — Function Components & Typed Props
// ============================================================
//
// KEY CONCEPTS:
//   1. Function component = plain function that returns JSX
//   2. Props = function arguments (always typed with an interface)
//   3. JSX is NOT HTML — it compiles to React.createElement() calls
//   4. Composition: small components assembled into bigger ones
//
// BACKEND ANALOGY:
//   Component = a rendering function (like a template or serializer)
//   Props      = the data/config injected into that function
//   Composition = method delegation / decorator pattern
// ============================================================

import type { Candle, Instrument } from '../../types';
import { fmt } from '../../types';

// ------------------------------------------------------------------
// 1. The simplest possible component: no props, just returns JSX
// ------------------------------------------------------------------
function AppHeader() {
    // JSX looks like HTML but compiles to:
    //   React.createElement('header', { className: 'flex-between card mb-16' }, ...)
    return (
        <header className="flex-between card mb-16">
            <span style={{ color: '#58a6ff', fontWeight: 700 }}>react-lab</span>
            <span className="muted">Lab 1.1 — Components &amp; Props</span>
        </header>
    );
}

// ------------------------------------------------------------------
// 2. Component with typed props
//    Interface defines the "contract" — like a typed function signature
// ------------------------------------------------------------------
interface PriceTagProps {
    price: number;
    change24h: number;
}

function PriceTag({ price, change24h }: PriceTagProps) {
    //  Destructuring in the parameter = common React pattern
    //  change24h > 0 → green (.up), otherwise red (.down)
    const colorClass = change24h >= 0 ? 'up' : 'down';
    return (
        <div>
            <div style={{ fontSize: 20, fontWeight: 700 }}>{fmt.price(price)}</div>
            <div className={colorClass}>{fmt.pct(change24h)}</div>
        </div>
    );
}

// ------------------------------------------------------------------
// 3. Component with optional props (? = optional, with default)
// ------------------------------------------------------------------
interface InstrumentCardProps {
    instrument: Instrument;
    isSelected?: boolean;      // optional — defaults to false
    onSelect?: () => void;     // optional callback prop (function as data)
}

function InstrumentCard({ instrument, isSelected = false, onSelect }: InstrumentCardProps) {
    // Note: className (not class) — JSX uses camelCase for HTML attributes
    return (
        <div
            className="card"
            style={{ cursor: onSelect ? 'pointer' : 'default', borderColor: isSelected ? '#58a6ff' : '' }}
            onClick={onSelect}   // JSX event = camelCase, pass a function reference (not a call!)
        >
            <div className="flex-between mb-8">
                <strong>{instrument.symbol}</strong>
                <span className="muted" style={{ fontSize: 11 }}>
                    {instrument.baseAsset}/{instrument.quoteAsset}
                </span>
            </div>
            {/* Composition: PriceTag is a child component */}
            <PriceTag price={instrument.price} change24h={instrument.change24h} />
            <div className="muted" style={{ marginTop: 8, fontSize: 11 }}>
                Vol: {fmt.vol(instrument.volume24h)}
            </div>
        </div>
    );
}

// ------------------------------------------------------------------
// 4. Component that renders a list of items
//    "children" is a special React prop — anything between opening/closing tags
// ------------------------------------------------------------------
interface SectionProps {
    title: string;
    children: React.ReactNode;   // ReactNode = anything renderable: JSX, string, array, null
}

function Section({ title, children }: SectionProps) {
    return (
        <div className="section">
            <h3>{title}</h3>
            {children}
        </div>
    );
}

// ------------------------------------------------------------------
// 5. A table row component — fine-grained composition
// ------------------------------------------------------------------
interface CandleRowProps {
    candle: Candle;
    previousClose?: number;    // to determine if price moved up or down
}

function CandleRow({ candle, previousClose }: CandleRowProps) {
    const direction = previousClose !== undefined
        ? candle.close >= previousClose ? 'up' : 'down'
        : candle.close >= candle.open ? 'up' : 'down';

    return (
        <tr>
            <td className="muted">{fmt.date(candle.openTime)}</td>
            <td>{fmt.price(candle.open)}</td>
            <td className="up">{fmt.price(candle.high)}</td>
            <td className="down">{fmt.price(candle.low)}</td>
            <td className={direction}>{fmt.price(candle.close)}</td>
            <td className="muted">{fmt.vol(candle.volume)}</td>
        </tr>
    );
}

// ------------------------------------------------------------------
// 6. Composing everything into the lab page
// ------------------------------------------------------------------

// Sample data — in a real app this comes from props or server state
const SAMPLE_INSTRUMENTS: Instrument[] = [
    { symbol: 'BTCUSDT', baseAsset: 'BTC', quoteAsset: 'USDT', price: 67420.5, change24h: 2.34, volume24h: 1_320_000_000 },
    { symbol: 'ETHUSDT', baseAsset: 'ETH', quoteAsset: 'USDT', price: 3180.25, change24h: -1.12, volume24h: 840_000_000 },
    { symbol: 'SOLUSDT', baseAsset: 'SOL', quoteAsset: 'USDT', price: 182.4, change24h: 5.78, volume24h: 210_000_000 },
];

const SAMPLE_CANDLES: Candle[] = [
    { openTime: Date.now() - 300_000, open: 67100, high: 67500, low: 67050, close: 67420, volume: 125.3, closeTime: Date.now() - 240_000 },
    { openTime: Date.now() - 240_000, open: 67420, high: 67620, low: 67300, close: 67380, volume: 98.7, closeTime: Date.now() - 180_000 },
    { openTime: Date.now() - 180_000, open: 67380, high: 67800, low: 67360, close: 67710, volume: 156.2, closeTime: Date.now() - 120_000 },
    { openTime: Date.now() - 120_000, open: 67710, high: 67850, low: 67600, close: 67650, volume: 82.1, closeTime: Date.now() - 60_000 },
    { openTime: Date.now() - 60_000, open: 67650, high: 67950, low: 67620, close: 67900, volume: 201.5, closeTime: Date.now() },
];

export default function Lab01Components() {
    return (
        <div>
            <h2>Lab 1.1 — Function Components &amp; Typed Props</h2>
            <p className="lab-description">
                Core mental model: a component is a pure function from props → JSX.
                Props flow DOWN (parent → child). Events flow UP (child calls parent callback).
            </p>

            <AppHeader />

            <Section title="Instrument Cards — composition + optional props">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
                    {/* Each card is independent; isSelected/onSelect are optional */}
                    <InstrumentCard instrument={SAMPLE_INSTRUMENTS[0]!} isSelected />
                    <InstrumentCard instrument={SAMPLE_INSTRUMENTS[1]!} />
                    <InstrumentCard instrument={SAMPLE_INSTRUMENTS[2]!} />
                </div>
            </Section>

            <Section title="Candle Table — fine-grained row components">
                <div className="card">
                    <table>
                        <thead>
                            <tr>
                                <th>Time</th><th>Open</th><th>High</th><th>Low</th><th>Close</th><th>Volume</th>
                            </tr>
                        </thead>
                        <tbody>
                            {/*
               * Rendering a list: .map() returns an array of JSX elements.
               * Each element needs a unique stable `key` prop.
               * Key is internal to React (never passed to your component as a prop).
               * Lab 1.4 digs deeper into why keys matter.
               */}
                            {SAMPLE_CANDLES.map((candle, i) => (
                                <CandleRow
                                    key={candle.openTime}
                                    candle={candle}
                                    previousClose={i > 0 ? SAMPLE_CANDLES[i - 1]?.close : undefined}
                                />
                            ))}
                        </tbody>
                    </table>
                </div>
            </Section>
        </div>
    );
}
