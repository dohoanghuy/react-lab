// Shared domain types — same as Phase 1, extended with more fields.

export interface Instrument {
    symbol: string;
    baseAsset: string;
    quoteAsset: string;
    price: number;
    change24h: number;
    volume24h: number;
}

export interface Candle {
    openTime: number;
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
    price: number;
    status: OrderStatus;
    createdAt: number;
}

export interface Position {
    symbol: string;
    quantity: number;
    avgEntryPrice: number;
    currentPrice: number;
    unrealizedPnl: number;
    unrealizedPnlPct: number;
}

export const fmt = {
    price: (n: number) =>
        n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 8 }),
    pct: (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}%`,
    vol: (n: number) =>
        n >= 1_000_000
            ? `${(n / 1_000_000).toFixed(2)}M`
            : n >= 1_000
                ? `${(n / 1_000).toFixed(2)}K`
                : n.toFixed(2),
    date: (ms: number) => new Date(ms).toLocaleTimeString(),
    dateShort: (ms: number) =>
        new Date(ms).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
};
