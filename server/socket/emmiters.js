import { getIo } from "./index.js";

// Sends an event to one or more rooms. If sockets are not running
// (scripts, tests), it does nothing instead of crashing the caller.
function emit(rooms, event, payload) {
  const io = getIo();
  if (!io) return;
  let target = io;
  for (const room of rooms) target = target.to(room);
  target.emit(event, payload);
}

// Order object shape from the README. Staff screens add the card.
export const emitNewOrder = (order) => emit(["kitchen"], "new-order", order);

// Customer tracking page and kitchen both hear status changes.
export const emitStatusUpdate = (orderId, status) =>
  emit([`order-${orderId}`, "kitchen"], "status-update", { orderId, status });

// Riders see a new ready order.
export const emitReadyOrder = (order) => emit(["riders"], "order-ready", order);

// Another rider claimed it: remove it from all rider lists.
export const emitOrderTaken = (orderId) =>
  emit(["riders"], "order-taken", { orderId });

export const emitLowStock = (ingredient) =>
  emit(["kitchen"], "low-stock", {
    id: ingredient.id,
    name: ingredient.name,
    stock_qty: ingredient.stock_qty,
    low_stock_threshold: ingredient.low_stock_threshold,
    unit: ingredient.unit,
  });

export const emitRiderMoved = (orderId, lat, lng) =>
  emit([`order-${orderId}`], "rider-moved", { orderId, lat, lng });