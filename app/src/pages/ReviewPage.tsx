import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Plus,
  Trash2,
  Check,
  FileText,
  Split as SplitIcon,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react'
import { toast } from 'sonner'
import { useStore } from '@/lib/store'
import { activeCategories, categoryMap, reconciled } from '@/lib/selectors'
import { fmtMoney, round2 } from '@/lib/format'
import type { PaymentMethod, Split } from '@/lib/types'
import { PAYMENT_LABELS } from '@/lib/types'
import { PageHeader } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { cn } from '@/lib/utils'

export default function ReviewPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()

  const receipt = useStore((s) => s.receipts.find((r) => r.id === id))
  const items = useStore((s) => s.lineItems.filter((li) => li.receiptId === id))
  const categories = useStore((s) => s.categories)
  const tolerance = useStore((s) => s.settings.reconciliationTolerance)

  const updateReceipt = useStore((s) => s.updateReceipt)
  const addLineItem = useStore((s) => s.addLineItem)
  const updateLineItem = useStore((s) => s.updateLineItem)
  const deleteLineItem = useStore((s) => s.deleteLineItem)
  const confirmReceipt = useStore((s) => s.confirmReceipt)
  const deleteReceipt = useStore((s) => s.deleteReceipt)

  const cats = activeCategories(categories)
  const catMap = categoryMap(categories)
  const [overrideRecon, setOverrideRecon] = useState(false)

  const recon = useMemo(
    () => reconciled(receipt ?? { tax: 0, tip: 0, total: 0 }, items),
    [receipt, items],
  )

  if (!receipt) {
    return (
      <>
        <PageHeader title="Receipt not found" />
        <Button variant="outline" onClick={() => navigate('/inbox')}>
          Back to Inbox
        </Button>
      </>
    )
  }

  const readOnly = receipt.status === 'confirmed'
  const merchantValid = receipt.merchant.trim().length > 0
  const dateValid = !!receipt.date && !isNaN(new Date(receipt.date).getTime())
  const allCategorized = items.length > 0 && items.every((li) => li.categoryId || (li.splits && li.splits.length))
  const withinTolerance = Math.abs(recon.delta) <= tolerance + 0.001
  const canConfirm = merchantValid && dateValid && allCategorized && (withinTolerance || overrideRecon)

  const conf = receipt.parseConfidence
  const lowField = (k: string) => (conf[k] ?? 1) < 0.6

  function handleConfirm() {
    if (!canConfirm) return
    updateReceipt(receipt!.id, {
      subtotal: recon.itemsSum,
    })
    confirmReceipt(receipt!.id)
    toast.success('Receipt confirmed', { description: `${receipt!.merchant} added to your ledger.` })
    navigate('/ledger')
  }

  return (
    <>
      <PageHeader
        title={readOnly ? 'Receipt detail' : 'Review & itemize'}
        subtitle={
          readOnly
            ? 'This receipt is confirmed. Reopen to edit its line items.'
            : 'Verify the parsed details, categorize each line, then confirm.'
        }
        actions={
          <Button variant="ghost" className="gap-2" onClick={() => navigate(-1)}>
            <ArrowLeft className="size-4" /> Back
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,340px)_1fr]">
        {/* Left: image / meta */}
        <div className="space-y-4">
          <div className="overflow-hidden rounded-sm border border-border bg-card">
            {receipt.imageDataUrl ? (
              <img src={receipt.imageDataUrl} alt="Receipt" className="w-full object-contain" />
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
                <FileText className="size-8 text-muted-foreground" />
                <p className="text-sm font-medium">No image attached</p>
                <p className="max-w-[28ch] text-xs text-muted-foreground">
                  This is a manual entry. Fill in the details on the right.
                </p>
              </div>
            )}
          </div>

          <div className="rounded-sm border border-border bg-card p-4">
            <h3 className="mb-3 font-heading text-sm font-semibold">Receipt header</h3>
            <div className="space-y-3">
              <Field label="Merchant" flagged={lowField('merchant')} error={!merchantValid ? 'Required' : undefined}>
                <Input
                  value={receipt.merchant}
                  disabled={readOnly}
                  onChange={(e) => updateReceipt(receipt.id, { merchant: e.target.value })}
                  placeholder="Merchant name"
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Date" flagged={lowField('date')} error={!dateValid ? 'Invalid' : undefined}>
                  <Input
                    type="date"
                    value={receipt.date}
                    disabled={readOnly}
                    onChange={(e) => updateReceipt(receipt.id, { date: e.target.value })}
                  />
                </Field>
                <Field label="Payment">
                  <Select
                    value={receipt.paymentMethod}
                    disabled={readOnly}
                    onValueChange={(v) => updateReceipt(receipt.id, { paymentMethod: v as PaymentMethod })}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((m) => (
                        <SelectItem key={m} value={m}>{PAYMENT_LABELS[m]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Tax">
                  <MoneyInput
                    value={receipt.tax}
                    disabled={readOnly}
                    onChange={(n) => updateReceipt(receipt.id, { tax: n })}
                  />
                </Field>
                <Field label="Tip">
                  <MoneyInput
                    value={receipt.tip}
                    disabled={readOnly}
                    onChange={(n) => updateReceipt(receipt.id, { tip: n })}
                  />
                </Field>
              </div>
              <Field label="Stated total" flagged={lowField('total')}>
                <MoneyInput
                  value={receipt.total}
                  disabled={readOnly}
                  onChange={(n) => updateReceipt(receipt.id, { total: n })}
                />
              </Field>
            </div>
          </div>
        </div>

        {/* Right: line items */}
        <div className="space-y-4">
          <div className="rounded-sm border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h3 className="font-heading text-sm font-semibold">Line items</h3>
              {!readOnly && (
                <Button size="sm" variant="outline" className="gap-1.5" onClick={() => addLineItem(receipt.id)}>
                  <Plus className="size-3.5" /> Add row
                </Button>
              )}
            </div>

            <div className="hidden grid-cols-[1fr_60px_92px_92px_150px_36px] gap-2 border-b border-border px-4 py-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground sm:grid">
              <span>Description</span>
              <span className="text-right">Qty</span>
              <span className="text-right">Unit</span>
              <span className="text-right">Total</span>
              <span>Category</span>
              <span />
            </div>

            <ul className="divide-y divide-border">
              {items.map((li) => (
                <li
                  key={li.id}
                  className="grid grid-cols-2 gap-2 px-4 py-3 sm:grid-cols-[1fr_60px_92px_92px_150px_36px] sm:items-center"
                >
                  <Input
                    className="col-span-2 sm:col-span-1"
                    value={li.description}
                    disabled={readOnly}
                    placeholder="Item description"
                    onChange={(e) => updateLineItem(li.id, { description: e.target.value })}
                  />
                  <Input
                    type="number"
                    min={0}
                    className="text-right font-mono"
                    value={li.qty}
                    disabled={readOnly}
                    onChange={(e) => updateLineItem(li.id, { qty: Number(e.target.value) })}
                  />
                  <MoneyInput
                    value={li.unitPrice}
                    disabled={readOnly}
                    className="text-right"
                    onChange={(n) => updateLineItem(li.id, { unitPrice: n })}
                  />
                  <div className="flex items-center justify-end px-1 font-mono text-sm tabular-nums">
                    {fmtMoney(li.lineTotal, receipt.currency)}
                  </div>
                  <div className="col-span-2 flex items-center gap-1 sm:col-span-1">
                    {li.splits && li.splits.length ? (
                      <span className="flex-1 truncate rounded-sm border border-dashed border-border px-2 py-1.5 text-xs text-muted-foreground">
                        Split · {li.splits.length} categories
                      </span>
                    ) : (
                      <Select
                        value={li.categoryId ?? ''}
                        disabled={readOnly}
                        onValueChange={(v) => updateLineItem(li.id, { categoryId: v })}
                      >
                        <SelectTrigger className={cn('flex-1', !li.categoryId && 'text-muted-foreground')}>
                          <SelectValue placeholder="Category" />
                        </SelectTrigger>
                        <SelectContent>
                          {cats.map((c) => (
                            <SelectItem key={c.id} value={c.id}>
                              {c.emoji} {c.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    {!readOnly && (
                      <SplitEditor
                        lineTotal={li.lineTotal}
                        currency={receipt.currency}
                        splits={li.splits}
                        cats={cats}
                        onApply={(splits) =>
                          updateLineItem(li.id, {
                            splits,
                            categoryId: splits ? null : li.categoryId,
                          })
                        }
                      />
                    )}
                  </div>
                  {!readOnly && (
                    <button
                      className="hidden justify-self-center text-muted-foreground transition-colors hover:text-destructive sm:flex"
                      onClick={() => deleteLineItem(li.id)}
                      aria-label="Delete row"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </li>
              ))}
              {!items.length && (
                <li className="px-4 py-10 text-center text-sm text-muted-foreground">
                  No line items yet. Add a row to start itemizing.
                </li>
              )}
            </ul>
          </div>

          {/* Reconciliation strip */}
          <div
            className={cn(
              'rounded-sm border p-4',
              withinTolerance
                ? 'border-border bg-[color:color-mix(in_srgb,var(--primary)_10%,var(--card))]'
                : 'border-[color:var(--destructive)] bg-destructive/8',
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {withinTolerance ? (
                  <CheckCircle2 className="size-5 text-[color:oklch(0.55_0.13_145)]" />
                ) : (
                  <AlertTriangle className="size-5 text-[color:var(--destructive)]" />
                )}
                <div>
                  <p className="text-sm font-medium">
                    {withinTolerance ? 'Balanced' : 'Does not reconcile'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Items {fmtMoney(recon.itemsSum, receipt.currency)} + tax{' '}
                    {fmtMoney(receipt.tax, receipt.currency)} + tip{' '}
                    {fmtMoney(receipt.tip, receipt.currency)} ={' '}
                    <span className="font-mono">{fmtMoney(recon.computed, receipt.currency)}</span>{' '}
                    vs stated <span className="font-mono">{fmtMoney(receipt.total, receipt.currency)}</span>
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Delta</p>
                <p
                  className="font-mono text-lg font-semibold tabular-nums"
                  style={{ color: withinTolerance ? 'inherit' : 'var(--destructive)' }}
                >
                  {recon.delta > 0 ? '+' : ''}{fmtMoney(recon.delta, receipt.currency)}
                </p>
              </div>
            </div>
            {!withinTolerance && !readOnly && (
              <label className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={overrideRecon}
                  onChange={(e) => setOverrideRecon(e.target.checked)}
                  className="size-3.5 accent-[color:var(--primary)]"
                />
                Confirm anyway — I’ve verified this receipt is correct.
              </label>
            )}
          </div>

          {/* Actions */}
          {!readOnly ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" className="mr-auto text-destructive hover:text-destructive">
                    Discard
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Discard this receipt?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This permanently removes the receipt and its line items. This can’t be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => {
                        deleteReceipt(receipt.id)
                        toast('Receipt discarded')
                        navigate('/inbox')
                      }}
                    >
                      Discard
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              <Button
                variant="outline"
                onClick={() => {
                  updateReceipt(receipt.id, { status: 'draft' })
                  toast('Draft saved')
                  navigate('/inbox')
                }}
              >
                Save draft
              </Button>
              <Button className="gap-2" disabled={!canConfirm} onClick={handleConfirm}>
                <Check className="size-4" /> Confirm to ledger
              </Button>
            </div>
          ) : (
            <div className="flex justify-end">
              <Button onClick={() => updateReceipt(receipt.id, { status: 'needs_review' })}>
                Edit receipt
              </Button>
            </div>
          )}
          {!readOnly && !canConfirm && (
            <p className="text-right text-xs text-muted-foreground">
              {!merchantValid
                ? 'Add a merchant name to confirm.'
                : !allCategorized
                  ? 'Every line item needs a category before confirming.'
                  : !withinTolerance
                    ? 'Resolve the reconciliation delta or override to confirm.'
                    : ''}
            </p>
          )}
        </div>
      </div>
    </>
  )
}

function Field({
  label,
  children,
  flagged,
  error,
}: {
  label: string
  children: React.ReactNode
  flagged?: boolean
  error?: string
}) {
  return (
    <div>
      <Label className="mb-1 flex items-center gap-1.5 text-xs text-muted-foreground">
        {label}
        {flagged && (
          <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[color:oklch(0.6_0.14_75)]">
            <AlertTriangle className="size-3" /> check
          </span>
        )}
      </Label>
      {children}
      {error && <p className="mt-1 text-[11px] text-destructive">{error}</p>}
    </div>
  )
}

function MoneyInput({
  value,
  onChange,
  disabled,
  className,
}: {
  value: number
  onChange: (n: number) => void
  disabled?: boolean
  className?: string
}) {
  return (
    <Input
      type="number"
      min={0}
      step="0.01"
      className={cn('font-mono', className)}
      value={Number.isFinite(value) ? value : 0}
      disabled={disabled}
      onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
    />
  )
}

function SplitEditor({
  lineTotal,
  currency,
  splits,
  cats,
  onApply,
}: {
  lineTotal: number
  currency: string
  splits?: Split[]
  cats: { id: string; name: string; emoji: string }[]
  onApply: (splits: Split[] | undefined) => void
}) {
  const [open, setOpen] = useState(false)
  const [rows, setRows] = useState<Split[]>(
    splits && splits.length
      ? splits
      : [
          { categoryId: cats[0]?.id ?? '', amount: round2(lineTotal / 2) },
          { categoryId: cats[1]?.id ?? cats[0]?.id ?? '', amount: round2(lineTotal / 2) },
        ],
  )
  const sum = round2(rows.reduce((s, r) => s + (r.amount || 0), 0))
  const balanced = Math.abs(sum - lineTotal) < 0.01

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button size="icon" variant="ghost" className="size-9 shrink-0" aria-label="Split line item">
          <SplitIcon className="size-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80" align="end">
        <p className="font-heading text-sm font-semibold">Split line item</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Divide {fmtMoney(lineTotal, currency)} across categories.
        </p>
        <div className="mt-3 space-y-2">
          {rows.map((row, i) => (
            <div key={i} className="flex items-center gap-2">
              <Select
                value={row.categoryId}
                onValueChange={(v) =>
                  setRows((rs) => rs.map((r, j) => (j === i ? { ...r, categoryId: v } : r)))
                }
              >
                <SelectTrigger className="flex-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {cats.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.emoji} {c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                type="number"
                step="0.01"
                className="w-24 font-mono"
                value={row.amount}
                onChange={(e) =>
                  setRows((rs) =>
                    rs.map((r, j) => (j === i ? { ...r, amount: Number(e.target.value) || 0 } : r)),
                  )
                }
              />
              <button
                className="text-muted-foreground hover:text-destructive"
                onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
                aria-label="Remove split"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
        </div>
        <Button
          size="sm"
          variant="ghost"
          className="mt-2 gap-1.5"
          onClick={() => setRows((rs) => [...rs, { categoryId: cats[0]?.id ?? '', amount: 0 }])}
        >
          <Plus className="size-3.5" /> Add split
        </Button>
        <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-sm">
          <span className={cn('font-mono', !balanced && 'text-destructive')}>
            {fmtMoney(sum, currency)} / {fmtMoney(lineTotal, currency)}
          </span>
        </div>
        <div className="mt-3 flex justify-end gap-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              onApply(undefined)
              setOpen(false)
            }}
          >
            Clear split
          </Button>
          <Button
            size="sm"
            disabled={!balanced}
            onClick={() => {
              onApply(rows.filter((r) => r.categoryId))
              setOpen(false)
            }}
          >
            Apply
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
