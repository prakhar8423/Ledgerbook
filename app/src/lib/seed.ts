import type { AppData, Budget, Category, LineItem, Receipt } from './types'
import { round2, uid } from './format'

export const DEFAULT_SETTINGS = {
  defaultCurrency: 'USD',
  reconciliationTolerance: 0.02,
  themeMode: 'light' as const,
}

export function emptyData(): AppData {
  return {
    receipts: [],
    lineItems: [],
    categories: [],
    budgets: [],
    settings: { ...DEFAULT_SETTINGS },
  }
}

const CATS: Omit<Category, 'id'>[] = [
  { name: 'Groceries', emoji: '🥬', colorToken: 'chart-1', archived: false, sortOrder: 0 },
  { name: 'Dining', emoji: '🍝', colorToken: 'chart-2', archived: false, sortOrder: 1 },
  { name: 'Transport', emoji: '🚇', colorToken: 'chart-3', archived: false, sortOrder: 2 },
  { name: 'Household', emoji: '🧾', colorToken: 'chart-4', archived: false, sortOrder: 3 },
  { name: 'Health', emoji: '💊', colorToken: 'chart-5', archived: false, sortOrder: 4 },
  { name: 'Coffee', emoji: '☕', colorToken: 'chart-1', archived: false, sortOrder: 5 },
  { name: 'Electronics', emoji: '🔌', colorToken: 'chart-2', archived: false, sortOrder: 6 },
  { name: 'Entertainment', emoji: '🎬', colorToken: 'chart-3', archived: false, sortOrder: 7 },
  { name: 'Clothing', emoji: '👕', colorToken: 'chart-4', archived: false, sortOrder: 8 },
  { name: 'Utilities', emoji: '💡', colorToken: 'chart-5', archived: false, sortOrder: 9 },
]

const BUDGETS: Record<string, number> = {
  Groceries: 520,
  Dining: 260,
  Transport: 130,
  Household: 180,
  Health: 120,
  Coffee: 70,
  Electronics: 150,
  Entertainment: 90,
  Clothing: 140,
  Utilities: 240,
}

interface MerchantSpec {
  merchant: string
  category: string
  payment: Receipt['paymentMethod']
  items: [string, number, number][] // description, qty, unitPrice
  tax?: number
  tip?: number
}

const MERCHANTS: MerchantSpec[] = [
  { merchant: 'Greenmarket Co-op', category: 'Groceries', payment: 'card', items: [['Organic spinach', 2, 3.49], ['Free-range eggs', 1, 5.99], ['Sourdough loaf', 1, 4.5], ['Almond milk', 2, 3.29], ['Roma tomatoes', 3, 1.2]], tax: 1.4 },
  { merchant: "Rossi's Trattoria", category: 'Dining', payment: 'card', items: [['Margherita pizza', 1, 16.0], ['Caesar salad', 1, 11.5], ['Sparkling water', 2, 3.5], ['Tiramisu', 1, 8.0]], tax: 3.6, tip: 7.2 },
  { merchant: 'MetroCard', category: 'Transport', payment: 'card', items: [['7-day unlimited pass', 1, 34.0]], tax: 0 },
  { merchant: 'Ace Hardware', category: 'Household', payment: 'cash', items: [['LED bulbs 4pk', 1, 12.99], ['Duct tape', 2, 5.49], ['Furnace filter', 1, 18.75]], tax: 3.2 },
  { merchant: 'Blue Bottle Coffee', category: 'Coffee', payment: 'card', items: [['Cappuccino', 1, 5.25], ['Almond croissant', 1, 4.75]], tax: 0.9 },
  { merchant: 'Walgreens', category: 'Health', payment: 'card', items: [['Ibuprofen 200mg', 1, 8.49], ['Vitamin D3', 1, 12.99], ['Bandages', 1, 4.29]], tax: 1.1 },
  { merchant: 'Best Buy', category: 'Electronics', payment: 'card', items: [['USB-C cable 2m', 2, 14.99], ['Wireless mouse', 1, 29.99]], tax: 5.4 },
  { merchant: 'Cinema Grand', category: 'Entertainment', payment: 'card', items: [['Evening ticket', 2, 15.5], ['Popcorn large', 1, 8.5]], tax: 0 },
  { merchant: 'Uniqlo', category: 'Clothing', payment: 'card', items: [['Merino sweater', 1, 49.9], ['Crew socks 3pk', 1, 12.9]], tax: 5.5 },
  { merchant: 'City Power & Light', category: 'Utilities', payment: 'bank', items: [['Electricity — monthly', 1, 96.4]], tax: 0 },
  { merchant: 'Trader Joes', category: 'Groceries', payment: 'card', items: [['Frozen dumplings', 2, 3.99], ['Cheddar block', 1, 5.49], ['Bananas', 6, 0.29], ['Orange juice', 1, 3.99]], tax: 1.2 },
  { merchant: 'Corner Bistro', category: 'Dining', payment: 'cash', items: [['Burger deluxe', 1, 14.0], ['Fries', 1, 5.0], ['Craft soda', 1, 4.0]], tax: 2.0, tip: 4.0 },
  { merchant: 'Shell Station', category: 'Transport', payment: 'card', items: [['Unleaded fuel', 1, 42.3]], tax: 0 },
  { merchant: 'IKEA', category: 'Household', payment: 'card', items: [['Storage bins 3pk', 1, 19.99], ['Desk lamp', 1, 24.99], ['Throw pillow', 2, 9.99]], tax: 5.3 },
  { merchant: 'Stumptown', category: 'Coffee', payment: 'card', items: [['Cold brew', 1, 4.95], ['Drip coffee', 1, 3.25]], tax: 0.7 },
]

// Deterministic pseudo-random for stable seed
function mulberry(seed: number) {
  return function () {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function buildSampleData(): AppData {
  const rand = mulberry(20260712)
  const categories: Category[] = CATS.map((c) => ({ ...c, id: uid('cat') }))
  const catByName: Record<string, string> = {}
  categories.forEach((c) => (catByName[c.name] = c.id))

  const budgets: Budget[] = categories.map((c) => ({
    id: uid('bud'),
    categoryId: c.id,
    monthlyAmount: BUDGETS[c.name] ?? 100,
    currency: 'USD',
    effectiveFrom: '2026-01',
  }))

  const receipts: Receipt[] = []
  const lineItems: LineItem[] = []

  const now = new Date('2026-07-12')
  // ~28 confirmed receipts across last ~5 months
  for (let i = 0; i < 28; i++) {
    const spec = MERCHANTS[Math.floor(rand() * MERCHANTS.length)]
    const monthsAgo = Math.floor(rand() * 5)
    const d = new Date(now)
    d.setMonth(d.getMonth() - monthsAgo)
    d.setDate(1 + Math.floor(rand() * 27))
    const iso = d.toISOString().slice(0, 10)
    const rid = uid('rcpt')
    let subtotal = 0
    const items = spec.items.map(([desc, qty, price]) => {
      const lineTotal = round2(qty * price)
      subtotal = round2(subtotal + lineTotal)
      const li: LineItem = {
        id: uid('li'),
        receiptId: rid,
        description: desc,
        qty,
        unitPrice: price,
        lineTotal,
        categoryId: catByName[spec.category],
      }
      return li
    })
    lineItems.push(...items)
    const tax = spec.tax ?? 0
    const tip = spec.tip ?? 0
    const total = round2(subtotal + tax + tip)
    receipts.push({
      id: rid,
      status: 'confirmed',
      merchant: spec.merchant,
      date: iso,
      currency: 'USD',
      imageDataUrl: null,
      thumbnailDataUrl: null,
      paymentMethod: spec.payment,
      subtotal,
      tax,
      tip,
      total,
      parseConfidence: {},
      createdAt: iso,
      confirmedAt: iso,
      note: '',
    })
  }

  // ~4 inbox receipts (needs_review)
  const inboxSpecs = [MERCHANTS[0], MERCHANTS[4], MERCHANTS[6]]
  inboxSpecs.forEach((spec, idx) => {
    const rid = uid('rcpt')
    let subtotal = 0
    const items = spec.items.map(([desc, qty, price]) => {
      const lineTotal = round2(qty * price)
      subtotal = round2(subtotal + lineTotal)
      return {
        id: uid('li'),
        receiptId: rid,
        description: desc,
        qty,
        unitPrice: price,
        lineTotal,
        categoryId: null,
      } as LineItem
    })
    lineItems.push(...items)
    const tax = spec.tax ?? 0
    const total = round2(subtotal + tax)
    const lowConf = idx === 1
    receipts.push({
      id: rid,
      status: 'needs_review',
      merchant: spec.merchant,
      date: '2026-07-1' + (idx + 1),
      currency: 'USD',
      imageDataUrl: null,
      thumbnailDataUrl: null,
      paymentMethod: 'card',
      subtotal,
      tax,
      tip: 0,
      total,
      parseConfidence: lowConf
        ? { merchant: 0.42, total: 0.55, date: 0.6 }
        : { merchant: 0.94, total: 0.97, date: 0.91 },
      createdAt: '2026-07-1' + (idx + 1),
      confirmedAt: null,
      note: '',
    })
  })

  // one manual/no-image blank draft
  const manualId = uid('rcpt')
  receipts.push({
    id: manualId,
    status: 'needs_review',
    merchant: '',
    date: '2026-07-11',
    currency: 'USD',
    imageDataUrl: null,
    thumbnailDataUrl: null,
    paymentMethod: 'cash',
    subtotal: 0,
    tax: 0,
    tip: 0,
    total: 0,
    parseConfidence: {},
    createdAt: '2026-07-11',
    confirmedAt: null,
    note: 'Manual entry — no image',
  })

  return {
    receipts,
    lineItems,
    categories,
    budgets,
    settings: { ...DEFAULT_SETTINGS },
  }
}
