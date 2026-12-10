export function normalizePhone(value = "") {
  const digits = String(value).replace(/\D/g, "");
  if (digits.startsWith("92") && digits.length === 12) return `0${digits.slice(2)}`;
  return digits;
}

export function isValidPhone(value) {
  return /^03\d{9}$/.test(normalizePhone(value));
}
