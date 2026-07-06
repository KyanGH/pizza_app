const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export const fetchMenu = () =>
  request('/menu');

export const createOrder = (body) =>
  request('/orders', { method: 'POST', body: JSON.stringify(body) });

export const fetchOrder = (id) =>
  request(`/orders/${id}`);

export const fetchOrdersByStatus = (status) =>
  request(`/orders?status=${status}`);

export const updateOrderStatus = (id, status) =>
  request(`/orders/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
