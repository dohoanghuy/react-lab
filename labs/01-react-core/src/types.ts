// Shared domain types used across all Phase 1 labs.
// As a backend dev: think of these as your DTOs.

export interface Instrument {
    symbol: string;       // e.g. "BTCUSDT"
    baseAsset: string;    // e.g. "BTC"
    quoteAsset: string;   // e.g. "USDT"
    price: number;
    change24h: number;    // percentage, e.g. 2.3 means +2.3%
    volume24h: number;
}

// Binance REST /api/v3/klines returns arrays, not objects.
// We parse them into this structure.
export interface Candle {
    openTime: number;     // unix ms
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
    closeTime: number;
}

export type OrderSide = 'BUY' | 'SELL';
export type OrderType = 'MARKET' | 'LIMIT';
export type OrderStatus = 'PENDING' | 'OPEN' | 'FILLED' | 'CANCELLED';

export interface Order {
    id: string;
    symbol: string;
    side: OrderSide;
    type: OrderType;
    quantity: number;
    price: number;        // 0 for MARKET orders
    status: OrderStatus;
    createdAt: number;    // unix ms
}

export interface Position {
    symbol: string;
    quantity: number;
    avgEntryPrice: number;
    currentPrice: number;
    unrealizedPnl: number;    // (currentPrice - avgEntryPrice) * quantity
    unrealizedPnlPct: number; // percentage
}

// --- Utility formatters (pure functions, no React) ---

export const fmt = {
    price: (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 8 }),
    pct: (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`,
    vol: (n: number) =>
        n >= 1_000_000 ? `${(n / 1_000_000).toFixed(2)}M`
            : n >= 1_000 ? `${(n / 1_000).toFixed(2)}K`
                : n.toFixed(2),
    date: (ms: number) => new Date(ms).toLocaleTimeString(),
};
