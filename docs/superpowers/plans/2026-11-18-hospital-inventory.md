# Hospital Inventory Prototype Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a complete responsive mock Hospital Inventory Management System covering the staff and admin workflows in the supplied specification.

**Architecture:** Next.js App Router renders a shared responsive shell and route-specific feature screens. Typed seed data and pure inventory functions power mock route handlers and client interactions, leaving Google and LINE integration modules as explicit stubs.

**Tech Stack:** Next.js, React, TypeScript, Tailwind CSS, Lucide React, Vitest, Testing Library

**Spec:** `docs/superpowers/specs/2026-11-18-hospital-inventory-design.md` and `/Users/aou/Downloads/HOSPITAL_INVENTORY_SPEC (1).md`

## Global Constraints

- UI language is Thai; code and identifiers are English.
- Warehouse is `MAIN` and quantities use each SKU's base unit.
- No live Google Sheets, Drive, Apps Script, LINE OA, or LIFF integration in this delivery.
- Barcode values remain strings so leading zeros are preserved.
- Stock cannot become negative and lot-tracked products cannot use normal checkout.
- Mobile and desktop layouts must both be usable and keyboard-accessible.

## Review Focus

- A barcode with leading zero maps without numeric coercion.
- Repeated checkout with the same request ID and payload does not deduct twice.
- Reusing a request ID with a different payload is rejected.
- Multi-item checkout rejects all lines when any one line has insufficient stock.
- Lot-tracked products are blocked with `LOT_WORKFLOW_REQUIRED`.

---

### Task 1: Foundation and test harness

**Files:** project configuration, `app/layout.tsx`, `app/globals.css`, `types/inventory.ts`, `components/layout/*`

**Interfaces:**
- Produces: shared inventory types and responsive `AppShell` used by every route.

- [ ] Scaffold Next.js, TypeScript, Tailwind, ESLint, Vitest, and Testing Library.
- [ ] Add a failing shell/navigation test and verify the expected failure.
- [ ] Implement the clinical design tokens, root layout, desktop sidebar, and mobile navigation.
- [ ] Run unit tests, lint, and a production build.

### Task 2: Mock inventory domain and API boundaries

**Files:** `data/mock-data.ts`, `lib/mock-inventory.ts`, `lib/validation.ts`, `app/api/**/route.ts`, tests under `tests/`

**Interfaces:**
- Consumes: inventory types from Task 1.
- Produces: typed product lookup, dashboard query, transaction query, checkout/receive functions, and mock API routes.

- [ ] Write failing tests for barcode strings, stock rules, atomic carts, idempotency, and lot blocking.
- [ ] Implement deterministic seed data for at least 20 SKUs and mock users/transactions.
- [ ] Implement minimal pure inventory operations and validation to pass the tests.
- [ ] Add route handlers matching the specification's API paths.
- [ ] Run the domain suite, full suite, lint, and build.

### Task 3: Staff workflow

**Files:** `app/page.tsx`, `app/scan/page.tsx`, `app/checkout/page.tsx`, `app/stock/page.tsx`, `app/history/page.tsx`, staff components

**Interfaces:**
- Consumes: AppShell and mock inventory queries.
- Produces: staff overview, manual/camera scan experience, cart confirmation, stock browsing, and personal history.

- [ ] Write failing interaction tests for product lookup, quantity control, and checkout summary.
- [ ] Implement the mobile-first overview and scan/manual-entry flow.
- [ ] Implement cart, checkout receipt states, stock list, filters, and history.
- [ ] Verify mobile navigation, empty/error states, tests, lint, and build.

### Task 4: Admin workflow

**Files:** `app/admin/**`, admin feature components

**Interfaces:**
- Consumes: dashboard/product/transaction/receive domain queries.
- Produces: operational dashboard, product management, receiving, transaction review, and stock-count screens.

- [ ] Write failing tests for dashboard status and receive totals.
- [ ] Implement admin dashboard with stock urgency and movement context.
- [ ] Implement products, receive, transactions, and stock-count screens with realistic mock interactions.
- [ ] Run tests, lint, and build.

### Task 5: Integration stubs, documentation, and final QA

**Files:** `lib/google-sheets.ts`, `lib/google-drive.ts`, `lib/line-auth.ts`, `lib/apps-script-client.ts`, `apps-script/*`, `.env.example`, `README.md`, `docs/testing-phases.md`

**Interfaces:**
- Consumes: mock contracts established in Task 2.
- Produces: safe placeholder boundaries and a complete phased testing guide.

- [ ] Add explicit non-operational integration stubs without secrets.
- [ ] Create the prescribed Apps Script file structure with implementation notes only.
- [ ] Document setup, routes, mock limitations, future integration, and testing after each phase.
- [ ] Run the complete test suite, lint, build, and responsive visual inspection.
