// ============================================================
// LAB 1.2 — useState & Event Handling
// ============================================================
//
// KEY CONCEPTS:
//   1. useState — local mutable state inside a component
//   2. Controlled inputs — input value driven by React state
//   3. Event handlers — synthetic events, SyntheticEvent types
//   4. Derived state — compute from state, never duplicate it
//   5. Immutable updates — never mutate state directly
//
// BACKEND ANALOGY:
//   useState  = a field on a class instance that triggers a re-render
//             on assignment (like a reactive property)
//   Controlled input = the component is the single source of truth
//             (no separate DOM state) — same as keeping state in your
//             service layer rather than letting the DB be the source
// ============================================================

import { useState } from 'react';
import type { Order, OrderSide, OrderType } from '../../types';
import { fmt } from '../../types';

// ------------------------------------------------------------------
// The shape of our form state.
// Rule: derive `total` — don't store it as a separate state field.
// ------------------------------------------------------------------
interface OrderFormState {
    symbol: string;
    side: OrderSide;
    type: OrderType;
    quantity: string;   // string while editing; parse to number on submit
    price: string;
}

const INITIAL_FORM: OrderFormState = {
    symbol: 'BTCUSDT',
    side: 'BUY',
    type: 'LIMIT',
    quantity: '',
    price: '',
};

// ------------------------------------------------------------------
// OrderForm — demonstrates controlled inputs + useState
// ------------------------------------------------------------------
function OrderForm({ onSubmit }: { onSubmit: (order: Order) => void }) {
    // useState<T>(initial) → [currentValue, setterFunction]
    // Every call to the setter causes a re-render with the new value.
    const [form, setForm] = useState<OrderFormState>(INITIAL_FORM);
    const [error, setError] = useState<string | null>(null);

    // Derived value — computed on every render, NO separate useState
    const qty = parseFloat(form.quantity) || 0;
    const price = parseFloat(form.price) || 0;
    const total = qty * (form.type === 'MARKET' ? 0 : price);

    // ------------------------------------------------------------------
    // Generic field updater — handles all text inputs in one handler.
    // This avoids writing a separate onChange for every field.
    // TypeScript keyof ensures we can only set valid field names.
    // ------------------------------------------------------------------
    function handleField(field: keyof OrderFormState, value: string) {
        // IMPORTANT: never mutate state; always create a new object
        setForm(prev => ({ ...prev, [field]: value }));
        setError(null);
    }

    function handleSubmit(e: React.FormEvent) {
        // Prevent the default browser form submission (page reload)
        e.preventDefault();

        // Validation at the boundary — same principle as backend input validation
        if (!qty || qty <= 0) { setError('Quantity must be > 0'); return; }
        if (form.type === 'LIMIT' && (!price || price <= 0)) {
            setError('Price required for LIMIT orders');
            return;
        }

        const order: Order = {
            id: crypto.randomUUID(),
            symbol: form.symbol,
            side: form.side,
            type: form.type,
            quantity: qty,
            price: form.type === 'MARKET' ? 0 : price,
            status: 'PENDING',
            createdAt: Date.now(),
        };

        onSubmit(order);
        setForm(INITIAL_FORM);  // reset form after submit
    }

    return (
        <form className="card" onSubmit={handleSubmit}>
            <div className="flex-between mb-16">
                <h3>Place Order</h3>
                {/* Side toggle — demonstrates conditional className */}
                <div className="flex">
                    {(['BUY', 'SELL'] as const).map(side => (
                        <button
                            key={side}
                            type="button"   // IMPORTANT: prevents form submission
                            className={`btn ${side === 'BUY' ? 'btn-buy' : 'btn-sell'}`}
                            style={{ opacity: form.side === side ? 1 : 0.35 }}
                            onClick={() => handleField('side', side)}
                        >
                            {side}
                        </button>
                    ))}
                </div>
            </div>

            <div className="form-grid">
                <div>
                    <label>Symbol</label>
                    <select
                        value={form.symbol}
                        // onChange gives you a SyntheticEvent — access value via e.target.value
                        onChange={e => handleField('symbol', e.target.value)}
                    >
                        {['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'BNBUSDT'].map(s => (
                            <option key={s} value={s}>{s}</option>
                        ))}
                    </select>
                </div>

                <div>
                    <label>Order Type</label>
                    <select value={form.type} onChange={e => handleField('type', e.target.value as OrderType)}>
                        <option value="LIMIT">Limit</option>
                        <option value="MARKET">Market</option>
                    </select>
                </div>

                <div>
                    <label>Quantity</label>
                    <input
                        type="number"
                        placeholder="0.00"
                        min="0"
                        step="any"
                        value={form.quantity}
                        onChange={e => handleField('quantity', e.target.value)}
                    />
                </div>

                {/* Conditional rendering: only show price for LIMIT orders */}
                {form.type === 'LIMIT' && (
                    <div>
                        <label>Price (USDT)</label>
                        <input
                            type="number"
                            placeholder="0.00"
                            min="0"
                            step="any"
                            value={form.price}
                            onChange={e => handleField('price', e.target.value)}
                        />
                    </div>
                )}
            </div>

            {/* Derived state displayed — never duplicated in useState */}
            {form.type === 'LIMIT' && qty > 0 && price > 0 && (
                <div className="muted" style={{ marginTop: 12, fontSize: 12 }}>
                    Total ≈ {fmt.price(total)} USDT
                </div>
            )}

            {error && <div className="error" style={{ marginTop: 12 }}>{error}</div>}

            <button
                className={`btn w-full ${form.side === 'BUY' ? 'btn-buy' : 'btn-sell'}`}
                type="submit"
                style={{ marginTop: 16 }}
            >
                {form.side} {form.symbol}
            </button>
        </form>
    );
}

// ------------------------------------------------------------------
// Order list — demonstrates rendering a list of state items
// ------------------------------------------------------------------
function OrderList({ orders, onCancel }: { orders: Order[]; onCancel: (id: string) => void }) {
    if (orders.length === 0) {
        return <div className="empty-state">No orders yet. Place one above.</div>;
    }

    return (
        <div className="card">
            <table>
                <thead>
                    <tr><th>Symbol</th><th>Side</th><th>Type</th><th>Qty</th><th>Price</th><th>Status</th><th></th></tr>
                </thead>
                <tbody>
                    {orders.map(order => (
                        <tr key={order.id}>
                            <td>{order.symbol}</td>
                            <td><span className={`badge ${order.side === 'BUY' ? 'badge-buy' : 'badge-sell'}`}>{order.side}</span></td>
                            <td className="muted">{order.type}</td>
                            <td>{order.quantity}</td>
                            <td>{order.type === 'MARKET' ? 'MKT' : fmt.price(order.price)}</td>
                            <td className="muted">{order.status}</td>
                            <td>
                                {order.status === 'PENDING' && (
                                    <button className="btn btn-ghost" style={{ padding: '2px 8px', fontSize: 11 }}
                                        onClick={() => onCancel(order.id)}>
                                        Cancel
                                    </button>
                                )}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

// ------------------------------------------------------------------
// Lab page — parent component that owns the orders state
//
// KEY INSIGHT: state "lives" in the lowest common ancestor of all
// components that need it. OrderForm creates orders; OrderList
// displays them — their shared ancestor is Lab02State.
// ------------------------------------------------------------------
export default function Lab02State() {
    // useState with an array — common for list data
    const [orders, setOrders] = useState<Order[]>([]);

    // Adding an item: spread existing array, append new item (immutable pattern)
    function handleSubmit(order: Order) {
        setOrders(prev => [...prev, order]);
    }

    // Updating an item: map over array, replace matching item (immutable)
    function handleCancel(id: string) {
        setOrders(prev =>
            prev.map(o => o.id === id ? { ...o, status: 'CANCELLED' } : o)
        );
    }

    return (
        <div>
            <h2>Lab 1.2 — useState &amp; Event Handling</h2>
            <p className="lab-description">
                useState is the basic unit of reactivity. The key rules: (1) never mutate state directly —
                always create new objects/arrays; (2) derive what you can, don't over-store;
                (3) lift state to the lowest common ancestor that needs it.
            </p>

            <div className="section">
                <OrderForm onSubmit={handleSubmit} />
            </div>

            <div className="section">
                <h3>Orders ({orders.length})</h3>
                <OrderList orders={orders} onCancel={handleCancel} />
            </div>
        </div>
    );
}
