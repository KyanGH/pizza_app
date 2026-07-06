import { useState, useEffect, useCallback } from 'react';
import { fetchOrdersByStatus, updateOrderStatus } from '../api.js';

export default function DeliveryView() {
  const [orders,  setOrders]  = useState([]);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');
  const [actionErrors, setActionErrors] = useState({});

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const readyOrders = await fetchOrdersByStatus('ready');
      setOrders(readyOrders.sort((a, b) => a.id - b.id));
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

  async function handleDeliver(orderId) {
    setActionErrors(prev => ({ ...prev, [orderId]: '' }));
    try {
      await updateOrderStatus(orderId, 'delivered');
      await loadOrders();
    } catch (err) {
      setActionErrors(prev => ({ ...prev, [orderId]: err.message }));
    }
  }

  return (
    <div data-testid="delivery-orders" className="delivery-view">
      <div className="view-header">
        <h2>🚚 Ready for Delivery</h2>
        <button className="btn-secondary" onClick={loadOrders} disabled={loading}>
          {loading ? 'Loading…' : '↻ Refresh'}
        </button>
      </div>

      {error && <p className="error-banner">{error}</p>}

      {!loading && orders.length === 0 && (
        <p className="empty-msg">No orders ready for delivery right now.</p>
      )}

      <div className="orders-grid">
        {orders.map(order => (
          <div key={order.id} className="order-card status-ready">
            <div className="order-card-header">
              <span className="order-id">Order #{order.id}</span>
              <span className="status-badge status-ready">✅ Ready</span>
            </div>

            <div className="delivery-details">
              <div className="detail-row">
                <span className="detail-label">Customer</span>
                <strong>{order.customerName}</strong>
              </div>
              <div className="detail-row">
                <span className="detail-label">Phone</span>
                <a href={`tel:${order.phone}`}>{order.phone}</a>
              </div>
              <div className="detail-row">
                <span className="detail-label">Address</span>
                <strong>{order.deliveryAddress}</strong>
              </div>
              <div className="detail-row">
                <span className="detail-label">Total</span>
                <strong>₪{order.totalPrice.toFixed(2)}</strong>
              </div>
            </div>

            {actionErrors[order.id] && (
              <p className="field-error">{actionErrors[order.id]}</p>
            )}

            <button
              className="btn-primary full-width deliver-btn"
              onClick={() => handleDeliver(order.id)}
            >
              ✓ Mark as Delivered
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
