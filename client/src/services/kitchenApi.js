// Every API call used by Haris's kitchen pages lives here.
// If Ahsan's api.js works differently, this is the ONLY file to adjust.
import * as apiModule from "../api";

const api = apiModule.default ?? apiModule.api;

// Works whether api.js returns the parsed JSON or an axios-style { data, status }.
const unwrap = (r) => (r && typeof r === "object" && "data" in r && "status" in r ? r.data : r);

const qs = (params = {}) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== "" && v != null) p.set(k, v);
  });
  const s = p.toString();
  return s ? "?" + s : "";
};

// ---- kitchen orders ----
export const getKitchenOrders = async () => unwrap(await api.get("/api/kitchen/orders")).orders;
export const setOrderStatus = async (id, body) => unwrap(await api.patch(`/api/orders/${id}/status`, body));

// ---- ingredients ----
export const getIngredients = async () => unwrap(await api.get("/api/ingredients")).ingredients;
export const addIngredient = async (body) => unwrap(await api.post("/api/ingredients", body)).ingredient;
export const updateIngredient = async (id, body) => unwrap(await api.patch(`/api/ingredients/${id}`, body)).ingredient;
export const restockIngredient = async (id, qty) => unwrap(await api.post(`/api/ingredients/${id}/restock`, { qty })).ingredient;
export const logWastage = async (id, qty) => unwrap(await api.post(`/api/ingredients/${id}/wastage`, { qty })).ingredient;

// ---- stock log ----
export const getStockMovements = async (filters) => unwrap(await api.get("/api/stock-movements" + qs(filters))).movements;

// ---- menu + recipes ----
export const getMenuItems = async () => {
  const d = unwrap(await api.get("/api/menu?all=true"));
  return Array.isArray(d) ? d : d.items ?? d.menu ?? d.menu_items ?? [];
};
export const getRecipe = async (menuItemId) => unwrap(await api.get(`/api/recipes/${menuItemId}`)).items;
export const saveRecipe = async (menuItemId, items) => unwrap(await api.put(`/api/recipes/${menuItemId}`, { items })).items;

// ---- staff ----
export const getStaff = async () => unwrap(await api.get("/api/staff")).staff;
export const addStaff = async (body) => unwrap(await api.post("/api/staff", body)).staff;