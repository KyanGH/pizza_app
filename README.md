# Pizza Ordering System

## Students

| #   | Full Name      | ID Number   |
| --- | -------------- | ----------- |
| 1   | [Kyan Azaizeh] | [212794432] |

## Repository

[GitHub link — https://github.com/KyanGH/pizza_app.git]

---

## Installation & Running

### Server (port 3001)

```bash
cd server
npm install
npm start          # production
npm run dev        # development (nodemon, auto-restart)
```

### Client (port 5173)

```bash
cd client
npm install
npm run dev        # development server
npm run build      # production build
```

> The client proxies all `/api` requests to `http://localhost:3001`.  
> Start the server **before** the client.

---

## Project Structure

```
pizza_app_<212794432>/
├── server/
│   ├── index.js          # Express server — all routes, validation, business logic
│   └── package.json
├── client/
│   ├── index.html
│   ├── vite.config.js    # Proxy /api → localhost:3001
│   ├── package.json
│   └── src/
│       ├── main.jsx
│       ├── App.jsx        # Navigation between views
│       ├── App.css        # All styles
│       ├── api.js         # Fetch helpers for every endpoint
│       └── views/
│           ├── CustomerView.jsx   # Menu · Cart · Summary · Checkout · Tracking
│           ├── EmployeeView.jsx   # Active orders + status advancement
│           └── DeliveryView.jsx   # Ready orders + delivery confirmation
└── README.md
```

---

## Where Is the Price Calculated and Why?

The total price is calculated **entirely on the server** (`server/index.js`, `POST /api/orders`).

The client only shows an **estimated** price in the order-summary panel (same formula, but client-side and clearly labelled "Estimated"). The final, authoritative total shown in the order confirmation always comes from the server response.

**Why server-side?**  
Trusting price data sent from the browser is a security vulnerability — any user could tamper with it. The server is the single source of truth: it looks up every pizza, size, and topping in its own menu data, sums the prices, and then applies business rules (including the personal delivery-fee rule).

---

## Personal Rule — Last Digit of Submitter ID: **2**

**Rule:** Orders with a subtotal below ₪80 incur a ₪15 delivery fee.  
The subtotal is calculated from pizzas + sizes + toppings **before** the fee is added.

**Where it is implemented:**

- **Server:** `server/index.js`, near the end of the `POST /api/orders` handler:

  ```js
  const deliveryFee = subtotal < FREE_DELIVERY_THRESHOLD ? DELIVERY_FEE : 0;
  const totalPrice = subtotal + deliveryFee;
  ```

  The constants `FREE_DELIVERY_THRESHOLD = 80` and `DELIVERY_FEE = 15` are defined at the top of the file.

- **Client (informational only):** `CustomerView.jsx` shows the same estimate in the order-summary panel so the customer sees it before placing the order. The value displayed in the confirmation always comes from the server.

---

## Changes from Exercise 1

No structural changes to the class or sequence diagrams were necessary.  
Minor naming adjustments: the UML used `orderId / pizzaId / toppingId` as generic identifiers; in the implementation these are string slugs (`margherita`, `large`, `olives`) which is simpler than auto-increment IDs for a menu-based system.

The `Delivery` class from the UML is not a separate data object in this implementation — delivery information (address) lives directly on the `Order` to keep the in-memory model simple, as allowed by the exercise instructions.

---

## Short Questions

**Q1 — Difference between client and server?**  
The client (React) runs in the browser and is responsible for displaying information and collecting user input. The server (Node/Express) runs on the backend, validates all input, calculates prices, stores orders in memory, and enforces the status machine. The client trusts nothing it computes itself — all critical logic lives on the server.

**Q2 — Where is the total price calculated and why?**  
On the server. See the section above.

**Q3 — What happens when the client sends an invalid order?**  
The server returns HTTP 400 with a JSON `{ "error": "..." }` message describing exactly what is wrong (missing field, invalid pizza ID, too many toppings, etc.). The client catches this and displays the error message inside the order-summary panel so the user can correct it.

**Q4 — What happens after simulated payment succeeds?**  
The server creates the order with `status: "new"` and `paymentStatus: "paid"`, assigns it a unique ID, and returns the full order object with the server-calculated total. The client clears the cart, shows the confirmation banner with the server's total, and pre-fills the tracking field with the new order ID.

**Q5 — What is the personal rule?**  
Last digit **2**: a ₪15 delivery fee is added when the order subtotal (pizzas + sizes + toppings) is below ₪80.

**Q6 — What was the hardest part?**  
Designing the status transition validation on the server so that skipping a step (`new → ready`) or reversing a step (`ready → preparing`) both return 409 with a clear error message, while keeping the logic simple enough to be readable.

**Q7 — One design decision and why?**  
We chose to keep all orders in a single flat in-memory array rather than separate structures per status. Filtering by status happens at query time with `Array.filter`. This keeps the code simple and makes it easy to list all orders or a specific subset without synchronising multiple collections.
