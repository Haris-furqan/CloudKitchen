// Order status words shown to people. Same words on every screen.

export const STATUS_LABELS = {
  placed: "Placed",
  accepted: "Accepted",
  ready: "Ready",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  completed: "Completed",
  cancelled: "Cancelled",
  rejected: "Rejected",
  // payment_status values
  pending: "Cash pending",
  paid: "Paid",
  // stock values
  ok: "In stock",
  low: "Low stock",
  out: "Out of stock",
};

// The happy path, in order. cancelled and rejected are end states outside this line.
export const ORDER_FLOW = ["placed", "accepted", "ready", "out_for_delivery", "delivered", "completed"];

export const END_STATES = ["completed", "cancelled", "rejected"];

// One line for the customer under the current step.
export const STATUS_HINTS = {
  placed: "Waiting for the kitchen to accept your order.",
  accepted: "The kitchen is cooking your food.",
  ready: "Packed and waiting for a rider.",
  out_for_delivery: "Your rider is on the way. Keep cash ready.",
  delivered: "Delivered. Tap Received once you have your food.",
  completed: "You received this order.",
  cancelled: "This order was cancelled.",
  rejected: "The kitchen could not take this order.",
};

export const statusLabel = (s) => STATUS_LABELS[s] ?? String(s ?? "").replaceAll("_", " ");
