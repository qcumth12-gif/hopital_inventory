# Round 1: layout, stock table, dashboard (short design)

## Intent
Staff only add products, receive and withdraw, often on a phone while walking the store with a scanner. Make those jobs quick and the app look like the approved mockup. Data store is Supabase (decided 2026-12-10).

## Goals
- Sidebar: highlight the open page; hide the admin group from non-admins; on phones a bottom bar with ภาพรวม / สแกน / เบิก / รับ (รับ for admins only, otherwise สต็อก).
- Header: breadcrumb (page title), date in Thai Buddhist calendar, bell with count of products at or under minimum (links to stock filtered to low).
- Stock page (/stock): table with photo thumbnail, SKU, name, balance, unit, minimum, status badge (ปกติ blue / ใกล้หมด orange / ต่ำกว่าขั้นต่ำ red); search by name, SKU or scanned barcode; filter by category and status; skeleton while loading; empty state. Remove the toolbar buttons that duplicate the sidebar.
- Overview (/): 4 KPI cards (สินค้าทั้งหมด, เบิกเดือนนี้, รับเข้าเดือนนี้, สต็อกต่ำ); 30-day receive vs withdraw chart; recent movements; important alerts; shortcuts.
- Each page still loads with one request.

## Non-goals (later rounds)
Lot/expiry and FEFO (expiry column waits for it), approval workflow and new roles, multi-unit, reports and export.

## Approaches
- A. Keep the current client component and the single `/api/warehouse` endpoint, split the UI into smaller components. Chosen: smallest change, keeps the LINE session work, one request per page.
- B. Move pages to Server Components reading Supabase directly. Faster first paint but a large rewrite of every page and of the camera/scan flows; deferred.
- C. Add shadcn/ui, TanStack Table and Recharts as the review suggested. Rejected for now: three new dependencies for one table and one chart that plain React/CSS already handle.

## Decisions (my calls)
- Stock status: out/under minimum = quantity <= 0 or quantity < minStock → red "ต่ำกว่าขั้นต่ำ"; near = quantity < minStock × 1.5 → orange "ใกล้หมด"; else blue "ปกติ". Bell counts red.
- Thumbnails: the table shows a camera icon placeholder; the photo loads on demand (tap), since photos are fetched one by one today. Revisit after Storage public URLs.
- `getDashboard` grows: 30 days, month totals, last 8 movements. Recent movement and month totals are visible to staff (no prices or users shown).
- Chart: keep the custom chart, change to a 30-day line chart with two series, hover tooltip and hidden table.
- Collapsible sidebar on desktop: a toggle that shrinks it to icons, remembered in localStorage.
