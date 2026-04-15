// ============================================================
// LAB 1.7 — Context API
// ============================================================
//
// KEY CONCEPTS:
//   1. createContext + Provider — define and inject shared state
//   2. useContext — consume context anywhere in the tree
//   3. Custom context hook (useXxx) — encapsulates access + null safety
//   4. Context vs prop drilling — when to use each
//   5. Context performance — context causes ALL consumers to re-render
//      on every value change; split contexts by update frequency
//
// BACKEND ANALOGY:
//   Context ≈ a dependency injection container (Spring, NestJS).
//   Provider = registering a service.
//   useContext = @Inject / @Autowired getting the service instance.
//   The caveat: it scope-limits by component tree, not by module.
//
// WHEN TO USE:
//   ✅ Infrequently-changing global state: theme, current user, selected symbol
//   ✅ Avoiding prop drilling across 3+ levels
//   ❌ High-frequency state (per-tick prices) — use Zustand/Jotai instead
//   ❌ Server data that needs caching — use TanStack Query
// ============================================================

import { createContext, useCallback, useContext, useMemo, useState } from 'react';

// ============================================================
// 1. Define the context shape & create
// ============================================================
interface SymbolContextValue {
    selectedSymbol: string;
    watchlist: string[];
    setSelectedSymbol: (symbol: string) => void;
    addToWatchlist: (symbol: string) => void;
    removeFromWatchlist: (symbol: string) => void;
}

// Two-argument: (defaultValue) — this default is only used when a component
// renders OUTSIDE a Provider. Using null forces consumers to handle missing Provider.
const SymbolContext = createContext<SymbolContextValue | null>(null);

// ============================================================
// 2. Custom hook — encapsulates access + null guard
//    Always create this instead of calling useContext directly.
//    It gives a clear error if used outside the Provider.
// ============================================================
function useSymbol(): SymbolContextValue {
    const ctx = useContext(SymbolContext);
    if (!ctx) throw new Error('useSymbol must be used within <SymbolProvider>');
    return ctx;
}

// ============================================================
// 3. Provider component — owns the state, provides the value
//    Memoize the value object to avoid unnecessary consumer re-renders.
// ============================================================
const ALL_SYMBOLS = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT', 'ADAUSDT', 'DOGEUSDT'];

function SymbolProvider({ children }: { children: React.ReactNode }) {
    const [selectedSymbol, setSelectedSymbol] = useState('BTCUSDT');
    const [watchlist, setWatchlist] = useState<string[]>(['BTCUSDT', 'ETHUSDT']);

    const addToWatchlist = useCallback((symbol: string) => {
        setWatchlist(prev => prev.includes(symbol) ? prev : [...prev, symbol]);
    }, []);

    const removeFromWatchlist = useCallback((symbol: string) => {
        setWatchlist(prev => prev.filter(s => s !== symbol));
    }, []);

    // useMemo here: without it, every render of SymbolProvider creates a new
    // value object → ALL consumers re-render even if nothing changed
    const value = useMemo<SymbolContextValue>(() => ({
        selectedSymbol,
        watchlist,
        setSelectedSymbol,
        addToWatchlist,
        removeFromWatchlist,
    }), [selectedSymbol, watchlist, addToWatchlist, removeFromWatchlist]);

    return (
        <SymbolContext.Provider value={value}>
            {children}
        </SymbolContext.Provider>
    );
}

// ============================================================
// Consumer components — they call useSymbol(), not useContext(SymbolContext)
// They can be ANYWHERE in the tree under <SymbolProvider>
// ============================================================

// Deeply nested component — no prop drilling needed
function PricePanel() {
    // Gets selectedSymbol without receiving it as a prop
    const { selectedSymbol } = useSymbol();
    return (
        <div className="card">
            <h3>Price Panel</h3>
            <div className="muted" style={{ fontSize: 12 }}>
                Showing data for: <strong style={{ color: '#58a6ff' }}>{selectedSymbol}</strong>
            </div>
            <div style={{ marginTop: 8, fontSize: 11, color: '#6e7681' }}>
                (In Lab 1.3 this would trigger a Binance fetch for this symbol)
            </div>
        </div>
    );
}

function WatchlistPanel() {
    const { watchlist, selectedSymbol, setSelectedSymbol, removeFromWatchlist } = useSymbol();

    return (
        <div className="card">
            <h3>Watchlist</h3>
            {watchlist.length === 0 && <div className="empty-state">Watchlist is empty</div>}
            {watchlist.map(symbol => (
                <div key={symbol} className="flex-between" style={{ padding: '6px 0', borderBottom: '1px solid #21262d' }}>
                    <button
                        className="sidebar-btn"
                        style={{
                            borderLeftColor: selectedSymbol === symbol ? '#58a6ff' : 'transparent',
                            padding: '4px 8px',
                        }}
                        onClick={() => setSelectedSymbol(symbol)}
                    >
                        {symbol}
                    </button>
                    <button
                        className="btn btn-ghost"
                        style={{ padding: '2px 8px', fontSize: 11 }}
                        onClick={() => removeFromWatchlist(symbol)}
                    >
                        ✕
                    </button>
                </div>
            ))}
        </div>
    );
}

function SymbolSelector() {
    const { selectedSymbol, setSelectedSymbol, watchlist, addToWatchlist, removeFromWatchlist } = useSymbol();

    return (
        <div className="card">
            <h3>Select Symbol</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 8 }}>
                {ALL_SYMBOLS.map(symbol => {
                    const isSelected = symbol === selectedSymbol;
                    const isWatched = watchlist.includes(symbol);
                    return (
                        <div key={symbol} className="flex-between" style={{
                            background: isSelected ? '#0d2644' : '#0d1117',
                            border: `1px solid ${isSelected ? '#58a6ff' : '#21262d'}`,
                            borderRadius: 4, padding: '6px 8px',
                        }}>
                            <button
                                style={{
                                    background: 'none', border: 'none', cursor: 'pointer',
                                    color: isSelected ? '#58a6ff' : '#c9d1d9', fontFamily: 'inherit', fontSize: 13,
                                }}
                                onClick={() => setSelectedSymbol(symbol)}
                            >
                                {symbol}
                            </button>
                            <button
                                style={{
                                    background: 'none', border: 'none', cursor: 'pointer', fontSize: 14,
                                    color: isWatched ? '#e3b341' : '#6e7681',
                                }}
                                title={isWatched ? 'Remove from watchlist' : 'Add to watchlist'}
                                onClick={() => isWatched ? removeFromWatchlist(symbol) : addToWatchlist(symbol)}
                            >
                                {isWatched ? '★' : '☆'}
                            </button>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

// Third level deep — uses context without receiving any props
function OrderTicketHeader() {
    const { selectedSymbol } = useSymbol();
    return (
        <div className="card" style={{ borderColor: '#21262d' }}>
            <div className="flex-between">
                <h3>Order Ticket</h3>
                <span style={{ color: '#58a6ff' }}>{selectedSymbol}</span>
            </div>
            <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                Symbol flows down from SymbolProvider → this component 3 levels deep, no prop drilling.
            </div>
        </div>
    );
}

// ============================================================
// Lab page — wraps everything in the Provider
// ============================================================
export default function Lab07Context() {
    return (
        <SymbolProvider>
            <div>
                <h2>Lab 1.7 — Context API</h2>
                <p className="lab-description">
                    Context solves prop drilling: share state across many components without threading props.
                    Key rules: (1) memoize the context value to prevent excessive re-renders;
                    (2) split contexts by update frequency — don't put everything in one context.
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <SymbolSelector />
                    <WatchlistPanel />
                </div>

                <div style={{ marginTop: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <PricePanel />
                    <OrderTicketHeader />
                </div>
            </div>
        </SymbolProvider>
    );
}
