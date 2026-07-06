import { useState, useEffect, useCallback } from 'react';
import { fetchOrdersByStatus, updateOrderStatus } from '../api.js';

const NEXT_STATUS = { new: 'preparing', preparing: 'ready' };
const NEXT_LABEL  = { new: 'Start Preparing', preparing: 'Mark Ready' };

export default function EmployeeView() {
  const [orders,  setOrders]  = useState([]);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');
  const [actionErrors, setActionErrors] = useState({});   // orderId → error msg

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [newOrders, preparingOrders] = await Promise.all([
        fetchOrdersByStatus('new'),
        fetchOrdersByStatus('preparing'),
      ]);
      const combined = [...newOrders, ...preparingOrders]
        .sort((a, b) => a.id - b.id);
      setOrders(combined);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
    const interval = setInterval(loadOrders, 15_000);
    return () => clearInterval(interval);
  }, [loadOrders]);

  async function handleAdvance(orderId, nextStatus) {
    setActionErrors(prev => ({ ...prev, [orderId]: '' }));
    try {
      await updateOrderStatus(orderId, nextStatus);
      await loadOrders();
    } catch (err) {
      setActionErrors(prev => ({ ...prev, [orderId]: err.message }));
    }
  }

  return (
    <div data-testid="employee-orders" className="employee-view">
      <div className="view-header">
        <h2>👨‍🍳 Active Orders</h2>
        <button className="btn-secondary" onClick={loadOrders} disabled={loading}>
          {loading ? 'Loading…' : '↻ Refresh'}
        </button>
      </div>

      {error && <p className="error-banner">{error}</p>}

      {!loading && orders.length === 0 && (
        <p className="empty-msg">No active orders right now.</p>
      )}

      <div className="orders-grid">
        {orders.map(order => (
          <div key={order.id} className={`order-card status-${order.status}`}>
            <div className="order-card-header">
              <span className="order-id">Order #{order.id}</span>
              <span className={`status-badge status-${order.status}`}>
                {order.status === 'new' ? '🆕 New' : '👨‍🍳 Preparing'}
              </span>
            </div>

            <div className="order-customer">
              <strong>{order.customerName}</strong>
              <span>{order.phone}</span>
            </div>

            <ul className="order-pizzas">
              {order.pizzas.map((p, i) => (
                <li key={i}>
                  <span>{p.pizzaName} – {p.sizeName}</span>
                  {p.toppings.length > 0 && (
                    <span className="pizza-toppings">
                      + {p.toppings.map(t => t.name).join(', ')}
                    </span>
                  )}
                  <span className="pizza-price">₪{p.price.toFixed(2)}</span>
                </li>
              ))}
            </ul>

            <div className="order-total">
              Total: <strong>₪{order.totalPrice.toFixed(2)}</strong>
              {order.deliveryFee > 0 && (
                <span className="fee-tag"> (incl. ₪{order.deliveryFee} delivery)</span>
              )}
            </div>

            {actionErrors[order.id] && (
              <p className="field-error">{actionErrors[order.id]}</p>
            )}

            {NEXT_STATUS[order.status] && (
              <button
                className="btn-primary full-width"
                onClick={() => handleAdvance(order.id, NEXT_STATUS[order.status])}
              >
                {NEXT_LABEL[order.status]}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
