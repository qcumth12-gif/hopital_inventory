/** JS stand-in for the warehouse_apply_lots / warehouse_set_lots SQL functions (same rules). */
type Row = Record<string, unknown>;
type Tables = Record<string, Row[]>;
type Lot = { expiryDate?: string; quantity: number };

let next = 0;
const fail = (message: string) => ({ data: null, error: { code: "P0001", message } });

export function fakeLotsRpc(name: string, args: Row, tables: Tables) {
  const lots = (tables.stock_lots ??= []);
  const moves = (tables.lot_movements ??= []);
  if (name === "warehouse_apply_lots") {
    const done = moves.filter((m) => m.transaction_id === args.p_transaction_id);
    if (done.length) {
      return { data: done.map((m) => ({ expiryDate: lots.find((l) => l.lot_id === m.lot_id)?.expiry_date ?? null, quantity: m.quantity })), error: null };
    }
    const picks: { expiryDate: string | null; quantity: number }[] = [];
    const add = (expiry: string | null, quantity: number) => {
      const lot = { lot_id: `l${++next}`, product_id: args.p_product_id, expiry_date: expiry, quantity, created_at: new Date(Date.now() + next).toISOString() };
      lots.push(lot);
      moves.push({ transaction_id: args.p_transaction_id, lot_id: lot.lot_id, quantity });
      picks.push({ expiryDate: expiry, quantity });
    };
    const quantity = args.p_quantity as number;
    if (args.p_type === "IN") {
      let total = 0;
      for (const lot of (args.p_lots as Lot[]) ?? []) {
        if (total + lot.quantity > quantity) return fail("INVALID_LOTS");
        total += lot.quantity;
        add(lot.expiryDate || null, lot.quantity);
      }
      if (total < quantity) add(null, quantity - total);
      return { data: picks, error: null };
    }
    let remaining = quantity;
    const order = lots.filter((l) => l.product_id === args.p_product_id && (l.quantity as number) > 0)
      .sort((a, b) => String(a.expiry_date ?? "9999").localeCompare(String(b.expiry_date ?? "9999")) || String(a.created_at).localeCompare(String(b.created_at)));
    for (const lot of order) {
      if (remaining <= 0) break;
      const take = Math.min(remaining, lot.quantity as number);
      lot.quantity = (lot.quantity as number) - take;
      moves.push({ transaction_id: args.p_transaction_id, lot_id: lot.lot_id, quantity: take });
      picks.push({ expiryDate: (lot.expiry_date as string) ?? null, quantity: take });
      remaining -= take;
    }
    return { data: picks, error: null };
  }
  if (name === "warehouse_set_lots") {
    const product = tables.products.find((p) => p.product_id === args.p_product_id && p.active);
    if (!product) return fail("PRODUCT_NOT_FOUND");
    const wanted = (args.p_lots as Lot[]) ?? [];
    if (wanted.reduce((s, l) => s + l.quantity, 0) > (product.balance as number)) return fail("LOTS_EXCEED_STOCK");
    tables.stock_lots = lots.filter((l) => l.product_id !== args.p_product_id);
    for (const lot of wanted) tables.stock_lots.push({ lot_id: `l${++next}`, product_id: args.p_product_id, expiry_date: lot.expiryDate || null, quantity: lot.quantity, created_at: new Date(Date.now() + next).toISOString() });
    return { data: { total: wanted.reduce((s, l) => s + l.quantity, 0) }, error: null };
  }
  return { data: null, error: { code: "PGRST202", message: `function ${name} not found` } };
}
