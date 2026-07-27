# PLAN.md — Ledgerbook

## APP
- Name: Ledgerbook
- A receipt-first personal expense tracker: capture a receipt, review its parsed
  header + line items, categorize/split them, and watch spending against budgets.
- Target users: one individual managing their own personal spending (single user, no
  team, no approvals).
- Primary device: desktop-first, fully responsive down to mobile (capture and quick
  review must work one-handed on a phone).

## FEATURES

1. **Receipt capture / import**
   - Drag-and-drop or file-picker upload of receipt images (JPG/PNG/WEBP) or a
     "photograph" flow (file input with `capture` on mobile). Multiple files at once.
   - On upload, the app simulates OCR parsing (deterministic mock parser, ~1.2s with a
     progress state) that produces a draft receipt: merchant, date, subtotal, tax,
     tip, total, currency, and a list of line items (description, qty, unit price,
     line total). Parsed confidence is stored per field.
   - A "Enter manually" fallback creates a blank draft receipt with no image.
   - Acceptance: uploading N files creates N draft receipts in the Inbox with status
     `needs_review`; each shows a thumbnail (or a "no image" placeholder); parse can be
     re-run; low-confidence fields are visually flagged for review.

2. **Receipt review & itemize** (signature flow)
   - Two-pane workspace: receipt image (zoom/pan) on the left, editable data on the
     right. Header fields (merchant, date, total, tax, tip, payment method) are
     editable; every line item row is editable (description, qty, unit price → line
     total auto-computes) with add/delete rows.
   - Each line item gets a category (from the user's category list). A "Split" action
     lets one line item be divided across multiple categories by amount or percent.
   - A live reconciliation strip shows Σ(line items) + tax + tip vs stated total, with
     an over/under delta; confirming is blocked (with a clear warning, overridable)
     when the delta exceeds a tolerance.
   - Actions: Save draft, Confirm (moves to ledger, status `confirmed`), Discard.
   - Acceptance: line totals recompute on edit; category is required per line before
     confirm; reconciliation delta computed correctly; on confirm the receipt leaves
     the Inbox and appears in the Ledger and Dashboard totals; validation errors are
     shown inline (amount ≥ 0, date valid, merchant non-empty).

3. **Expenses ledger**
   - A dense, sortable, filterable table of all confirmed receipts. Columns: date,
     merchant, category summary (chips), item count, payment method, total.
   - Expand a row to reveal its line items inline. Filters: date range, category,
     merchant search, payment method, amount range. Sort by any column.
   - Row click opens the receipt detail (read-only review view with "Edit" to reopen
     itemize). Bulk select → recategorize or delete.
   - Acceptance: filters and sort compose correctly and update the visible total;
     search is case-insensitive; deleting removes it from totals; empty filter result
     shows a distinct empty state (not the first-run empty state).

4. **Dashboard**
   - Cards: this-month total spend, vs last month (delta %), vs budget (remaining /
     over), receipts captured this month, average receipt.
   - Category breakdown (donut, recharts) for the selected month with legend + values.
   - Spend trend (bar/area, last 6 months) with budget reference line.
   - Budget health list: each budgeted category with a progress bar (spent/budget),
     color state (under / near / over).
   - Recent activity: last ~6 confirmed receipts with quick link to detail.
   - Month switcher (defaults to current month). Acceptance: all figures derive from
     confirmed receipts + line items in the selected month; switching month updates
     every widget; over-budget categories flagged with the warning state.

5. **Budgets & categories**
   - Manage the category list (name, icon/emoji, color from chart ramp). Add / rename
     / archive; a category in use cannot be hard-deleted (archive instead).
   - Set a monthly budget amount per category; see current-month spend vs budget with
     progress and a total-budget rollup.
   - Acceptance: budget amounts validate (≥ 0); category color/icon reflected wherever
     that category appears (chips, charts, budget bars); archived categories hidden
     from pickers but preserved on historical receipts.

6. **Persistence & data reset**
   - All data in localStorage (see DATA MODEL). A Settings area offers: default
     currency, reconciliation tolerance, export data (JSON download), import, and
     "Load sample data" / "Reset to empty".
   - Acceptance: reload preserves all state; reset clears to the true first-run empty
     state; export produces a valid re-importable JSON.

## SCREENS

- **App shell** — left sidebar nav (Dashboard, Inbox, Ledger, Budgets, Settings) with
  the Ledgerbook wordmark; primary "Add receipt" action pinned in the sidebar/top.
  Collapses to a top bar + drawer on mobile. Global month context on Dashboard only.
- **Inbox / Capture** — top drop zone (dashed document frame) + "Add receipt" and
  "Enter manually"; below it, the review queue as receipt cards (thumbnail, merchant,
  date, parsed total, confidence flag, "Review" CTA). Empty state: illustration-free
  document-frame prompt explaining the receipt-first flow. Loading state: parsing
  cards show a skeleton + progress. Error state: a parse-failed card with "Retry" /
  "Enter manually".
- **Receipt review & itemize** — the two-pane workspace described in Feature 2.
  Empty-image case shows a manual-entry panel. Error: unreconciled banner. Success:
  confirm toast + return to Inbox (or next-in-queue).
- **Ledger** — filter bar + dense table with expandable rows + running total footer.
  Empty (no receipts) vs empty (no filter matches) are distinct. Row detail drawer.
- **Dashboard** — the widget grid from Feature 4. Empty state (no confirmed data yet)
  invites the user to capture their first receipt and offers "Load sample data".
- **Budgets & categories** — two sections: budget list with progress bars + rollup,
  and category manager (grid of category chips with edit). Dialogs for add/edit.
- **Settings** — currency, tolerance, data export/import, sample/reset, about.
- **Global states** — toasts for save/confirm/delete; destructive confirms in dialogs;
  skeletons for table/dashboard loads; inline field validation.

## DATA MODEL & STATE
- **PERSISTENCE: local** — all data in the browser via localStorage (zustand store,
  persisted). No backend, no network. Mock OCR runs client-side.
- **AUTH: public** — single-user personal tool with no accounts or roles; no login
  page is built.

Entities (localStorage shapes):
- **Receipt**: id, status (`needs_review` | `draft` | `confirmed`), merchant, date
  (ISO), currency, imageDataUrl (nullable), thumbnailDataUrl (nullable), paymentMethod
  (`card` | `cash` | `bank` | `other`), subtotal (number), tax, tip, total,
  parseConfidence (0–1 per field map), createdAt, confirmedAt (nullable), note.
- **LineItem**: id, receiptId, description, qty (number), unitPrice, lineTotal,
  categoryId, splits (optional array of { categoryId, amount }).
- **Category**: id, name, emoji, colorToken (chart-1..5 or custom OKLCH), archived
  (bool), sortOrder.
- **Budget**: id, categoryId, monthlyAmount, currency, effectiveFrom (ISO month).
- **Settings**: defaultCurrency (USD default), reconciliationTolerance (e.g. 0.02),
  themeMode.

Seed / sample data (loaded via "Load sample data"; realistic & plentiful):
- ~10 categories (Groceries, Dining, Transport, Household, Health, Coffee,
  Electronics, Entertainment, Clothing, Utilities) each with emoji + color + budget.
- ~28 confirmed receipts spread across the last ~5 months (varied merchants like
  "Greenmarket Co-op", "Rossi's Trattoria", "MetroCard", "Ace Hardware", "Blue Bottle",
  each with 2–8 realistic line items), plus ~4 receipts in the Inbox (`needs_review`)
  including one low-confidence parse and one manual/no-image draft. Totals, dates, and
  currency formatted correctly; monthly budgets sized so some categories land under,
  near, and over budget for a lively dashboard. First-run default (before sample load)
  is genuinely empty.

## COMPONENTS
- **Shell/nav**: Sidebar, Sheet (mobile drawer), Button, Separator, Tooltip.
- **Inbox**: Card, Badge (confidence/status), Progress (parse), Skeleton, Dialog
  (manual entry), custom drop-zone.
- **Review/itemize**: two-pane layout, Table (editable line items), Input, Select
  (category), Popover (split editor), Badge, Alert (reconciliation), Button, Toast
  (sonner), AlertDialog (discard/override).
- **Ledger**: Table, Badge (category chips), Input (search), Select + Popover
  (filters), Checkbox (bulk select), Collapsible/expandable rows, DropdownMenu (bulk
  actions), Drawer/Sheet (detail).
- **Dashboard**: Card, recharts (PieChart/donut, BarChart + ReferenceLine), Progress,
  Tabs/Select (month switcher), Badge.
- **Budgets**: Card, Progress, Dialog (add/edit), Input, Select (color/emoji), Badge.
- **Settings**: Card, Input, Switch, Button, AlertDialog (reset/import).

## DESIGN SYSTEM

**Concept**: a well-kept paper ledger crossed with a darkroom — meticulous,
documentary, tactile. Receipts are physical artifacts; the UI feels like handling
documents on a clean desk. See `theme.json` (authoritative token values).

- **Color mode**: **light**. Usage scene: one person at a desk in the evening
  reconciling the day's paper receipts — light document surfaces match the artifact
  being handled; a dark UI would fight the paper metaphor. Dark tokens ship for the
  toggle but light is default.
- **Color strategy**: **restrained** — near-neutral document surfaces carry the
  interface; the olive/chartreuse **primary** appears only on primary actions, the
  confirm/money moment, current selection, and focus (≤10% of surface). A deep
  **ink-brown accent** is the second role (links, stamps, header emphasis, the
  reconciliation "confirmed" mark).
- **Palette** (OKLCH, all in theme.json): brand hue ~113 (olive/chartreuse).
  - background `oklch(0.994 0.003 113)`, card/surface `oklch(0.982 0.004 113)`,
    secondary/muted surfaces `~0.955–0.962`. Neutrals tinted only ~0.003–0.006 chroma
    toward the brand hue — deliberately NOT a cream/sand body (near-achromatic paper,
    not warm beige).
  - foreground/ink `oklch(0.245 0.012 100)` (≥7:1 on bg), muted-foreground
    `oklch(0.505 0.013 100)` (≥4.5:1).
  - primary `oklch(0.700 0.150 113)` with dark olive-ink foreground
    `oklch(0.20 0.03 113)` (L<0.78 so chroma ≤0.18, within rules).
  - accent (ink-brown) `oklch(0.420 0.058 62)`, near-white foreground — dark fill
    holds light text.
- **Semantic colors**: success = olive/green (reuse primary hue family,
  `oklch(0.62 0.13 145)`); warning/near-budget = amber `oklch(0.72 0.14 75)`; error/
  over-budget/destructive = `oklch(0.552 0.182 27)`; info = muted blue
  `oklch(0.56 0.10 200)`. Mapped to: budget under=success, near=warning, over=error;
  reconciliation balanced=success, off=warning/error; parse low-confidence=warning.
- **Contrast (WCAG AA)**: ink on bg ≥7:1; muted-foreground ≥4.5:1; white/near-white
  text on primary, accent, destructive fills all AA. No light-gray body text on tinted
  white — body uses the ink token.
- **Font**: body/UI **Hanken Grotesk** (a precise, slightly mechanical humanist
  grotesque — measured, clerical); headings/section titles **Spectral** (a refined
  transitional serif — the "printed ledger/document" voice). Numeric amounts, line-item
  figures, receipt totals and table money columns set in **Fragment Mono** (tabular,
  receipt-native) for alignment. Contrast axis: serif display + grotesque UI + mono
  figures — three distinct jobs, none a reflex default.
- **Layout**: left sidebar nav (desktop) collapsing to top bar + drawer (mobile).
  Content is **dense** where it's data (ledger table, line-item editor, dashboard
  grid) and calmer on capture/empty screens. Dark mode swaps tokens via the `.dark`
  class only.
- **Corner radius**: **0.25rem** (crisp) — reason: documents, tables, and stamped
  forms read as precise and squared-off, not soft/friendly; small radius keeps the
  clerical, paper-ledger character. Pills only for status chips/tags.
- Avoided tells: no purple/blue gradients, no cream/sand body bg (neutrals near-
  achromatic), no gradient text, no colored side-stripe borders (full hairline borders
  or background tints for state).

## NOTES
- OCR is a deterministic client-side **mock** — no real image recognition or network;
  it produces plausible merchant/items/totals and per-field confidence so the review
  flow is meaningful. This is a stated non-goal to keep it UI-only.
- No multi-user, accounts, sharing, or approvals (single-user personal tool).
- Receipt images stored as data URLs in localStorage; large uploads are downscaled to
  a thumbnail to respect storage limits (documented behavior, cap total size).
- Currency is single-default (USD) with a Settings override; no live FX.
- Splits reconcile against the parent line total; a split must sum to the line total.
