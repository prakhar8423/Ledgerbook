import type { LineItem, Receipt } from './types'
import { round2, uid } from './format'

interface MockTemplate {
  merchant: string
  payment: Receipt['paymentMethod']
  items: [string, number, number][]
  taxRate: number
}

const TEMPLATES: MockTemplate[] = [
  {
    merchant: 'Greenmarket Co-op',
    payment: 'card',
    taxRate: 0.06,
    items: [['Organic spinach', 2, 3.49], ['Free-range eggs', 1, 5.99], ['Sourdough loaf', 1, 4.5], ['Almond milk', 1, 3.29]],
  },
  {
    merchant: 'Blue Bottle Coffee',
    payment: 'card',
    taxRate: 0.08,
    items: [['Cappuccino', 1, 5.25], ['Almond croissant', 1, 4.75]],
  },
  {
    merchant: 'Ace Hardware',
    payment: 'cash',
    taxRate: 0.07,
    items: [['LED bulbs 4pk', 1, 12.99], ['Duct tape', 2, 5.49], ['Wood screws box', 1, 6.25]],
  },
  {
    merchant: "Rossi's Trattoria",
    payment: 'card',
    taxRate: 0.09,
    items: [['Margherita pizza', 1, 16.0], ['House salad', 1, 9.5], ['Sparkling water', 2, 3.5]],
  },
]

function hashString(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

export interface ParseResult {
  receipt: Omit<Receipt, 'id' | 'status' | 'createdAt' | 'confirmedAt'>
  lineItems: Omit<LineItem, 'id' | 'receiptId'>[]
}

// Deterministic mock: same file name/size -> same parse. Low confidence for
// files whose name contains "blurry" or hash-selected ~1 in 4.
export function mockParse(seedKey: string, currency: string): ParseResult {
  const h = hashString(seedKey)
  const tpl = TEMPLATES[h % TEMPLATES.length]
  const lowConf = /blur|dark|faint/i.test(seedKey) || h % 4 === 0

  let subtotal = 0
  const lineItems = tpl.items.map(([desc, qty, price]) => {
    const lineTotal = round2(qty * price)
    subtotal = round2(subtotal + lineTotal)
    return {
      description: desc,
      qty,
      unitPrice: price,
      lineTotal,
      categoryId: null,
    }
  })
  const tax = round2(subtotal * tpl.taxRate)
  const total = round2(subtotal + tax)

  const conf = lowConf
    ? { merchant: 0.44, date: 0.58, total: 0.61, tax: 0.5 }
    : { merchant: 0.95, date: 0.92, total: 0.97, tax: 0.9 }

  const daysAgo = h % 20
  const d = new Date('2026-07-12')
  d.setDate(d.getDate() - daysAgo)

  return {
    receipt: {
      merchant: tpl.merchant,
      date: d.toISOString().slice(0, 10),
      currency,
      imageDataUrl: null,
      thumbnailDataUrl: null,
      paymentMethod: tpl.payment,
      subtotal,
      tax,
      tip: 0,
      total,
      parseConfidence: conf,
      note: '',
      parseFailed: false,
    },
    lineItems,
  }
}

// Downscale an uploaded image to a small thumbnail data URL to respect storage.
export function fileToThumbnail(file: File, maxDim = 480): Promise<string | null> {
  return new Promise((resolve) => {
    if (!file.type.startsWith('image/')) return resolve(null)
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
        const w = Math.round(img.width * scale)
        const hh = Math.round(img.height * scale)
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = hh
        const ctx = canvas.getContext('2d')
        if (!ctx) return resolve(null)
        ctx.drawImage(img, 0, 0, w, hh)
        try {
          resolve(canvas.toDataURL('image/jpeg', 0.7))
        } catch {
          resolve(null)
        }
      }
      img.onerror = () => resolve(null)
      img.src = reader.result as string
    }
    reader.onerror = () => resolve(null)
    reader.readAsDataURL(file)
  })
}

export function newBlankReceipt(currency: string): ParseResult {
  return {
    receipt: {
      merchant: '',
      date: new Date().toISOString().slice(0, 10),
      currency,
      imageDataUrl: null,
      thumbnailDataUrl: null,
      paymentMethod: 'card',
      subtotal: 0,
      tax: 0,
      tip: 0,
      total: 0,
      parseConfidence: {},
      note: '',
    },
    lineItems: [
      { description: '', qty: 1, unitPrice: 0, lineTotal: 0, categoryId: null },
    ],
  }
}

export function makeLineId() {
  return uid('li')
}
