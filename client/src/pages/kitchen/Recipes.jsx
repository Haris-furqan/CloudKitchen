import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Trash2, UtensilsCrossed } from "lucide-react";
import {
  Button, Card, EmptyState, ErrorMessage, Input, PageHeader, Select, Spinner, useToast,
} from "../../components/ui";
import { getIngredients, getMenuItems, getRecipe, saveRecipe } from "../../services/kitchenApi";

let rowKey = 0;
const newRow = (ingredient_id = "", qty = "") => ({ key: ++rowKey, ingredient_id: String(ingredient_id), qty: String(qty) });
const snapshot = (rows) => JSON.stringify(rows.map((r) => [r.ingredient_id, r.qty]));

export default function Recipes() {
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const menuId = params.get("item") || "";

  const [menu, setMenu] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [rows, setRows] = useState([]);
  const [saved, setSaved] = useState("[]");
  const [loading, setLoading] = useState(true);
  const [loadingRecipe, setLoadingRecipe] = useState(false);
  const [error, setError] = useState("");
  const [recipeError, setRecipeError] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const loadBase = useCallback(async () => {
    try {
      setError("");
      const [m, i] = await Promise.all([getMenuItems(), getIngredients()]);
      setMenu(m);
      setIngredients(i);
    } catch (e) {
      setError(e.message || "Could not load the menu and ingredients.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBase();
  }, [loadBase]);

  const loadRecipe = useCallback(async (id) => {
    if (!id) {
      setRows([]);
      setSaved("[]");
      return;
    }
    setLoadingRecipe(true);
    setRecipeError("");
    setFormError("");
    try {
      const items = await getRecipe(id);
      const next = items.map((it) => newRow(it.ingredient_id, it.qty_required));
      setRows(next);
      setSaved(snapshot(next));
    } catch (e) {
      setRecipeError(e.message || "Could not load this recipe.");
    } finally {
      setLoadingRecipe(false);
    }
  }, []);

  useEffect(() => {
    loadRecipe(menuId);
  }, [menuId, loadRecipe]);

  const byId = useMemo(() => new Map(ingredients.map((i) => [String(i.id), i])), [ingredients]);
  const dirty = snapshot(rows) !== saved;
  const portionCost = rows.reduce((sum, r) => {
    const ing = byId.get(r.ingredient_id);
    return sum + (ing ? Number(ing.cost_per_unit) * (Number(r.qty) || 0) : 0);
  }, 0);

  const update = (key, patch) => setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const remove = (key) => setRows((list) => list.filter((r) => r.key !== key));
  const add = () => {
    const used = new Set(rows.map((r) => r.ingredient_id));
    const free = ingredients.find((i) => !used.has(String(i.id)));
    setRows((list) => [...list, newRow(free ? free.id : "")]);
  };

  async function save() {
    setFormError("");
    const seen = new Set();
    for (const r of rows) {
      if (!r.ingredient_id) return setFormError("Choose an ingredient for every row.");
      if (seen.has(r.ingredient_id)) return setFormError("An ingredient appears twice. Combine it into one row.");
      seen.add(r.ingredient_id);
      if (!(Number(r.qty) > 0)) return setFormError("Every quantity must be above 0.");
    }
    setSaving(true);
    try {
      const items = await saveRecipe(menuId, rows.map((r) => ({ ingredient_id: Number(r.ingredient_id), qty_required: Number(r.qty) })));
      const next = items.map((it) => newRow(it.ingredient_id, it.qty_required));
      setRows(next);
      setSaved(snapshot(next));
      toast.success("Recipe saved.");
    } catch (e) {
      setFormError(e.message || "Could not save the recipe.");
    } finally {
      setSaving(false);
    }
  }

  const choose = (e) => {
    const value = e.target.value;
    setParams(value ? { item: value } : {}, { replace: true });
  };

  return (
    <div className="px-4 py-6">
      <PageHeader title="Recipes" subtitle="What each menu item uses. Stock is deducted from these amounts when an order is placed." />

      {loading ? (
        <Spinner label="Loading..." />
      ) : error ? (
        <ErrorMessage message={error} onRetry={loadBase} />
      ) : menu.length === 0 ? (
        <EmptyState icon={UtensilsCrossed} title="No menu items yet" text="Add menu items first, then write their recipes here." />
      ) : (
        <div className="space-y-5">
          <Select
            label="Menu item"
            value={menuId}
            onChange={choose}
            options={[{ value: "", label: "Choose a menu item" }, ...menu.map((m) => ({ value: String(m.id), label: m.name }))]}
            className="max-w-md"
          />

          {!menuId ? (
            <EmptyState icon={UtensilsCrossed} title="Pick a menu item" text="Its recipe will appear here." />
          ) : loadingRecipe ? (
            <Spinner label="Loading recipe..." />
          ) : recipeError ? (
            <ErrorMessage message={recipeError} onRetry={() => loadRecipe(menuId)} />
          ) : (
            <Card className="space-y-4">
              {rows.length === 0 && (
                <p className="text-sm text-neutral-600">No ingredients yet. Orders for this item will not use any stock until you add some.</p>
              )}

              {rows.map((r, idx) => {
                const ing = byId.get(r.ingredient_id);
                return (
                  <div key={r.key} className="flex flex-wrap items-end gap-3">
                    <Select
                      label={idx === 0 ? "Ingredient" : undefined}
                      value={r.ingredient_id}
                      onChange={(e) => update(r.key, { ingredient_id: e.target.value })}
                      options={[{ value: "", label: "Choose ingredient" }, ...ingredients.map((i) => ({ value: String(i.id), label: i.name }))]}
                      className="min-w-[200px] flex-1"
                    />
                    <Input
                      label={idx === 0 ? `Quantity${ing ? ` (${ing.unit})` : ""}` : undefined}
                      aria-label={`Quantity${ing ? ` in ${ing.unit}` : ""}`}
                      type="number" inputMode="decimal" min="0" step="any"
                      value={r.qty}
                      onChange={(e) => update(r.key, { qty: e.target.value })}
                      className="w-32"
                    />
                    <span className="pb-3 text-sm text-neutral-600">{ing?.unit}</span>
                    <Button variant="ghost" size="sm" onClick={() => remove(r.key)} aria-label="Remove ingredient" className="mb-1">
                      <Trash2 size={18} aria-hidden="true" />
                    </Button>
                  </div>
                );
              })}

              <Button variant="outline" size="sm" onClick={add} disabled={ingredients.length === 0}>
                <Plus size={16} aria-hidden="true" />Add ingredient
              </Button>

              {formError && <p role="alert" className="text-sm font-semibold text-brand">{formError}</p>}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-dashed border-neutral-200 pt-4">
                <p className="text-sm text-neutral-600">
                  Ingredient cost per portion: <span className="tabular font-bold text-ink">Rs. {portionCost.toFixed(2)}</span>
                </p>
                <div className="flex items-center gap-3">
                  {dirty && <span className="text-[13px] font-semibold text-accent-dark">Unsaved changes</span>}
                  <Button onClick={save} loading={saving} disabled={!dirty}>Save recipe</Button>
                </div>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}