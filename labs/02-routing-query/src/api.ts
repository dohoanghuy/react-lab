// ============================================================
// API layer — all network calls in one place.
// In a real app this would use an OpenAPI-generated client.
// Here we call Binance public REST endpoints directly.
// ============================================================

import type { Candle, Instrument, Order } from './types';

const BINANCE = 'https://api.binance.com/api/v3';

// --- Candles ---

type BinanceKlineRaw = [
    number, string, string, string, string, string,
    number, string, number, string, string, string,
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

export async function fetchCandles(
    symbol: string,
    interval: string,
    limit = 60,
    signal?: AbortSignal,
): Promise<Candle[]> {
    const res = await fetch(
        `${BINANCE}/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`,
        { signal },
    );
    if (!res.ok) throw new Error(`Binance klines ${res.status}`);
    const raw = (await res.json()) as BinanceKlineRaw[];
    return raw.map(parseCandle);
}

// --- Ticker (24h stats) ---

interface BinanceTicker {
    symbol: string;
    lastPrice: string;
    priceChangePercent: string;
    volume: string;
}

export async function fetchTicker(
    symbol: string,
    signal?: AbortSignal,
): Promise<Instrument> {
    const res = await fetch(`${BINANCE}/ticker/24hr?symbol=${symbol}`, { signal });
    if (!res.ok) throw new Error(`Binance ticker ${res.status}`);
    const t = (await res.json()) as BinanceTicker;
    const [base, quote] = [symbol.slice(0, -4), symbol.slice(-4)];
    return {
        symbol: t.symbol,
        baseAsset: base,
        quoteAsset: quote,
        price: parseFloat(t.lastPrice),
        change24h: parseFloat(t.priceChangePercent),
        volume24h: parseFloat(t.volume) * parseFloat(t.lastPrice),
    };
}

export async function fetchTickers(
    symbols: string[],
    signal?: AbortSignal,
): Promise<Instrument[]> {
    return Promise.all(symbols.map(s => fetchTicker(s, signal)));
}

// --- Order Book depth ---

export interface DepthSnapshot {
    bids: [string, string][];
    asks: [string, string][];
}

export async function fetchDepth(
    symbol: string,
    limit = 20,
    signal?: AbortSignal,
): Promise<DepthSnapshot> {
    const res = await fetch(`${BINANCE}/depth?symbol=${symbol}&limit=${limit}`, { signal });
    if (!res.ok) throw new Error(`Binance depth ${res.status}`);
    return res.json() as Promise<DepthSnapshot>;
}

// --- Simulated order store (in-memory, no real trading) ---
// TanStack Query mutations need a server to talk to.
// We simulate one here with a module-level store so mutations feel real.

const _orders: Order[] = [
    {
        id: 'ord-001', symbol: 'BTCUSDT', side: 'BUY', type: 'LIMIT',
        quantity: 0.1, price: 65000, status: 'OPEN', createdAt: Date.now() - 3_600_000,
    },
    {
        id: 'ord-002', symbol: 'ETHUSDT', side: 'SELL', type: 'LIMIT',
        quantity: 2.0, price: 3300, status: 'OPEN', createdAt: Date.now() - 1_800_000,
    },
];

export async function fetchOrders(): Promise<Order[]> {
    await delay(250);
    return [..._orders];
}

export async function placeOrder(
    req: Omit<Order, 'id' | 'status' | 'createdAt'>,
): Promise<Order> {
    await delay(400);
    const order: Order = {
        ...req,
        id: `ord-${crypto.randomUUID().slice(0, 8)}`,
        status: 'OPEN',
        createdAt: Date.now(),
    };
    _orders.push(order);
    return order;
}

export async function cancelOrder(id: string): Promise<void> {
    await delay(300);
    const order = _orders.find(o => o.id === id);
    if (!order) throw new Error(`Order ${id} not found`);
    order.status = 'CANCELLED';
}

function delay(ms: number) {
    return new Promise(res => setTimeout(res, ms));
}
