export function cleanPhone(phone) {
  if (typeof phone !== "string") return "";

  // remove spaces, dashes, dots and brackets
  let p = phone.trim().replace(/[\s\-().]/g, "");

  if (p.startsWith("+92")) p = "0" + p.slice(3);
  else if (p.startsWith("0092")) p = "0" + p.slice(4);
  else if (p.startsWith("92") && p.length === 12) p = "0" + p.slice(2);

  return p;
}

export const isValidPhone = (p) => /^03\d{9}$/.test(p);