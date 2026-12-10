# Round 1: Layout, Stock Table, Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the app match the approved mockup: active/collapsible sidebar with role-aware menu, header with date (พ.ศ.) and alert bell, a searchable stock table, and a 30-day overview dashboard.

**Architecture:** Keep the client `Warehouse` component and the single `/api/warehouse` endpoint (one request per page). Pull pure logic into small `lib/` modules with unit tests, and UI into focused components. `/` and `/admin` become an `overview` mode; `/stock` becomes the table.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Supabase JS, lucide-react, Vitest + Testing Library (jsdom). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-10-layout-stock-dashboard-design.md`

## Global Constraints

- No new npm dependencies (no shadcn, TanStack, Recharts).
- Each page loads with one `/api/warehouse` request.
- UI copy is Thai. Status labels exactly: `ปกติ`, `ใกล้หมด`, `ต่ำกว่าขั้นต่ำ`.
- Status rule: `quantity <= 0 || quantity < minStock` → `low`; else `quantity < minStock * 1.5` → `near`; else `ok`.
- Status colors: ok blue, near orange, low red; always icon + label, never color alone.
- Dates use Thai Buddhist calendar and `Asia/Bangkok` time zone.
- Run `npx tsc --noEmit`, `npx vitest run` before each commit.

## Review Focus

- No products yet → stock table shows empty state, overview shows zeros and an empty chart, not errors. (Task 4, Task 5 tests)
- `minStock` = 0 with quantity > 0 → `ok`; quantity 0 → `low`. (Task 1 test)
- Search with extra spaces or lowercase SKU (`  mth-0001 `) still matches. (Task 4 test)
- Movement at 23:30 Bangkok on the last day of a month counts in that month, not the next. (Task 1 test)
- STAFF user never sees the admin menu group, including before the profile loads. (Task 2 test)

---

### Task 1: Pure helpers — status, Thai date, movement summary

**Files:**
- Create: `lib/stock-status.ts`, `lib/thai-date.ts`, `lib/movement-summary.ts`
- Test: `tests/helpers.test.ts`

**Interfaces:**
- Produces:
  - `type StockState = "ok" | "near" | "low"`; `stockState(p: { quantity: number; minStock: number }): StockState`; `STOCK_LABEL: Record<StockState, string>`
  - `formatThaiDate(date: Date): string` → e.g. `"วันพุธที่ 10 ธันวาคม 2569"`; `bangkokDay(date: Date): string` → `"2026-12-10"`
  - `summarizeMovements(rows: { created_at: string; type: string; quantity: number }[], now: Date, days: number): { daily: { date: string; in: number; out: number }[]; monthIn: number; monthOut: number }` — `daily` has exactly `days` entries ending today (Bangkok); month totals cover the current Bangkok calendar month; `ADJUST` counts in neither.

- [ ] **Step 1: Write failing tests** in `tests/helpers.test.ts`:
  - `stockState({quantity:0,minStock:0})` → `"low"`; `({5,0})` → `"ok"`; `({9,10})` → `"low"`; `({14,10})` → `"near"`; `({15,10})` → `"ok"`.
  - `formatThaiDate(new Date("2026-12-10T05:00:00Z"))` → `"วันพุธที่ 10 ธันวาคม 2569"`.
  - `summarizeMovements([{created_at:"2026-11-30T16:30:00Z",type:"IN",quantity:5}], new Date("2026-12-10T05:00:00Z"), 30)`: `monthIn` = 0 (that is 23:30 on 30 Nov Bangkok), `daily.length` = 30, last `daily.date` = `"2026-12-10"`, the `"2026-11-30"` entry has `in` = 5.
  - An `OUT` today adds to `monthOut` and today's `out`; an `ADJUST` changes nothing.
- [ ] **Step 2:** `npx vitest run tests/helpers.test.ts` → FAIL (modules missing).
- [ ] **Step 3:** Implement the three modules. `formatThaiDate` uses `toLocaleDateString("th-TH", { weekday:"long", day:"numeric", month:"long", year:"numeric", timeZone:"Asia/Bangkok" })` and inserts `ที่` after the weekday.
- [ ] **Step 4:** Run tests → PASS.
- [ ] **Step 5:** Commit `feat: stock status, Thai date and movement summary helpers`.

### Task 2: Sidebar with active page, admin hiding, collapse; mobile bottom bar

**Files:**
- Create: `components/layout/SideNav.tsx` (client)
- Modify: `components/layout/AppShell.tsx`, `app/globals.css`
- Test: `tests/app-shell.test.tsx` (extend)

**Interfaces:**
- Consumes: the `warehouse-user-loaded` event and `wh_profile` localStorage entry from `components/layout/LineProfile.tsx` (`{ displayName, role }`).
- Produces: `SideNav()` and `MobileNav()` exports; `useRole(): "ADMIN" | "STAFF" | undefined` exported from `SideNav.tsx`.

- [ ] **Step 1: Failing tests** (mock `next/navigation` `usePathname` to `"/stock"`):
  - the `สต็อก` link has `aria-current="page"`, `ภาพรวม` does not.
  - with no profile stored, text `ผู้ดูแลระบบ` and link `จัดการสินค้า` are absent.
  - after `localStorage.wh_profile = {"displayName":"ก","role":"ADMIN"}` and render, `จัดการสินค้า` is present.
  - mobile nav for STAFF has 4 links: ภาพรวม, สแกน, เบิก, สต็อก; for ADMIN the 4th is รับ (`/admin/receive`).
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Active = exact match for `/`, prefix match otherwise. Collapse button toggles class `sidebar-collapsed` on the shell root and stores `wh_sidebar=collapsed` in localStorage; collapsed width 76px, labels hidden, `title` on links. Keep `AppShell` a server component that renders `SideNav`/`MobileNav`.
- [ ] **Step 4:** Run tests → PASS.
- [ ] **Step 5:** Commit `feat: active, role-aware, collapsible sidebar and mobile bar`.

### Task 3: Top bar — page title breadcrumb, Thai date, alert bell

**Files:**
- Create: `components/layout/TopBar.tsx` (client)
- Modify: `components/layout/AppShell.tsx`, `components/Warehouse.tsx` (dispatch alerts), `app/globals.css`
- Test: `tests/top-bar.test.tsx`

**Interfaces:**
- Consumes: `formatThaiDate` (Task 1); `LineProfile`.
- Produces: event `warehouse-alerts` with `detail: { low: number }`, dispatched by `Warehouse` whenever it receives products; `TopBar` shows the count on the bell, hidden when 0; bell links to `/stock?status=low`.

- [ ] **Step 1: Failing tests:** pathname `/admin/receive` → breadcrumb text `ผู้ดูแลระบบ › รับเข้าคลัง`; dispatching `warehouse-alerts` `{low:3}` shows `3` inside the bell link with `aria-label="แจ้งเตือน 3 รายการ"`; `{low:0}` shows no badge.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement; breadcrumb labels come from one route→label map shared with `SideNav` (export `NAV_LABELS` from `SideNav.tsx`).
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: top bar with breadcrumb, Thai date and alert bell`.

### Task 4: Stock table page

**Files:**
- Create: `components/StockTable.tsx` (client)
- Modify: `components/Warehouse.tsx` (stock mode renders `StockTable`, toolbar of duplicate links removed), `app/globals.css`
- Test: `tests/stock-table.test.tsx`

**Interfaces:**
- Consumes: `stockState`, `STOCK_LABEL` (Task 1).
- Produces: `StockTable(props: { products: Product[] | undefined; onShowPhoto(p: Product): void; onLookupBarcode(code: string): Promise<Product | undefined>; initialStatus?: StockState })`. `products === undefined` means loading.

- [ ] **Step 1: Failing tests:**
  - `products={undefined}` → 6 skeleton rows (`data-testid="stock-skeleton"`).
  - `products={[]}` → text `ยังไม่มีสินค้าในคลัง`.
  - search `"  mth-0001 "` keeps only SKU `MTH-0001`; search by part of the Thai name works.
  - status filter `low` keeps only low rows; category select lists distinct categories sorted.
  - search with no match, then Enter → calls `onLookupBarcode` with the trimmed text; when it resolves a product, only that row shows.
  - each row shows badge text from `STOCK_LABEL`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement. Columns: รูป (camera icon button → `onShowPhoto`), รหัส, ชื่อ, คงเหลือ, หน่วย, ขั้นต่ำ, สถานะ. Below 650px render rows as cards. `Warehouse` reads `?status=` via `useSearchParams` for `initialStatus`; `/stock` page wraps in `<Suspense>`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: searchable stock table with status badges`.

### Task 5: Overview dashboard (30 days, KPIs, recent, alerts, shortcuts)

**Files:**
- Modify: `lib/warehouse-service.ts` (`getDashboard`), `components/Dashboard.tsx`, `components/Warehouse.tsx` (new mode `"overview"`), `app/page.tsx`, `app/admin/page.tsx`, `app/globals.css`
- Test: `tests/dashboard.test.tsx`

**Interfaces:**
- Consumes: `summarizeMovements`, `stockState` (Task 1).
- Produces: `getDashboard` reply `{ items: Product[]; daily: Daily[] (30); monthIn: number; monthOut: number; recent: Movement[] (8 newest); actor }`. `Dashboard(props: { products; daily; monthIn; monthOut; recent; isAdmin })`.

- [ ] **Step 1: Failing tests:** KPI texts `สินค้าทั้งหมด`, `เบิกเดือนนี้`, `รับเข้าเดือนนี้`, `สต็อกต่ำ` with the passed numbers; alerts list shows low items first with `ต่ำกว่าขั้นต่ำ`; empty props render without throwing and show `ยังไม่มีรายการ`; shortcuts for STAFF omit `รับเข้าคลัง`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Service: query movements since the earlier of (30 days ago, first day of month) with only `created_at, type, quantity`, pass to `summarizeMovements`; recent = separate `limit(8)` query ordered by `seq desc`, run in `Promise.all`. Chart: two 2px lines (palette slots 1 `#257de0` IN, 2 `#f47230` OUT) in an SVG with crosshair + tooltip, legend, hidden table; x labels every 5 days.
- [ ] **Step 4:** Run → PASS; `npx tsc --noEmit` clean.
- [ ] **Step 5:** Commit `feat: overview dashboard per mockup`.

### Task 6: Verify in the browser

- [ ] Run `npm run build` → succeeds.
- [ ] `npm run dev`, log in, check at 1280px and 390px widths: `/`, `/stock`, `/stock?status=low`, `/checkout`, `/admin/receive` as ADMIN and as STAFF. No overlapping labels in the chart, sidebar collapse persists after reload.
- [ ] Commit any fixes `fix: layout polish from browser check`.
