import type { AppData, Category, LineItem, Receipt } from './types'
import { monthKey, round2 } from './format'

export function activeCategories(cats: Category[]): Category[] {
  return [...cats].filter((c) => !c.archived).sort((a, b) => a.sortOrder - b.sortOrder)
}

export function categoryMap(cats: Category[]): Record<string, Category> {
  const m: Record<string, Category> = {}
  cats.forEach((c) => (m[c.id] = c))
  return m
}

export function itemsFor(lineItems: LineItem[], receiptId: string): LineItem[] {
  return lineItems.filter((li) => li.receiptId === receiptId)
}

export function reconciled(
  receipt: Pick<Receipt, 'tax' | 'tip' | 'total'>,
  items: LineItem[],
) {
  const itemsSum = round2(items.reduce((s, li) => s + (li.lineTotal || 0), 0))
  const computed = round2(itemsSum + (receipt.tax || 0) + (receipt.tip || 0))
  const delta = round2(computed - (receipt.total || 0))
  return { itemsSum, computed, delta }
}

// Spend by category for confirmed receipts within a month, honoring splits.
export function spendByCategory(
  data: Pick<AppData, 'receipts' | 'lineItems'>,
  month: string,
): Record<string, number> {
  const out: Record<string, number> = {}
  const confirmed = data.receipts.filter(
    (r) => r.status === 'confirmed' && monthKey(r.date) === month,
  )
  const ids = new Set(confirmed.map((r) => r.id))
  data.lineItems.forEach((li) => {
    if (!ids.has(li.receiptId)) return
    if (li.splits && li.splits.length) {
      li.splits.forEach((sp) => {
        out[sp.categoryId] = round2((out[sp.categoryId] || 0) + sp.amount)
      })
    } else if (li.categoryId) {
      out[li.categoryId] = round2((out[li.categoryId] || 0) + (li.lineTotal || 0))
    }
  })
  return out
}

export function totalSpend(data: Pick<AppData, 'receipts'>, month: string): number {
  return round2(
    data.receipts
      .filter((r) => r.status === 'confirmed' && monthKey(r.date) === month)
      .reduce((s, r) => s + (r.total || 0), 0),
  )
}

export function confirmedInMonth(
  data: Pick<AppData, 'receipts'>,
  month: string,
): Receipt[] {
  return data.receipts.filter(
    (r) => r.status === 'confirmed' && monthKey(r.date) === month,
  )
}

export function availableMonths(data: Pick<AppData, 'receipts'>): string[] {
  const set = new Set<string>()
  data.receipts
    .filter((r) => r.status === 'confirmed')
    .forEach((r) => set.add(monthKey(r.date)))
  return [...set].sort().reverse()
}

export function lastNMonths(n: number, endMonth: string): string[] {
  const [y, m] = endMonth.split('-').map(Number)
  const out: string[] = []
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1)
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }
  return out
}

export function budgetState(spent: number, budget: number): 'under' | 'near' | 'over' {
  if (budget <= 0) return 'under'
  const ratio = spent / budget
  if (ratio > 1) return 'over'
  if (ratio >= 0.85) return 'near'
  return 'under'
}

export const CHART_COLORS: Record<string, string> = {
  'chart-1': 'var(--chart-1)',
  'chart-2': 'var(--chart-2)',
  'chart-3': 'var(--chart-3)',
  'chart-4': 'var(--chart-4)',
  'chart-5': 'var(--chart-5)',
}

export function tokenColor(token: string): string {
  return CHART_COLORS[token] ?? 'var(--chart-1)'
}
