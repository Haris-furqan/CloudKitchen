export function homeFor(role) {
  if (role === "staff") return "/kitchen/orders";
  if (role === "rider") return "/rider/available";
  return "/menu";
}

export default homeFor;
