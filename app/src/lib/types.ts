export type ReceiptStatus = 'needs_review' | 'draft' | 'confirmed'
export type PaymentMethod = 'card' | 'cash' | 'bank' | 'other'

export interface Split {
  categoryId: string
  amount: number
}

export interface LineItem {
  id: string
  receiptId: string
  description: string
  qty: number
  unitPrice: number
  lineTotal: number
  categoryId: string | null
  splits?: Split[]
}

export interface Receipt {
  id: string
  status: ReceiptStatus
  merchant: string
  date: string // ISO
  currency: string
  imageDataUrl: string | null
  thumbnailDataUrl: string | null
  paymentMethod: PaymentMethod
  subtotal: number
  tax: number
  tip: number
  total: number
  parseConfidence: Record<string, number>
  createdAt: string
  confirmedAt: string | null
  note: string
  parseFailed?: boolean
}

export interface Category {
  id: string
  name: string
  emoji: string
  colorToken: string // e.g. 'chart-1'
  archived: boolean
  sortOrder: number
}

export interface Budget {
  id: string
  categoryId: string
  monthlyAmount: number
  currency: string
  effectiveFrom: string
}

export interface Settings {
  defaultCurrency: string
  reconciliationTolerance: number
  themeMode: 'light' | 'dark'
}

export interface AppData {
  receipts: Receipt[]
  lineItems: LineItem[]
  categories: Category[]
  budgets: Budget[]
  settings: Settings
}

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  card: 'Card',
  cash: 'Cash',
  bank: 'Bank transfer',
  other: 'Other',
}
