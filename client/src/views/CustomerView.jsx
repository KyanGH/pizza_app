import { useState, useEffect } from 'react';
import { fetchMenu, createOrder, fetchOrder } from '../api.js';

const STATUS_LABELS = {
  new:       '🆕 New',
  preparing: '👨‍🍳 Preparing',
  ready:     '✅ Ready for Delivery',
  delivered: '🚚 Delivered',
};

// Personal rule (submitter ID ends in 2):
// Orders with subtotal < ₪80 have a ₪15 delivery fee.
const DELIVERY_FEE = 15;
const FREE_DELIVERY_THRESHOLD = 80;

function calcEstimatedFee(subtotal) {
  return subtotal > 0 && subtotal < FREE_DELIVERY_THRESHOLD ? DELIVERY_FEE : 0;
}

export default function CustomerView() {
  // --- Menu ---
  const [menu, setMenu]           = useState(null);
  const [menuError, setMenuError] = useState('');

  // --- Pizza builder ---
  const [selPizzaId,   setSelPizzaId]   = useState('');
  const [selSizeId,    setSelSizeId]    = useState('');
  const [selToppings,  setSelToppings]  = useState([]);
  const [builderError, setBuilderError] = useState('');

  // --- Cart ---
  const [cart, setCart] = useState([]);

  // --- Checkout form ---
  const [customerName,     setCustomerName]     = useState('');
  const [phone,            setPhone]            = useState('');
  const [deliveryAddress,  setDeliveryAddress]  = useState('');
  const [checkoutError,    setCheckoutError]    = useState('');
  const [placingOrder,     setPlacingOrder]     = useState(false);

  // --- Confirmed order (from server) ---
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  // --- Order tracking ---
  const [trackInput,    setTrackInput]    = useState('');
  const [trackedOrder,  setTrackedOrder]  = useState(null);
  const [trackingError, setTrackingError] = useState('');

  useEffect(() => {
    fetchMenu()
      .then(setMenu)
      .catch(() => setMenuError('⚠️ Could not load menu. Is the server running on port 3001?'));
  }, []);

  // ── Derived values ──────────────────────────────────────────────────────────

  const estimatedSubtotal = cart.reduce((s, item) => s + item.estimatedPrice, 0);
  const estimatedFee      = calcEstimatedFee(estimatedSubtotal);
  const estimatedTotal    = estimatedSubtotal + estimatedFee;

  const currentPizzaObj  = menu?.pizzas.find(p => p.id === selPizzaId);
  const currentSizeObj   = menu?.sizes.find(s => s.id === selSizeId);
  const currentToppingObjs = selToppings.map(tid => menu?.toppings.find(t => t.id === tid));
  const currentItemPreview =
    currentPizzaObj && currentSizeObj
      ? currentPizzaObj.price +
        currentSizeObj.extra +
        currentToppingObjs.reduce((s, t) => s + (t?.price ?? 0), 0)
      : null;

  // ── Handlers ────────────────────────────────────────────────────────────────

  function selectPizza(id) {
    setSelPizzaId(id);
    setSelSizeId('');
    setSelToppings([]);
    setBuilderError('');
  }

  function toggleTopping(tid) {
    setSelToppings(prev =>
      prev.includes(tid)
        ? prev.filter(t => t !== tid)
        : prev.length < 3
          ? [...prev, tid]
          : prev
    );
  }

  function addToCart() {
    if (!selPizzaId) { setBuilderError('Please choose a pizza.'); return; }
    if (!selSizeId)  { setBuilderError('Please choose a size.'); return; }

    const pizza    = menu.pizzas.find(p => p.id === selPizzaId);
    const size     = menu.sizes.find(s => s.id === selSizeId);
    const toppings = selToppings.map(tid => menu.toppings.find(t => t.id === tid));

    const estimatedPrice =
      pizza.price + size.extra + toppings.reduce((s, t) => s + t.price, 0);

    setCart(prev => [
      ...prev,
      {
        pizzaId:      pizza.id,
        pizzaName:    pizza.name,
        sizeId:       size.id,
        sizeName:     size.name,
        toppings:     selToppings,
        toppingNames: toppings.map(t => t.name),
        estimatedPrice,
      },
    ]);

    setSelPizzaId('');
    setSelSizeId('');
    setSelToppings([]);
    setBuilderError('');
  }

  function removeCartItem(index) {
    setCart(prev => prev.filter((_, i) => i !== index));
  }

  async function handleCheckout() {
    setCheckoutError('');
    if (cart.length === 0)            { setCheckoutError('Your cart is empty.'); return; }
    if (!customerName.trim())         { setCheckoutError('Please enter your name.'); return; }
    if (!phone.trim())                { setCheckoutError('Please enter your phone number.'); return; }
    if (!deliveryAddress.trim())      { setCheckoutError('Please enter your delivery address.'); return; }

    setPlacingOrder(true);
    try {
      const order = await createOrder({
        customerName:    customerName.trim(),
        phone:           phone.trim(),
        deliveryAddress: deliveryAddress.trim(),
        pizzas: cart.map(item => ({
          pizzaId:  item.pizzaId,
          sizeId:   item.sizeId,
          toppings: item.toppings,
        })),
      });
      setConfirmedOrder(order);
      setCart([]);
      setCustomerName('');
      setPhone('');
      setDeliveryAddress('');
      // pre-fill tracking with the new order ID
      setTrackInput(String(order.id));
      setTrackedOrder(null);
    } catch (err) {
      setCheckoutError(err.message);
    } finally {
      setPlacingOrder(false);
    }
  }

  async function handleTrack() {
    const id = trackInput.trim();
    if (!id) return;
    try {
      const order = await fetchOrder(Number(id));
      setTrackedOrder(order);
      setTrackingError('');
    } catch (err) {
      setTrackingError(err.message);
      setTrackedOrder(null);
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  if (menuError) return <div className="error-banner">{menuError}</div>;
  if (!menu)     return <div className="loading">Loading menu…</div>;

  return (
    <div className="customer-view">

      {/* ── Three-column layout ────────────────────────────────────────────── */}
      <div className="customer-columns">

        {/* ── Column 1: Menu ─────────────────────────────────────────────── */}
        <section data-testid="menu-list" className="panel menu-panel">
          <h2 className="panel-title">Menu</h2>

          <h3 className="sub-heading">Choose Pizza</h3>
          <div className="pizza-grid">
            {menu.pizzas.map(p => (
              <div
                key={p.id}
                className={`pizza-card ${selPizzaId === p.id ? 'selected' : ''}`}
                onClick={() => selectPizza(p.id)}
              >
                <span className="pizza-emoji">🍕</span>
                <strong>{p.name}</strong>
                <span className="pizza-base-price">from ₪{p.price}</span>
              </div>
            ))}
          </div>

          {selPizzaId && (
            <>
              <h3 className="sub-heading">Choose Size</h3>
              <div className="size-row">
                {menu.sizes.map(s => (
                  <button
                    key={s.id}
                    className={`size-btn ${selSizeId === s.id ? 'selected' : ''}`}
                    onClick={() => setSelSizeId(s.id)}
                  >
                    {s.name}
                    <small>{s.extra > 0 ? ` +₪${s.extra}` : ' free'}</small>
                  </button>
                ))}
              </div>

              <h3 className="sub-heading">
                Add Toppings
                <span className="max-note"> (max 3, {selToppings.length}/3 chosen)</span>
              </h3>
              <div className="toppings-grid">
                {menu.toppings.map(t => {
                  const checked   = selToppings.includes(t.id);
                  const maxed     = !checked && selToppings.length >= 3;
                  return (
                    <label
                      key={t.id}
                      className={`topping-chip ${checked ? 'checked' : ''} ${maxed ? 'disabled' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={maxed}
                        onChange={() => toggleTopping(t.id)}
                      />
                      {t.name}
                      <span className="chip-price"> +₪{t.price}</span>
                    </label>
                  );
                })}
              </div>

              {currentItemPreview !== null && (
                <p className="item-preview">This pizza: <strong>₪{currentItemPreview.toFixed(2)}</strong></p>
              )}
            </>
          )}

          {builderError && <p className="field-error">{builderError}</p>}

          <button
            className="btn-primary mt-1"
            onClick={addToCart}
            disabled={!selPizzaId || !selSizeId}
          >
            + Add to Cart
          </button>
        </section>

        {/* ── Column 2: Cart ──────────────────────────────────────────────── */}
        <section data-testid="cart" className="panel cart-panel">
          <h2 className="panel-title">Cart</h2>

          {cart.length === 0 ? (
            <p className="empty-msg">Your cart is empty. Pick a pizza from the menu!</p>
          ) : (
            <ul className="cart-list">
              {cart.map((item, i) => (
                <li key={i} className="cart-item">
                  <div className="cart-item-info">
                    <strong>{item.pizzaName}</strong>
                    <span className="tag">{item.sizeName}</span>
                    {item.toppingNames.length > 0 && (
                      <span className="cart-toppings">{item.toppingNames.join(' · ')}</span>
                    )}
                  </div>
                  <div className="cart-item-right">
                    <span className="cart-price">₪{item.estimatedPrice.toFixed(2)}</span>
                    <button className="remove-btn" onClick={() => removeCartItem(i)}>✕</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ── Column 3: Summary + Form + Checkout ─────────────────────────── */}
        <section data-testid="order-summary-panel" className="panel summary-panel">
          <h2 className="panel-title">Order Summary</h2>

          {cart.length === 0 ? (
            <p className="empty-msg">No items yet.</p>
          ) : (
            <div className="summary-lines">
              {cart.map((item, i) => (
                <div key={i} className="summary-row">
                  <span>{item.pizzaName} ({item.sizeName})</span>
                  <span>₪{item.estimatedPrice.toFixed(2)}</span>
                </div>
              ))}
              <div className="summary-divider" />
              <div className="summary-row">
                <span>Subtotal</span>
                <span>₪{estimatedSubtotal.toFixed(2)}</span>
              </div>
              {estimatedFee > 0 && (
                <div className="summary-row fee-row">
                  <span>
                    Delivery fee
                    <small className="fee-note"> (subtotal below ₪{FREE_DELIVERY_THRESHOLD})</small>
                  </span>
                  <span>₪{estimatedFee.toFixed(2)}</span>
                </div>
              )}
              <div className="summary-row total-row">
                <strong>Estimated Total</strong>
                <strong>₪{estimatedTotal.toFixed(2)}</strong>
              </div>
            </div>
          )}

          <div className="customer-form">
            <h3 className="sub-heading mt-1">Delivery Details</h3>
            <input
              className="form-input"
              placeholder="Full Name *"
              value={customerName}
              onChange={e => setCustomerName(e.target.value)}
            />
            <input
              className="form-input"
              placeholder="Phone *"
              value={phone}
              onChange={e => setPhone(e.target.value)}
            />
            <input
              className="form-input"
              placeholder="Delivery Address *"
              value={deliveryAddress}
              onChange={e => setDeliveryAddress(e.target.value)}
            />
          </div>

          {checkoutError && <p className="field-error">{checkoutError}</p>}

          <button
            data-testid="checkout-button"
            className="btn-primary checkout-btn"
            onClick={handleCheckout}
            disabled={placingOrder}
          >
            {placingOrder ? 'Placing Order…' : '💳 Place Order & Pay'}
          </button>
          <p className="payment-note">💡 Simulated payment — no real charges made</p>
        </section>
      </div>

      {/* ── Order Confirmation ─────────────────────────────────────────────── */}
      {confirmedOrder && (
        <div data-testid="order-confirmation" className="confirmation-banner">
          <h2>✅ Order Confirmed!</h2>
          <div className="confirmation-grid">
            <div><span>Order #</span><strong>{confirmedOrder.id}</strong></div>
            <div><span>Status</span><strong>{STATUS_LABELS[confirmedOrder.status]}</strong></div>
            <div><span>Customer</span><strong>{confirmedOrder.customerName}</strong></div>
            <div><span>Phone</span><strong>{confirmedOrder.phone}</strong></div>
            <div><span>Address</span><strong>{confirmedOrder.deliveryAddress}</strong></div>
            {confirmedOrder.deliveryFee > 0 && (
              <div><span>Delivery fee</span><strong>₪{confirmedOrder.deliveryFee.toFixed(2)}</strong></div>
            )}
            <div className="confirmed-total">
              <span>Final Total (from server)</span>
              <strong>₪{confirmedOrder.totalPrice.toFixed(2)}</strong>
            </div>
          </div>
          <p className="track-hint">Track your order below using order # {confirmedOrder.id} 👇</p>
        </div>
      )}

      {/* ── Order Tracking ─────────────────────────────────────────────────── */}
      <div className="panel tracking-panel">
        <h2 className="panel-title">Track Your Order</h2>
        <div className="tracking-row">
          <input
            className="form-input track-input"
            placeholder="Enter order number (e.g. 1)"
            value={trackInput}
            onChange={e => setTrackInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleTrack()}
          />
          <button className="btn-secondary" onClick={handleTrack}>Track</button>
        </div>

        {trackingError && <p className="field-error">{trackingError}</p>}

        {trackedOrder && (
          <div className="tracked-result">
            <div className={`status-badge status-${trackedOrder.status}`}>
              {STATUS_LABELS[trackedOrder.status] ?? trackedOrder.status}
            </div>
            <p>
              Order <strong>#{trackedOrder.id}</strong> for{' '}
              <strong>{trackedOrder.customerName}</strong>
            </p>
            <p>Total: ₪{trackedOrder.totalPrice.toFixed(2)}</p>
          </div>
        )}
      </div>
    </div>
  );
}
