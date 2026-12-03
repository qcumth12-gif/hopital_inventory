# Hospital Inventory UI Prototype Design

## Intent

Build a responsive Thai-language hospital inventory prototype that lets staff find, scan, and check out supplies quickly, while giving administrators a clear operational view of stock, receiving, products, transactions, and stock counts.

The current delivery uses realistic mock data only. Google Sheets, Google Drive, Apps Script, LINE OA, and LIFF remain explicit integration boundaries for later phases.

## Goals

- Deliver a working Next.js App Router project using TypeScript and Tailwind CSS.
- Cover the staff and administrator screens named in the supplied specification.
- Make mobile staff flows usable with one hand and desktop admin flows information-dense but calm.
- Encode important inventory rules in a testable mock domain layer: no negative stock, barcode mapping, quantity conversion, lot blocking, and idempotent checkout.
- Preserve the prescribed folder boundaries so real adapters can replace mocks later.
- Document a repeatable test procedure after every development phase.

## Non-goals

- No live Google Sheets, Drive, Apps Script, LINE, LIFF, Vercel, or Cloud credentials.
- No production authentication, camera barcode decoding, printing, file upload, or export.
- No live lot/expiry checkout flow; lot-tracked products are visibly blocked.
- No patient data.

## Constraints

- Thai UI; English identifiers and source code.
- Single warehouse, `MAIN`.
- Responsive from narrow mobile screens through desktop dashboards.
- Accessibility includes visible focus, semantic controls, sufficient contrast, and reduced-motion support.
- Mock API responses must resemble the future Vercel contracts.

## Approaches considered

1. **Phase-based functional prototype (selected):** build a stable foundation, staff workflow, inventory/history, admin workflow, then mock rules and QA. It gives a usable and testable increment after each phase and leaves clean integration seams.
2. **UI-first prototype:** faster visual coverage, but weaker rules and a higher rewrite cost when integrations arrive.
3. **Domain-first architecture:** strongest backend seam, but delays the interface the user explicitly wants to evaluate.

The selected approach balances visible progress with enough domain behavior to validate the workflow before external integrations.

## Visual direction

### Palette

- `Surgical navy` `#12304A`: navigation, headings, high-trust actions.
- `Sterile canvas` `#F4F8FA`: application background.
- `Care white` `#FFFFFF`: primary working surfaces.
- `Monitor teal` `#0D8B86`: healthy/complete states and primary highlights.
- `Caution amber` `#E8A238`: low-stock attention.
- `Critical coral` `#D85B59`: empty/error states.

### Typography

Use **Noto Sans Thai** for Thai and Latin UI text, with tabular numerals for stock values. The hierarchy relies on weight, spacing, and alignment rather than decorative display typography.

### Layout

Desktop uses a fixed clinical navigation rail and a wide operations canvas. Mobile converts navigation to a bottom action bar and keeps primary actions within thumb reach.

```text
Desktop                              Mobile
┌──────────┬─────────────────────┐   ┌─────────────────┐
│ identity │ page title + user   │   │ title + profile │
│ nav      ├─────────────────────┤   ├─────────────────┤
│          │ status band         │   │ status band     │
│          ├──────────┬──────────┤   ├─────────────────┤
│          │ main     │ context  │   │ main cards/list │
│          │ work     │ panel    │   ├─────────────────┤
└──────────┴──────────┴──────────┘   │ bottom actions  │
                                     └─────────────────┘
```

### Principles

- The memorable element is an operational status band inspired by hospital monitoring: compact, immediately legible, and driven by inventory urgency.
- Surfaces use restrained radii and borders according to hierarchy, avoiding a grid of identical SaaS cards.
- Stock numbers, unit conversions, and transaction states are always explicit.
- Motion only confirms user actions or changes in state.

## Information architecture

- Staff: overview, scan, checkout, stock, history.
- Admin: dashboard, products, receive, transactions, stock count.
- Shared: responsive application shell, search/filter patterns, stock status, feedback states.

## Mock architecture

- `types/` defines inventory contracts.
- `data/` contains deterministic seed data.
- `lib/mock-inventory.ts` implements pure queries and safe stock mutations.
- `app/api/` exposes mock-compatible route handlers.
- UI components consume typed mock services and are kept separate from future Google adapters.

## Testing strategy

- Vitest for inventory rules and reusable UI behavior.
- Testing Library for critical component interactions.
- ESLint and TypeScript/Next production build for static verification.
- Responsive browser review at mobile and desktop widths.

## Builder decisions

- Use the current stable Next.js release available during scaffolding.
- Use native browser capabilities for the camera placeholder and manual barcode input; actual barcode decoding is deferred.
- Use deterministic in-memory interactions in the prototype, with no claim of persistence across server restarts.
