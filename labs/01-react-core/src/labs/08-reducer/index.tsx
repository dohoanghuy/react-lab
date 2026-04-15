// ============================================================
// LAB 1.8 — useReducer: Order Book State Machine
// ============================================================
//
// KEY CONCEPTS:
//   1. useReducer(reducer, initialState) — useState's powerful sibling
//   2. Action + reducer pattern — same as Redux, Flux, event sourcing
//   3. Discriminated union actions — type-safe event handling
//   4. When useReducer > useState:
//      - Multiple related state fields
//      - Next state depends on previous state in complex ways
//      - Operations map to named business events
//
// BACKEND ANALOGY:
//   useReducer = an event-sourced aggregate / state machine.
//   action     = a domain event (OrderPlaced, OrderCancelled)
//   reducer    = the apply() method on an aggregate root
//   dispatch   = publishing an event
//   State transitions are deterministic and pure (no side effects in reducer).
// ============================================================

import { useReducer, useState, useEffect, useRef } from 'react';
import { fmt } from '../../types';

// ============================================================
// DOMAIN MODEL
// ============================================================

interface OrderBookEntry {
    price: number;
    quantity: number;
    total: number;
    depth: number;    // 0-1, used for depth bar width
}

interface OrderBookState {
    bids: OrderBookEntry[];   // buy orders — sorted high to low
    asks: OrderBookEntry[];   // sell orders — sorted low to high
    lastUpdateId: number;
    spread: number;
    spreadPct: number;
}

// ============================================================
// ACTIONS — discriminated union (tagged union / sum type)
// Each action has a unique `type` field — TypeScript narrows
// in the reducer switch automatically.
// ============================================================
type OrderBookAction =
    | { type: 'SNAPSHOT'; bids: [string, string][]; asks: [string, string][] }
    | { type: 'UPDATE_BID'; price: number; quantity: number }
    | { type: 'UPDATE_ASK'; price: number; quantity: number }
    | { type: 'REMOVE_BID'; price: number }
    | { type: 'REMOVE_ASK'; price: number }
    | { type: 'CLEAR' };

// ============================================================
// REDUCER — pure function: (state, action) => newState
// NEVER mutate state. Always return a new object.
// ============================================================
function buildEntries(raw: [string, string][]): OrderBookEntry[] {
    const entries = raw.map(([p, q]) => ({
        price: parseFloat(p),
        quantity: parseFloat(q),
        total: 0,
        depth: 0,
    }));
    const maxQty = Math.max(...entries.map(e => e.quantity), 1);
    return entries.map(e => ({ ...e, depth: e.quantity / maxQty }));
}

function upsertEntry(entries: OrderBookEntry[], price: number, quantity: number): OrderBookEntry[] {
    const idx = entries.findIndex(e => e.price === price);
    const updated = idx >= 0
        ? entries.map((e, i) => i === idx ? { ...e, quantity, depth: 0 } : e)
        : [...entries, { price, quantity, total: 0, depth: 0 }];
    const maxQty = Math.max(...updated.map(e => e.quantity), 1);
    return updated
        .map(e => ({ ...e, depth: e.quantity / maxQty }))
        .sort((a, b) => b.price - a.price); // bids: high to low
}

function orderBookReducer(state: OrderBookState, action: OrderBookAction): OrderBookState {
    switch (action.type) {
        case 'SNAPSHOT': {
            const bids = buildEntries(action.bids).sort((a, b) => b.price - a.price).slice(0, 15);
            const asks = buildEntries(action.asks).sort((a, b) => a.price - b.price).slice(0, 15);
            const spread = asks[0] && bids[0] ? asks[0].price - bids[0].price : 0;
            const spreadPct = bids[0] ? (spread / bids[0].price) * 100 : 0;
            return { ...state, bids, asks, spread, spreadPct, lastUpdateId: state.lastUpdateId + 1 };
        }

        case 'UPDATE_BID': {
            const bids = upsertEntry(state.bids, action.price, action.quantity).slice(0, 15);
            return { ...state, bids, lastUpdateId: state.lastUpdateId + 1 };
        }

        case 'UPDATE_ASK': {
            const asks = upsertEntry(state.asks, action.price, action.quantity)
                .sort((a, b) => a.price - b.price).slice(0, 15);
            return { ...state, asks, lastUpdateId: state.lastUpdateId + 1 };
        }

        case 'REMOVE_BID': {
            const bids = state.bids.filter(e => e.price !== action.price);
            return { ...state, bids };
        }

        case 'REMOVE_ASK': {
            const asks = state.asks.filter(e => e.price !== action.price);
            return { ...state, asks };
        }

        case 'CLEAR':
            return INITIAL_STATE;

        default:
            // TypeScript exhaustiveness check — if we miss an action type, it's a compile error
            action satisfies never;
            return state;
    }
}

const INITIAL_STATE: OrderBookState = {
    bids: [], asks: [], lastUpdateId: 0, spread: 0, spreadPct: 0,
};

// ============================================================
// Binance REST depth snapshot
// ============================================================
async function fetchDepthSnapshot(symbol: string): Promise<{ bids: [string, string][]; asks: [string, string][] }> {
    const res = await fetch(
        `https://api.binance.com/api/v3/depth?symbol=${symbol}&limit=15`
    );
    return res.json() as Promise<{ bids: [string, string][]; asks: [string, string][] }>;
}

// ============================================================
// OrderBook component
// ============================================================
function OrderBookRow({ entry, side }: { entry: OrderBookEntry; side: 'bid' | 'ask' }) {
    const color = side === 'bid' ? '#3fb950' : '#f85149';
    const bgColor = side === 'bid' ? 'rgba(63,185,80,0.08)' : 'rgba(248,81,73,0.08)';
    return (
        <tr style={{ position: 'relative' }}>
            {/* Depth bar behind content */}
            <td colSpan={3} style={{ padding: 0, position: 'absolute', inset: 0, height: '100%' }}>
                <div style={{
                    position: 'absolute',
                    right: side === 'ask' ? 0 : 'auto',
                    left: side === 'bid' ? 0 : 'auto',
                    width: `${entry.depth * 100}%`, height: '100%',
                    background: bgColor, pointerEvents: 'none',
                }} />
            </td>
            <td style={{ color, paddingLeft: 8, position: 'relative', zIndex: 1 }}>
                {fmt.price(entry.price)}
            </td>
            <td style={{ textAlign: 'right', position: 'relative', zIndex: 1 }}>{entry.quantity.toFixed(4)}</td>
            <td style={{ textAlign: 'right', paddingRight: 8, color: '#6e7681', position: 'relative', zIndex: 1 }}>
                {fmt.vol(entry.price * entry.quantity)}
            </td>
        </tr>
    );
}

export default function Lab08Reducer() {
    const [symbol, setSymbol] = useState('BTCUSDT');
    // useReducer returns [state, dispatch] — same pattern as Redux useDispatch/useSelector
    const [state, dispatch] = useReducer(orderBookReducer, INITIAL_STATE);
    const [loading, setLoading] = useState(false);
    const abortRef = useRef<AbortController | null>(null);

    useEffect(() => {
        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;

        setLoading(true);
        dispatch({ type: 'CLEAR' });

        fetchDepthSnapshot(symbol).then(data => {
            if (controller.signal.aborted) return;
            // Dispatch a SNAPSHOT action — reducer handles the state transition
            dispatch({ type: 'SNAPSHOT', bids: data.bids, asks: data.asks });
            setLoading(false);
        }).catch(err => {
            if (err instanceof DOMException && err.name === 'AbortError') return;
            setLoading(false);
        });

        return () => controller.abort();
    }, [symbol]);

    const bestBid = state.bids[0];
    const bestAsk = state.asks[0];

    return (
        <div>
            <h2>Lab 1.8 — useReducer &amp; State Machines</h2>
            <p className="lab-description">
                useReducer moves complex state logic OUT of the component into a pure reducer function.
                Model transitions as named actions (domain events). This is the same pattern as Redux,
                Flux, and event-sourced backends — you already know this.
            </p>

            <div className="card mb-16">
                <div className="flex">
                    <div>
                        <label>Symbol</label>
                        <select value={symbol} onChange={e => setSymbol(e.target.value)} style={{ width: 'auto' }}>
                            {['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT'].map(s =>
                                <option key={s} value={s}>{s}</option>
                            )}
                        </select>
                    </div>
                    <button className="btn btn-ghost" onClick={() => dispatch({ type: 'CLEAR' })}>
                        Clear (dispatch CLEAR action)
                    </button>
                </div>
            </div>

            {loading && <div className="loading">Loading order book…</div>}

            {!loading && (
                <div className="card">
                    {/* Spread info */}
                    {bestBid && bestAsk && (
                        <div className="flex-between mb-8" style={{ fontSize: 11 }}>
                            <span className="muted">Updates: {state.lastUpdateId}</span>
                            <span>
                                Spread: <span className="muted">{fmt.price(state.spread)}</span>
                                <span className="muted" style={{ marginLeft: 4 }}>({state.spreadPct.toFixed(3)}%)</span>
                            </span>
                        </div>
                    )}

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                        {/* Asks (sell orders) — ascending price */}
                        <div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', marginBottom: 4 }}>
                                <span className="muted" style={{ fontSize: 11 }}>Price</span>
                                <span className="muted" style={{ fontSize: 11, textAlign: 'right' }}>Amount</span>
                                <span className="muted" style={{ fontSize: 11, textAlign: 'right' }}>Total</span>
                            </div>
                            <table style={{ width: '100%' }}>
                                <tbody>
                                    {[...state.asks].reverse().map(entry => (
                                        <OrderBookRow key={entry.price} entry={entry} side="ask" />
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Bids (buy orders) — descending price */}
                        <div>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', marginBottom: 4 }}>
                                <span className="muted" style={{ fontSize: 11 }}>Price</span>
                                <span className="muted" style={{ fontSize: 11, textAlign: 'right' }}>Amount</span>
                                <span className="muted" style={{ fontSize: 11, textAlign: 'right' }}>Total</span>
                            </div>
                            <table style={{ width: '100%' }}>
                                <tbody>
                                    {state.bids.map(entry => (
                                        <OrderBookRow key={entry.price} entry={entry} side="bid" />
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
