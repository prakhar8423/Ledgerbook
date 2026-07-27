# Product — Ledgerbook

## Register
product

## Overview
A single-page web app (React + TypeScript + Tailwind, Vite): **Ledgerbook**, a
personal expense tracker built **receipt-first**. The receipt image is the hero
object — every expense originates from a captured receipt that the user reviews and
splits into categorized line items. Budgets and spending trends are built on top of
that itemized data. Single user, no team/approvals, data stored UI-only in the
browser via localStorage. The full spec — features, screens, data model, components,
design system — lives in **`PLAN.md`** at the workspace root (source of truth).

## Who it's for
One person managing their own money — someone who wants to know where their cash
actually goes down to the line item, and keep a searchable paper trail of every
purchase without a shoebox of receipts.

## Core screens
1. **Capture / Inbox** — drop/upload receipts; queue of parsed-but-unconfirmed ones.
2. **Receipt review & itemize** — the signature screen: receipt image beside an
   editable parsed header + line-item table; categorize, split, confirm.
3. **Expenses ledger** — all confirmed receipts + line items, filterable.
4. **Dashboard** — month spend vs budget, category breakdown, trend, budget health.
5. **Budgets & categories** — monthly budgets per category; manage categories.

## Design direction
Meticulous, tactile, documentary — a well-kept paper ledger crossed with a darkroom.
The receipt is a physical artifact; the UI feels like handling documents on a clean
desk, not filling out a web form. Light theme, near-neutral document surfaces, a
decisive olive/chartreuse accent for money & confirm moments, a deep ink-brown as a
second role. Follow the **DESIGN SYSTEM** section of `PLAN.md` for palette,
typography, spacing, and layout. Compose from the shadcn components in
`app/src/components/ui`, use recharts for data visualization, apply impeccable's
craft rules.

## Notes
- Do not stop to "initialize project context" — the context is already set up here.
- Never scaffold, install dependencies, or run a dev server; the platform owns the
  build and preview.
