// ============================================================
// LAB 1.4 — Lists, Keys & Conditional Rendering
// ============================================================
//
// KEY CONCEPTS:
//   1. Rendering lists: Array.map() → JSX array
//   2. The `key` prop — React's internal reconciler hint
//   3. Why index-as-key is dangerous (and when it's OK)
//   4. Conditional rendering: &&, ternary, early return, switch
//   5. Skeleton / empty / error states
//
// BACKEND ANALOGY:
//   keys = primary keys in a result set; React uses them to diff
//   the virtual DOM — just like a DB uses PKs to identify rows during
//   an upsert. Wrong keys = wrong diffs = subtle UI bugs.
// ============================================================

import { useState } from 'react';
import type { Position } from '../../types';
import { fmt } from '../../types';

// ------------------------------------------------------------------
// Sample data
// ------------------------------------------------------------------
const INITIAL_POSITIONS: Position[] = [
    { symbol: 'BTCUSDT', quantity: 0.5, avgEntryPrice: 62000, currentPrice: 67420, unrealizedPnl: 2710, unrealizedPnlPct: 8.74 },
    { symbol: 'ETHUSDT', quantity: 4.0, avgEntryPrice: 3400, currentPrice: 3180, unrealizedPnl: -880, unrealizedPnlPct: -6.47 },
    { symbol: 'SOLUSDT', quantity: 20, avgEntryPrice: 150, currentPrice: 182.4, unrealizedPnl: 648, unrealizedPnlPct: 21.6 },
];

// ------------------------------------------------------------------
// 1. Loading skeleton — shown while data is fetching
//    Using a static array with a count to render N placeholder rows
// ------------------------------------------------------------------
function PositionSkeleton({ rows = 3 }: { rows?: number }) {
    return (
        <div className="card">
            <table>
                <thead>
                    <tr><th>Symbol</th><th>Qty</th><th>Entry</th><th>Current</th><th>P&amp;L</th><th></th></tr>
                </thead>
                <tbody>
                    {/* Array.from({length: N}) — idiomatic way to render N items without data */}
                    {Array.from({ length: rows }).map((_, i) => (
                        // Using index as key is OK here — the list never reorders, items have no identity
                        <tr key={i}>
                            {Array.from({ length: 6 }).map((__, j) => (
                                <td key={j}>
                                    <div style={{ height: 12, borderRadius: 4, background: '#21262d', width: j === 0 ? 80 : 60 }} />
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

// ------------------------------------------------------------------
// 2. Empty state — shown when list is loaded but empty
// ------------------------------------------------------------------
function EmptyPositions() {
    return (
        <div className="card">
            <div className="empty-state">
                No open positions.<br />
                <span className="muted" style={{ fontSize: 11 }}>Go to Lab 1.2 to place an order.</span>
            </div>
        </div>
    );
}

// ------------------------------------------------------------------
// 3. The actual position row — fine-grained component
// ------------------------------------------------------------------
interface PositionRowProps {
    position: Position;
    onClose: (symbol: string) => void;
}

function PositionRow({ position: p, onClose }: PositionRowProps) {
    const isProfitable = p.unrealizedPnl >= 0;
    return (
        <tr>
            <td><strong>{p.symbol}</strong></td>
            <td>{p.quantity}</td>
            <td className="muted">{fmt.price(p.avgEntryPrice)}</td>
            <td>{fmt.price(p.currentPrice)}</td>
            {/* Conditional className based on P&L sign */}
            <td className={isProfitable ? 'up' : 'down'}>
                {isProfitable ? '+' : ''}{fmt.price(p.unrealizedPnl)}
                <span className="muted" style={{ marginLeft: 4, fontSize: 11 }}>
                    ({fmt.pct(p.unrealizedPnlPct)})
                </span>
            </td>
            <td>
                <button className="btn btn-ghost" style={{ padding: '2px 8px', fontSize: 11 }}
                    onClick={() => onClose(p.symbol)}>
                    Close
                </button>
            </td>
        </tr>
    );
}

// ------------------------------------------------------------------
// 4. Sort/filter controls — demonstrates derived rendering
// ------------------------------------------------------------------
type SortField = 'symbol' | 'unrealizedPnl' | 'unrealizedPnlPct';
type FilterMode = 'all' | 'profit' | 'loss';

interface TableControlsProps {
    sortField: SortField;
    filterMode: FilterMode;
    onSort: (f: SortField) => void;
    onFilter: (f: FilterMode) => void;
}

function TableControls({ sortField, filterMode, onSort, onFilter }: TableControlsProps) {
    return (
        <div className="flex mb-8">
            <div>
                <label>Sort by</label>
                <select value={sortField} onChange={e => onSort(e.target.value as SortField)} style={{ width: 'auto' }}>
                    <option value="symbol">Symbol</option>
                    <option value="unrealizedPnl">P&L (abs)</option>
                    <option value="unrealizedPnlPct">P&L (%)</option>
                </select>
            </div>
            <div>
                <label>Filter</label>
                <select value={filterMode} onChange={e => onFilter(e.target.value as FilterMode)} style={{ width: 'auto' }}>
                    <option value="all">All</option>
                    <option value="profit">In Profit</option>
                    <option value="loss">In Loss</option>
                </select>
            </div>
        </div>
    );
}

// ------------------------------------------------------------------
// 5. Positions table — owns the display state
// ------------------------------------------------------------------
type LoadState = 'loading' | 'empty' | 'data';

export default function Lab04Lists() {
    const [positions, setPositions] = useState<Position[]>(INITIAL_POSITIONS);
    const [loadState, setLoadState] = useState<LoadState>('data');
    const [sortField, setSortField] = useState<SortField>('unrealizedPnl');
    const [filterMode, setFilterMode] = useState<FilterMode>('all');

    function handleClose(symbol: string) {
        setPositions(prev => prev.filter(p => p.symbol !== symbol));
    }

    // Derived: filter → sort — no separate state
    const displayed = positions
        .filter(p => {
            if (filterMode === 'profit') return p.unrealizedPnl >= 0;
            if (filterMode === 'loss') return p.unrealizedPnl < 0;
            return true;
        })
        .sort((a, b) => {
            if (sortField === 'symbol') return a.symbol.localeCompare(b.symbol);
            return b[sortField] - a[sortField];
        });

    // ------------------------------------------------------------------
    // Conditional rendering — three patterns shown:
    //   A. Early return (cleanest for loading states)
    //   B. Ternary (for inline choices)
    //   C. && short-circuit (for optional extras)
    // ------------------------------------------------------------------

    // Pattern A: early returns for different UI states
    if (loadState === 'loading') {
        return (
            <div>
                <h2>Lab 1.4 — Lists, Keys &amp; Conditional Rendering</h2>
                <p className="lab-description">Simulating load state…</p>
                <PositionSkeleton />
            </div>
        );
    }

    return (
        <div>
            <h2>Lab 1.4 — Lists, Keys &amp; Conditional Rendering</h2>
            <p className="lab-description">
                keys are React's reconciler hints — use stable, unique IDs (not array index for re-orderable lists).
                Model loading/empty/error as distinct states, not boolean flags (avoids impossible states).
            </p>

            {/* Simulate different load states */}
            <div className="card mb-16">
                <div className="flex">
                    <span className="muted" style={{ fontSize: 11 }}>Simulate state:</span>
                    {(['loading', 'empty', 'data'] as const).map(s => (
                        <button
                            key={s}
                            className={`btn btn-ghost`}
                            style={{ padding: '4px 10px', fontSize: 11, opacity: loadState === s ? 1 : 0.5 }}
                            onClick={() => {
                                setLoadState(s);
                                if (s === 'data') setPositions(INITIAL_POSITIONS);
                                if (s === 'empty') setPositions([]);
                            }}
                        >
                            {s}
                        </button>
                    ))}
                </div>
            </div>

            {/* Pattern B: ternary for empty vs data */}
            {positions.length === 0 ? (
                <EmptyPositions />
            ) : (
                <>
                    <TableControls
                        sortField={sortField}
                        filterMode={filterMode}
                        onSort={setSortField}
                        onFilter={setFilterMode}
                    />
                    <div className="card">
                        <table>
                            <thead>
                                <tr><th>Symbol</th><th>Qty</th><th>Entry</th><th>Current</th><th>P&L</th><th></th></tr>
                            </thead>
                            <tbody>
                                {displayed.map(position => (
                                    /*
                                     * KEY must be stable and unique within the list.
                                     * We use `symbol` because:
                                     *   - it's unique per position
                                     *   - it's stable (doesn't change when we sort/filter)
                                     * Using index would cause React to reuse the wrong DOM
                                     * nodes when the sort order changes → visual glitches.
                                     */
                                    <PositionRow
                                        key={position.symbol}
                                        position={position}
                                        onClose={handleClose}
                                    />
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Pattern C: && short-circuit for optional extra info */}
                    {displayed.length < positions.length && (
                        <div className="muted" style={{ marginTop: 8, fontSize: 11 }}>
                            Showing {displayed.length} of {positions.length} positions (filter active)
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
