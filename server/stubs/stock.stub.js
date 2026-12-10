/* DEV STUB: replace only the stock export line in services/teamDeps.js when Haris merges services/stock.js. */

export const stubCalls = [];

function unavailableIds() {
  return (process.env.STUB_OUT_OF_STOCK_IDS || '')
    .split(',')
    .map((value) => Number(value.trim()))
    .filter((value) => Number.isInteger(value) && value > 0);
}

export async function deductStock(client, orderId, items) {
  const blocked = items.map((item) => Number(item.menu_item_id)).filter((id) => unavailableIds().includes(id));
  if (blocked.length) {
    const result = await client.query('SELECT name FROM menu_items WHERE id = ANY($1::int[]) ORDER BY id', [blocked]);
    throw Object.assign(new Error('Out of stock'), { code: 'OUT_OF_STOCK', items: result.rows.map((row) => row.name) });
  }
  return { lowStock: [] };
}

export async function restoreStock(_client, orderId) { stubCalls.push({ fn: 'restoreStock', orderId: Number(orderId) }); }
export async function markWastage(_client, orderId) { stubCalls.push({ fn: 'markWastage', orderId: Number(orderId) }); }
export async function notifyLowStock(_list) { stubCalls.push({ fn: 'notifyLowStock', orderId: null }); }
export async function getUnavailableMenuItemIds() { return unavailableIds(); }
