// ============================================================
// Query Keys — central registry for all query cache keys.
//
// Why a separate file?
//   - Avoids key typos causing cache misses
//   - Makes invalidation explicit and refactorable
//   - queryKey is an array; nesting encodes hierarchy
//     ['candles'] → invalidates ALL candle queries
//     ['candles', 'BTCUSDT'] → invalidates only BTC candles
//     ['candles', 'BTCUSDT', '1m'] → invalidates only that series
// ============================================================

export const queryKeys = {
    tickers: (symbols: string[]) => ['tickers', symbols] as const,
    ticker: (symbol: string) => ['tickers', symbol] as const,
    candles: (symbol: string, interval: string) =>
        ['candles', symbol, interval] as const,
    depth: (symbol: string) => ['depth', symbol] as const,
    orders: () => ['orders'] as const,
};
