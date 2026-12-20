/** A tiny in-memory stand-in for the Supabase client: enough of from()/storage for warehouse-service tests. */
type Row = Record<string, unknown>;
export type FakeOptions = {
  /** Before the 2026-12-12 SQL update a product may hold only one barcode. */
  oneBarcodePerProduct?: boolean;
  /** Storage content types refused, like a bucket's allowed_mime_types leaving them out. */
  refusedTypes?: string[];
  /** Stand-in for database functions. */
  rpc?: (name: string, args: Row, tables: Record<string, Row[]>) => { data: unknown; error: { code: string; message: string } | null };
  /** Files already in storage, by "bucket/path". */
  files?: Record<string, Buffer>;
  foreignKeys?: { table: string; column: string; references: string; onDelete: "restrict" | "cascade" | "set null" }[] };

export function fakeSupabase(tables: Record<string, Row[]>, options: FakeOptions = {}) {
  const removed: string[] = [];
  const uploaded: string[] = [];
  const files: Record<string, Buffer> = { ...(options.files ?? {}) };
  const fks = options.foreignKeys ?? [];

  function query(table: string) {
    const filters: ((r: Row) => boolean)[] = [];
    let op: "select" | "update" | "delete" | "insert" = "select";
    let patch: Row = {};
    let inserting: Row[] = [];
    let single: "one" | "maybe" | null = null;
    const rows = () => (tables[table] ??= []);
    const b = {
      select() { return b; },
      eq(c: string, v: unknown) { filters.push((r) => r[c] === v); return b; },
      is(c: string, v: unknown) { filters.push((r) => (r[c] ?? null) === v); return b; },
      in(c: string, v: unknown[]) { filters.push((r) => v.includes(r[c])); return b; },
      gt(c: string, v: number) { filters.push((r) => Number(r[c]) > v); return b; },
      lt(c: string, v: string) { filters.push((r) => String(r[c]) < v); return b; },
      order() { return b; }, range() { return b; }, limit() { return b; },
      update(p: Row) { op = "update"; patch = p; return b; },
      delete() { op = "delete"; return b; },
      insert(r: Row | Row[]) { op = "insert"; inserting = Array.isArray(r) ? r : [r]; return b; },
      upsert(r: Row, o: { onConflict: string }) {
        const old = rows().find((x) => x[o.onConflict] === r[o.onConflict]);
        if (old) { op = "update"; patch = r; filters.push((x) => x === old); } else { op = "insert"; inserting = [r]; }
        return b;
      },
      maybeSingle() { single = "maybe"; return b; },
      single() { single = "one"; return b; },
      then(resolve: (v: { data: unknown; error: { code: string; message: string } | null }) => void) {
        resolve(run());
      },
    };
    function run() {
      const match = rows().filter((r) => filters.every((f) => f(r)));
      if (op === "insert") {
        for (const r of inserting) {
          if (table === "barcodes" && rows().some((x) => x.barcode === r.barcode || (options.oneBarcodePerProduct !== false && x.product_id === r.product_id))) {
            return { data: null, error: { code: "23505", message: "duplicate" } };
          }
          rows().push({ ...r });
        }
        return { data: single ? inserting[0] : inserting, error: null };
      }
      if (op === "update") {
        match.forEach((r) => Object.assign(r, patch));
        return { data: single ? (match[0] ? { ...match[0] } : null) : match, error: null };
      }
      if (op === "delete") {
        for (const r of match) {
          for (const fk of fks.filter((f) => f.references === table)) {
            const children = (tables[fk.table] ?? []).filter((c) => c[fk.column] === r.product_id);
            if (children.length && fk.onDelete === "restrict") return { data: null, error: { code: "23503", message: "fk" } };
          }
        }
        for (const r of match) {
          for (const fk of fks.filter((f) => f.references === table)) {
            const list = tables[fk.table] ?? [];
            if (fk.onDelete === "cascade") tables[fk.table] = list.filter((c) => c[fk.column] !== r.product_id);
            if (fk.onDelete === "set null") list.forEach((c) => { if (c[fk.column] === r.product_id) c[fk.column] = null; });
          }
        }
        tables[table] = rows().filter((r) => !match.includes(r));
        return { data: match, error: null };
      }
      if (single === "one") return match.length ? { data: match[0], error: null } : { data: null, error: { code: "PGRST116", message: "none" } };
      if (single === "maybe") return { data: match[0] ? { ...match[0] } : null, error: null };
      return { data: match, error: null };
    }
    return b;
  }

  return {
    client: {
      from: query,
      storage: { from: (bucket: string) => ({
        remove: async (paths: string[]) => { removed.push(...paths.map((p) => `${bucket}/${p}`)); return { data: [], error: null }; },
        upload: async (path: string, body: Buffer, opts?: { contentType?: string }) => {
          if (opts?.contentType && options.refusedTypes?.includes(opts.contentType)) {
            return { data: null, error: { message: `mime type ${opts.contentType} is not supported` } };
          }
          uploaded.push(`${bucket}/${path}`);
          files[`${bucket}/${path}`] = Buffer.from(body);
          return { data: { path }, error: null };
        },
        download: async (path: string) => {
          const file = files[`${bucket}/${path}`];
          return file ? { data: new Blob([new Uint8Array(file)]), error: null } : { data: null, error: { message: "not found" } };
        },
        createSignedUrls: async (paths: string[]) => ({ data: paths.map((path) => ({ path, signedUrl: `https://signed/${bucket}/${path}`, error: null })), error: null }),
        createSignedUrl: async (path: string) => ({ data: { signedUrl: `https://signed/${bucket}/${path}` }, error: null }),
      }) },
      rpc: async (name: string, args: Row) => options.rpc ? options.rpc(name, args, tables) : { data: null, error: { code: "XX", message: "rpc not faked" } },
    },
    tables,
    removed,
    uploaded,
    files,
  };
}
