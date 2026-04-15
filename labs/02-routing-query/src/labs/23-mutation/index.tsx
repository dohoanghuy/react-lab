// ============================================================
// LAB 2.3 — useMutation & Optimistic Updates
// ============================================================
//
// KEY CONCEPTS:
//   1. useMutation — for any operation that CHANGES server state
//   2. mutation.mutate / mutation.mutateAsync — trigger the mutation
//   3. onSuccess + invalidateQueries — keep the cache in sync after mutation
//   4. Optimistic updates — update the cache BEFORE the server responds
//      - onMutate: apply the optimistic update
//      - onError: roll back if the server rejects it
//      - onSettled: always runs (clean up regardless of outcome)
//   5. Mutation status: isPending / isSuccess / isError
//
// BACKEND ANALOGY:
//   useMutation ≈ a service method that POSTs/PATCHes/DELETEs
//   Optimistic update = speculative execution:
//     - Apply the change immediately in the cache (assume success)
//     - Confirm or roll back when the server responds
//     This is the same as optimistic locking / speculative writes in DBs
// ============================================================

import {
    QueryClient,
    QueryClientProvider,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { useState } from 'react';
import { cancelOrder, fetchOrders, placeOrder } from '../../api';
import { queryKeys } from '../../queryKeys';
import type { Order, OrderSide, OrderType } from '../../types';
import { fmt } from '../../types';

const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000 } },
});

// ============================================================
// Order form state
// ============================================================
interface OrderForm {
    symbol: string;
    side: OrderSide;
    type: OrderType;
    quantity: string;
    price: string;
}

const INITIAL_FORM: OrderForm = {
    symbol: 'BTCUSDT', side: 'BUY', type: 'LIMIT', quantity: '', price: '',
};

// ============================================================
// 1. PlaceOrder mutation — with cache invalidation (simple approach)
// ============================================================
function PlaceOrderForm() {
    const [form, setForm] = useState<OrderForm>(INITIAL_FORM);
    const qc = useQueryClient();

    const mutation = useMutation({
        mutationFn: placeOrder,

        // onSuccess: called after the server responds successfully
        // Invalidate the orders query → triggers a background refetch
        onSuccess: () => {
            void qc.invalidateQueries({ queryKey: queryKeys.orders() });
            setForm(INITIAL_FORM);
        },
    });

    function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        const qty = parseFloat(form.quantity);
        const price = parseFloat(form.price);
        if (!qty || qty <= 0) return;

        mutation.mutate({
            symbol: form.symbol,
            side: form.side,
            type: form.type,
            quantity: qty,
            price: form.type === 'MARKET' ? 0 : price,
        });
    }

    function field(f: keyof OrderForm, v: string) {
        setForm(prev => ({ ...prev, [f]: v }));
    }

    return (
        <form className="card" onSubmit={handleSubmit}>
            <div className="flex-between mb-16">
                <h3>Place Order</h3>
                <div className="flex">
                    {(['BUY', 'SELL'] as const).map(side => (
                        <button key={side} type="button"
                            className={`btn ${side === 'BUY' ? 'btn-buy' : 'btn-sell'}`}
                            style={{ opacity: form.side === side ? 1 : 0.35 }}
                            onClick={() => field('side', side)}>{side}</button>
                    ))}
                </div>
            </div>

            <div className="form-grid">
                <div>
                    <label>Symbol</label>
                    <select value={form.symbol} onChange={e => field('symbol', e.target.value)}>
                        {['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT'].map(s => <option key={s}>{s}</option>)}
                    </select>
                </div>
                <div>
                    <label>Type</label>
                    <select value={form.type} onChange={e => field('type', e.target.value as OrderType)}>
                        <option value="LIMIT">Limit</option>
                        <option value="MARKET">Market</option>
                    </select>
                </div>
                <div>
                    <label>Quantity</label>
                    <input type="number" placeholder="0.00" min="0" step="any"
                        value={form.quantity} onChange={e => field('quantity', e.target.value)} />
                </div>
                {form.type === 'LIMIT' && (
                    <div>
                        <label>Price (USDT)</label>
                        <input type="number" placeholder="0.00" min="0" step="any"
                            value={form.price} onChange={e => field('price', e.target.value)} />
                    </div>
                )}
            </div>

            {mutation.isError && (
                <div className="error" style={{ marginTop: 12 }}>
                    {String(mutation.error)}
                </div>
            )}

            <button
                className={`btn w-full ${form.side === 'BUY' ? 'btn-buy' : 'btn-sell'}`}
                type="submit"
                style={{ marginTop: 16 }}
                disabled={mutation.isPending}
            >
                {mutation.isPending ? 'Placing…' : `${form.side} ${form.symbol}`}
            </button>
        </form>
    );
}

// ============================================================
// 2. CancelOrder mutation — with OPTIMISTIC UPDATE
//
// Flow:
//   a. onMutate: immediately set order status to CANCELLED in cache
//      (user sees instant feedback, no spinner)
//   b. Server processes the cancel
//   c. onError: roll back to the snapshot taken before the update
//   d. onSettled: always run — refetch to sync with real server state
// ============================================================
function OrderList() {
    const qc = useQueryClient();

    const ordersQuery = useQuery({
        queryKey: queryKeys.orders(),
        queryFn: fetchOrders,
        staleTime: 0,  // always show latest
    });

    const cancelMutation = useMutation({
        mutationFn: cancelOrder,

        // onMutate runs BEFORE the mutationFn — this is where we optimistically update
        onMutate: async (orderId: string) => {
            // Cancel any in-flight refetches to avoid overwriting our optimistic state
            await qc.cancelQueries({ queryKey: queryKeys.orders() });

            // Snapshot the current cache value (for rollback on error)
            const previousOrders = qc.getQueryData<Order[]>(queryKeys.orders());

            // Optimistically update the cache — mark the order as CANCELLED immediately
            qc.setQueryData<Order[]>(queryKeys.orders(), orders =>
                orders?.map(o => o.id === orderId ? { ...o, status: 'CANCELLED' } : o) ?? []
            );

            // Return context object — passed to onError for rollback
            return { previousOrders };
        },

        // onError: the server rejected the cancel — roll back the optimistic update
        onError: (_err, _orderId, context) => {
            if (context?.previousOrders) {
                qc.setQueryData(queryKeys.orders(), context.previousOrders);
            }
        },

        // onSettled: always refetch to make sure the cache matches the server
        // (runs after both onSuccess and onError)
        onSettled: () => {
            void qc.invalidateQueries({ queryKey: queryKeys.orders() });
        },
    });

    if (ordersQuery.isPending) return <div className="loading">Loading orders…</div>;
    if (ordersQuery.isError) return <div className="error">{String(ordersQuery.error)}</div>;

    const orders = ordersQuery.data;

    return (
        <div className="card">
            <div className="flex-between mb-8">
                <h3>Orders ({orders.filter(o => o.status === 'OPEN').length} open)</h3>
                <span className="muted" style={{ fontSize: 11 }}>
                    {cancelMutation.isPending ? '⟳ cancelling…' : ''}
                </span>
            </div>
            {orders.length === 0 ? (
                <div className="empty-state">No orders. Place one above.</div>
            ) : (
                <table>
                    <thead>
                        <tr><th>Symbol</th><th>Side</th><th>Type</th><th>Qty</th><th>Price</th><th>Status</th><th></th></tr>
                    </thead>
                    <tbody>
                        {orders.map(order => {
                            const isCancelling =
                                cancelMutation.isPending && cancelMutation.variables === order.id;
                            return (
                                <tr key={order.id} style={{ opacity: isCancelling ? 0.5 : 1 }}>
                                    <td>{order.symbol}</td>
                                    <td>
                                        <span className={`badge ${order.side === 'BUY' ? 'badge-buy' : 'badge-sell'}`}>
                                            {order.side}
                                        </span>
                                    </td>
                                    <td className="muted">{order.type}</td>
                                    <td>{order.quantity}</td>
                                    <td>{order.type === 'MARKET' ? 'MKT' : fmt.price(order.price)}</td>
                                    <td>
                                        <span className={
                                            order.status === 'OPEN' ? 'up' :
                                                order.status === 'CANCELLED' ? 'down' :
                                                    'muted'
                                        }>
                                            {order.status}
                                        </span>
                                    </td>
                                    <td>
                                        {order.status === 'OPEN' && (
                                            <button
                                                className="btn btn-ghost"
                                                style={{ padding: '2px 8px', fontSize: 11 }}
                                                disabled={cancelMutation.isPending}
                                                onClick={() => cancelMutation.mutate(order.id)}
                                            >
                                                Cancel
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            )}
        </div>
    );
}

// ============================================================
// Lab page
// ============================================================
export default function Lab23Mutation() {
    return (
        <QueryClientProvider client={queryClient}>
            <div>
                <h2>Lab 2.3 — useMutation &amp; Optimistic Updates</h2>
                <p className="lab-description">
                    useMutation handles write operations. The optimistic pattern (onMutate → snapshot → update cache →
                    onError rollback → onSettled refetch) gives instant UI feedback with safe fallback.
                    Cancel an order and watch it disappear immediately — before the server responds.
                </p>

                <div className="section">
                    <PlaceOrderForm />
                </div>

                <div className="section">
                    <h3>Order List (optimistic cancel)</h3>
                    <OrderList />
                </div>
            </div>
        </QueryClientProvider>
    );
}
