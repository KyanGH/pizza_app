const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// ─── Menu Data ───────────────────────────────────────────────────────────────

const MENU = {
  pizzas: [
    { id: 'margherita', name: 'Margherita', price: 35 },
    { id: 'vegetarian', name: 'Vegetarian', price: 39 },
    { id: 'pepperoni', name: 'Pepperoni', price: 42 },
  ],
  sizes: [
    { id: 'small',  name: 'Small',  extra: 0  },
    { id: 'medium', name: 'Medium', extra: 8  },
    { id: 'large',  name: 'Large',  extra: 15 },
  ],
  toppings: [
    { id: 'olives',       name: 'Olives',       price: 4   },
    { id: 'mushrooms',    name: 'Mushrooms',    price: 4   },
    { id: 'corn',         name: 'Corn',         price: 4   },
    { id: 'onion',        name: 'Onion',        price: 4.5 },
    { id: 'extra_cheese', name: 'Extra Cheese', price: 3.5 },
  ],
};

// ─── In-Memory Storage ────────────────────────────────────────────────────────

let orders = [];
let nextId = 1;

// ─── Status Machine ───────────────────────────────────────────────────────────

// Status machine: each key maps to its only valid next state
const VALID_TRANSITIONS = {
  new:       'preparing',
  preparing: 'ready',
  ready:     'delivered',
};

const ALL_STATUSES = Object.keys(VALID_TRANSITIONS).concat(['delivered']);

// ─── Personal Rule: Digit 2 ───────────────────────────────────────────────────
// Orders with a subtotal (pizzas + sizes + toppings) below ₪80
// receive a ₪15 delivery fee on top.

const DELIVERY_FEE       = 15;
const FREE_DELIVERY_THRESHOLD = 80;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function findMenuItem(list, id) {
  return list.find(item => item.id === id) || null;
}

// ─── Routes ───────────────────────────────────────────────────────────────────

// GET /api/menu
app.get('/api/menu', (req, res) => {
  res.json(MENU);
});

// POST /api/orders
app.post('/api/orders', (req, res) => {
  const { customerName, phone, deliveryAddress, pizzas } = req.body;

  // --- Validate required top-level fields ---
  if (!customerName || typeof customerName !== 'string' || !customerName.trim()) {
    return res.status(400).json({ error: 'customerName is required' });
  }
  if (!phone || typeof phone !== 'string' || !phone.trim()) {
    return res.status(400).json({ error: 'phone is required' });
  }
  if (!deliveryAddress || typeof deliveryAddress !== 'string' || !deliveryAddress.trim()) {
    return res.status(400).json({ error: 'deliveryAddress is required' });
  }
  if (!pizzas || !Array.isArray(pizzas) || pizzas.length === 0) {
    return res.status(400).json({ error: 'pizzas must be a non-empty array' });
  }

  // --- Validate and price each pizza ---
  let subtotal = 0;
  const validatedPizzas = [];

  for (let i = 0; i < pizzas.length; i++) {
    const p = pizzas[i];

    const pizzaItem = findMenuItem(MENU.pizzas, p.pizzaId);
    if (!pizzaItem) {
      return res.status(400).json({ error: `Pizza #${i + 1}: invalid pizzaId "${p.pizzaId}"` });
    }

    const sizeItem = findMenuItem(MENU.sizes, p.sizeId);
    if (!sizeItem) {
      return res.status(400).json({ error: `Pizza #${i + 1}: invalid sizeId "${p.sizeId}"` });
    }

    const rawToppings = Array.isArray(p.toppings) ? p.toppings : [];

    if (rawToppings.length > 3) {
      return res.status(400).json({
        error: `Pizza #${i + 1} (${pizzaItem.name}): cannot have more than 3 toppings`,
      });
    }

    const validatedToppings = [];
    for (const tId of rawToppings) {
      const toppingItem = findMenuItem(MENU.toppings, tId);
      if (!toppingItem) {
        return res.status(400).json({
          error: `Pizza #${i + 1}: invalid topping ID "${tId}"`,
        });
      }
      validatedToppings.push(toppingItem);
    }

    const pizzaPrice =
      pizzaItem.price +
      sizeItem.extra +
      validatedToppings.reduce((sum, t) => sum + t.price, 0);

    subtotal += pizzaPrice;

    validatedPizzas.push({
      pizzaId:   pizzaItem.id,
      pizzaName: pizzaItem.name,
      sizeId:    sizeItem.id,
      sizeName:  sizeItem.name,
      toppings:  validatedToppings.map(t => ({ id: t.id, name: t.name, price: t.price })),
      price:     pizzaPrice,
    });
  }

  // --- Apply personal rule (digit 2): delivery fee if subtotal < ₪80 ---
  const deliveryFee  = subtotal < FREE_DELIVERY_THRESHOLD ? DELIVERY_FEE : 0;
  const totalPrice   = subtotal + deliveryFee;

  const order = {
    id:              nextId++,
    customerName:    customerName.trim(),
    phone:           phone.trim(),
    deliveryAddress: deliveryAddress.trim(),
    pizzas:          validatedPizzas,
    subtotal,
    deliveryFee,
    totalPrice,
    status:          'new',
    paymentStatus:   'paid',           // simulated — no real payment data stored
    createdAt:       new Date().toISOString(),
  };

  orders.push(order);
  return res.status(201).json(order);
});

// GET /api/orders   (optional ?status= filter)
app.get('/api/orders', (req, res) => {
  const { status } = req.query;

  if (status !== undefined) {
    if (!ALL_STATUSES.includes(status)) {
      return res.status(400).json({
        error: `Invalid status "${status}". Valid values: ${ALL_STATUSES.join(', ')}`,
      });
    }
    return res.json(orders.filter(o => o.status === status));
  }

  return res.json(orders);
});

// GET /api/orders/:id
app.get('/api/orders/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: 'Order ID must be a number' });

  const order = orders.find(o => o.id === id);
  if (!order) return res.status(404).json({ error: `Order ${id} not found` });

  return res.json(order);
});

// PATCH /api/orders/:id/status
app.patch('/api/orders/:id/status', (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: 'Order ID must be a number' });

  const order = orders.find(o => o.id === id);
  if (!order) return res.status(404).json({ error: `Order ${id} not found` });

  const { status } = req.body;
  if (!status) return res.status(400).json({ error: 'Request body must include a "status" field' });

  const expectedNext = VALID_TRANSITIONS[order.status];

  // delivered is a terminal state
  if (!expectedNext) {
    return res.status(409).json({
      error: `Order is already delivered and cannot be updated`,
    });
  }

  if (status !== expectedNext) {
    return res.status(409).json({
      error: `Invalid transition: "${order.status}" → "${status}". Next allowed status is "${expectedNext}"`,
    });
  }

  order.status = status;
  return res.json(order);
});

// ─── Start Server ─────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`Pizza server running on http://localhost:${PORT}`);
});
