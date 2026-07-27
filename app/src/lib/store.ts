import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  AppData,
  Budget,
  Category,
  LineItem,
  Receipt,
  ReceiptStatus,
  Settings,
} from './types'
import { buildSampleData, DEFAULT_SETTINGS, emptyData } from './seed'
import { round2, uid } from './format'
import { mockParse, newBlankReceipt, type ParseResult } from './ocr'

interface DraftInsert {
  parse: ParseResult
  status?: ReceiptStatus
  imageDataUrl?: string | null
  thumbnailDataUrl?: string | null
  parseFailed?: boolean
}

interface StoreState extends AppData {
  hydrated: boolean
  // data ops
  loadSample: () => void
  resetEmpty: () => void
  importData: (data: AppData) => void
  exportData: () => AppData
  // receipts
  addDraft: (d: DraftInsert) => string
  addFromFile: (fileKey: string) => string
  addBlank: () => string
  updateReceipt: (id: string, patch: Partial<Receipt>) => void
  confirmReceipt: (id: string) => void
  deleteReceipt: (id: string) => void
  reparse: (id: string) => void
  // line items
  addLineItem: (receiptId: string) => void
  updateLineItem: (id: string, patch: Partial<LineItem>) => void
  deleteLineItem: (id: string) => void
  // categories
  addCategory: (c: Omit<Category, 'id' | 'sortOrder'>) => void
  updateCategory: (id: string, patch: Partial<Category>) => void
  archiveCategory: (id: string) => void
  // budgets
  setBudget: (categoryId: string, monthlyAmount: number) => void
  // settings
  updateSettings: (patch: Partial<Settings>) => void
}

function insertParse(state: AppData, d: DraftInsert): { id: string; data: Partial<AppData> } {
  const rid = uid('rcpt')
  const receipt: Receipt = {
    id: rid,
    status: d.status ?? 'needs_review',
    createdAt: new Date().toISOString().slice(0, 10),
    confirmedAt: null,
    ...d.parse.receipt,
    imageDataUrl: d.imageDataUrl ?? d.parse.receipt.imageDataUrl,
    thumbnailDataUrl: d.thumbnailDataUrl ?? d.parse.receipt.thumbnailDataUrl,
    parseFailed: d.parseFailed ?? false,
  }
  const items: LineItem[] = d.parse.lineItems.map((li) => ({
    ...li,
    id: uid('li'),
    receiptId: rid,
  }))
  return {
    id: rid,
    data: {
      receipts: [receipt, ...state.receipts],
      lineItems: [...state.lineItems, ...items],
    },
  }
}

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      ...emptyData(),
      hydrated: false,

      loadSample: () => set({ ...buildSampleData() }),
      resetEmpty: () => set({ ...emptyData() }),
      importData: (data) =>
        set({
          receipts: data.receipts ?? [],
          lineItems: data.lineItems ?? [],
          categories: data.categories ?? [],
          budgets: data.budgets ?? [],
          settings: { ...DEFAULT_SETTINGS, ...(data.settings ?? {}) },
        }),
      exportData: () => {
        const s = get()
        return {
          receipts: s.receipts,
          lineItems: s.lineItems,
          categories: s.categories,
          budgets: s.budgets,
          settings: s.settings,
        }
      },

      addDraft: (d) => {
        const { id, data } = insertParse(get(), d)
        set(data)
        return id
      },
      addFromFile: (fileKey) => {
        const parse = mockParse(fileKey, get().settings.defaultCurrency)
        const { id, data } = insertParse(get(), { parse })
        set(data)
        return id
      },
      addBlank: () => {
        const parse = newBlankReceipt(get().settings.defaultCurrency)
        const { id, data } = insertParse(get(), { parse })
        set(data)
        return id
      },
      updateReceipt: (id, patch) =>
        set((s) => ({
          receipts: s.receipts.map((r) => (r.id === id ? { ...r, ...patch } : r)),
        })),
      confirmReceipt: (id) =>
        set((s) => ({
          receipts: s.receipts.map((r) =>
            r.id === id
              ? { ...r, status: 'confirmed', confirmedAt: new Date().toISOString().slice(0, 10) }
              : r,
          ),
        })),
      deleteReceipt: (id) =>
        set((s) => ({
          receipts: s.receipts.filter((r) => r.id !== id),
          lineItems: s.lineItems.filter((li) => li.receiptId !== id),
        })),
      reparse: (id) => {
        const s = get()
        const r = s.receipts.find((x) => x.id === id)
        if (!r) return
        const parse = mockParse(r.merchant || id, s.settings.defaultCurrency)
        set((st) => ({
          receipts: st.receipts.map((x) =>
            x.id === id
              ? {
                  ...x,
                  ...parse.receipt,
                  parseFailed: false,
                  imageDataUrl: x.imageDataUrl,
                  thumbnailDataUrl: x.thumbnailDataUrl,
                }
              : x,
          ),
          lineItems: [
            ...st.lineItems.filter((li) => li.receiptId !== id),
            ...parse.lineItems.map((li) => ({ ...li, id: uid('li'), receiptId: id })),
          ],
        }))
      },

      addLineItem: (receiptId) =>
        set((s) => ({
          lineItems: [
            ...s.lineItems,
            {
              id: uid('li'),
              receiptId,
              description: '',
              qty: 1,
              unitPrice: 0,
              lineTotal: 0,
              categoryId: null,
            },
          ],
        })),
      updateLineItem: (id, patch) =>
        set((s) => ({
          lineItems: s.lineItems.map((li) => {
            if (li.id !== id) return li
            const next = { ...li, ...patch }
            if (patch.qty !== undefined || patch.unitPrice !== undefined) {
              next.lineTotal = round2((next.qty || 0) * (next.unitPrice || 0))
            }
            return next
          }),
        })),
      deleteLineItem: (id) =>
        set((s) => ({ lineItems: s.lineItems.filter((li) => li.id !== id) })),

      addCategory: (c) =>
        set((s) => ({
          categories: [
            ...s.categories,
            { ...c, id: uid('cat'), sortOrder: s.categories.length },
          ],
        })),
      updateCategory: (id, patch) =>
        set((s) => ({
          categories: s.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        })),
      archiveCategory: (id) =>
        set((s) => ({
          categories: s.categories.map((c) =>
            c.id === id ? { ...c, archived: true } : c,
          ),
        })),

      setBudget: (categoryId, monthlyAmount) =>
        set((s) => {
          const existing = s.budgets.find((b) => b.categoryId === categoryId)
          if (existing) {
            return {
              budgets: s.budgets.map((b) =>
                b.categoryId === categoryId ? { ...b, monthlyAmount } : b,
              ),
            }
          }
          const b: Budget = {
            id: uid('bud'),
            categoryId,
            monthlyAmount,
            currency: s.settings.defaultCurrency,
            effectiveFrom: '2026-01',
          }
          return { budgets: [...s.budgets, b] }
        }),

      updateSettings: (patch) =>
        set((s) => ({ settings: { ...s.settings, ...patch } })),
    }),
    {
      name: 'ledgerbook-v1',
      partialize: (s) => ({
        receipts: s.receipts,
        lineItems: s.lineItems,
        categories: s.categories,
        budgets: s.budgets,
        settings: s.settings,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) state.hydrated = true
      },
    },
  ),
)
