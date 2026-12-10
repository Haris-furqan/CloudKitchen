// One place for money, date and order-number formats. Everyone uses these.

// formatMoney(1250) -> "Rs. 1,250". Accepts numbers or numeric strings (pg NUMERIC comes back as a string).
export const formatMoney = (n) =>
  "Rs. " + Math.round(Number(n) || 0).toLocaleString("en-US");

// formatDate("2026-12-10T10:00:00Z") -> "10 Dec 2026"
export const formatDate = (d) =>
  new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

// formatDateTime(...) -> "10 Dec, 15:00"
export const formatDateTime = (d) =>
  new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

// formatTime(...) -> "15:00"
export const formatTime = (d) =>
  new Date(d).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export const timeAgo = (d) => {
  const mins = Math.floor((Date.now() - new Date(d).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return mins + " min ago";
  const hrs = Math.floor(mins / 60);
  return hrs < 24 ? hrs + " h ago" : formatDate(d);
};

// orderNo(42) -> "#0042". Use it everywhere an order is named so customers, kitchen and riders say the same thing.
export const orderNo = (id) => "#" + String(id).padStart(4, "0");
