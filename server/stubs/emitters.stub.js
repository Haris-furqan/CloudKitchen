/* DEV STUB: replace only the emitter export line in services/teamDeps.js when Haris merges socket/emitters.js. */

export function emitNewOrder(order) { console.debug('[stub socket] new-order', order?.id); }
export function emitStatusUpdate(orderId, status) { console.debug('[stub socket] status-update', orderId, status); }
export function emitReadyOrder(order) { console.debug('[stub socket] order-ready', order?.id); }
export function emitOrderTaken(orderId) { console.debug('[stub socket] order-taken', orderId); }
