import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ChevronDown,
  ChevronRight,
  ArrowUpDown,
  Search,
  Table2,
  Trash2,
  Sparkles,
} from 'lucide-react'
import { toast } from 'sonner'
import { useStore } from '@/lib/store'
import { activeCategories, categoryMap } from '@/lib/selectors'
import { fmtMoney, fmtDate } from '@/lib/format'
import { PAYMENT_LABELS, type PaymentMethod, type Receipt } from '@/lib/types'
import { PageHeader, CategoryChip, EmptyState } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { cn } from '@/lib/utils'

type SortKey = 'date' | 'merchant' | 'total' | 'count'

export default function LedgerPage() {
  const navigate = useNavigate()
  const receipts = useStore((s) => s.receipts)
  const lineItems = useStore((s) => s.lineItems)
  const categories = useStore((s) => s.categories)
  const deleteReceipt = useStore((s) => s.deleteReceipt)
  const updateLineItem = useStore((s) => s.updateLineItem)
  const loadSample = useStore((s) => s.loadSample)

  const cats = activeCategories(categories)
  const catMap = categoryMap(categories)

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [payment, setPayment] = useState('all')
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' }>({ key: 'date', dir: 'desc' })
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [pendingDelete, setPendingDelete] = useState<string[] | null>(null)

  const confirmed = useMemo(
    () => receipts.filter((r) => r.status === 'confirmed'),
    [receipts],
  )

  const itemsByReceipt = useMemo(() => {
    const m: Record<string, typeof lineItems> = {}
    lineItems.forEach((li) => {
      ;(m[li.receiptId] ||= []).push(li)
    })
    return m
  }, [lineItems])

  const rows = useMemo(() => {
    let out = confirmed.filter((r) => {
      const items = itemsByReceipt[r.id] || []
      if (search && !r.merchant.toLowerCase().includes(search.toLowerCase())) return false
      if (payment !== 'all' && r.paymentMethod !== payment) return false
      if (category !== 'all') {
        const has = items.some(
          (li) => li.categoryId === category || li.splits?.some((s) => s.categoryId === category),
        )
        if (!has) return false
      }
      return true
    })
    out = [...out].sort((a, b) => {
      const dir = sort.dir === 'asc' ? 1 : -1
      if (sort.key === 'merchant') return a.merchant.localeCompare(b.merchant) * dir
      if (sort.key === 'total') return (a.total - b.total) * dir
      if (sort.key === 'count')
        return ((itemsByReceipt[a.id]?.length || 0) - (itemsByReceipt[b.id]?.length || 0)) * dir
      return a.date.localeCompare(b.date) * dir
    })
    return out
  }, [confirmed, itemsByReceipt, search, payment, category, sort])

  const runningTotal = rows.reduce((s, r) => s + r.total, 0)
  const hasFilters = search !== '' || category !== 'all' || payment !== 'all'

  function toggleSort(key: SortKey) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'desc' }))
  }
  function toggleExpand(id: string) {
    setExpanded((s) => {
      const n = new Set(s)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })
  }
  function toggleSelect(id: string) {
    setSelected((s) => {
      const n = new Set(s)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })
  }
  const allSelected = rows.length > 0 && rows.every((r) => selected.has(r.id))

  function catSummary(r: Receipt) {
    const items = itemsByReceipt[r.id] || []
    const ids = new Set<string>()
    items.forEach((li) => {
      if (li.splits?.length) li.splits.forEach((s) => ids.add(s.categoryId))
      else if (li.categoryId) ids.add(li.categoryId)
    })
    return [...ids].map((cid) => catMap[cid]).filter(Boolean)
  }

  if (!confirmed.length) {
    return (
      <>
        <PageHeader title="Ledger" subtitle="Every confirmed receipt, itemized." />
        <EmptyState
          icon={<Table2 />}
          title="No confirmed receipts yet"
          description="Confirm receipts from your Inbox and they’ll appear here as a searchable, itemized ledger."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button onClick={() => navigate('/inbox')}>Go to Inbox</Button>
              <Button variant="outline" className="gap-2" onClick={loadSample}>
                <Sparkles className="size-4" /> Load sample data
              </Button>
            </div>
          }
        />
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Ledger"
        subtitle={`${confirmed.length} confirmed receipts, itemized and searchable.`}
      />

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-sm border border-border bg-card p-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="Search merchant…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-[160px]"><SelectValue placeholder="Category" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {cats.map((c) => (
              <SelectItem key={c.id} value={c.id}>{c.emoji} {c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={payment} onValueChange={setPayment}>
          <SelectTrigger className="w-[150px]"><SelectValue placeholder="Payment" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All payments</SelectItem>
            {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((m) => (
              <SelectItem key={m} value={m}>{PAYMENT_LABELS[m]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch('')
              setCategory('all')
              setPayment('all')
            }}
          >
            Clear
          </Button>
        )}
      </div>

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div className="mt-3 flex items-center justify-between rounded-sm border border-border bg-[color:color-mix(in_srgb,var(--primary)_10%,var(--card))] px-4 py-2.5">
          <span className="text-sm font-medium">{selected.size} selected</span>
          <div className="flex items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline">Recategorize</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>Set all items to</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {cats.map((c) => (
                  <DropdownMenuItem
                    key={c.id}
                    onClick={() => {
                      selected.forEach((rid) => {
                        ;(itemsByReceipt[rid] || []).forEach((li) =>
                          updateLineItem(li.id, { categoryId: c.id, splits: undefined }),
                        )
                      })
                      toast.success(`Recategorized ${selected.size} receipts to ${c.name}`)
                      setSelected(new Set())
                    }}
                  >
                    {c.emoji} {c.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              size="sm"
              variant="ghost"
              className="gap-1.5 text-destructive hover:text-destructive"
              onClick={() => setPendingDelete([...selected])}
            >
              <Trash2 className="size-3.5" /> Delete
            </Button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="mt-3 overflow-hidden rounded-sm border border-border">
        <div className="grid grid-cols-[36px_28px_1fr_120px_80px_110px] items-center gap-3 border-b border-border bg-muted/40 px-3 py-2.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground sm:grid-cols-[36px_28px_110px_1fr_120px_70px_120px_110px]">
          <Checkbox
            checked={allSelected}
            onCheckedChange={() =>
              setSelected(allSelected ? new Set() : new Set(rows.map((r) => r.id)))
            }
            aria-label="Select all"
          />
          <span />
          <SortHead label="Date" onClick={() => toggleSort('date')} active={sort.key === 'date'} className="hidden sm:flex" />
          <SortHead label="Merchant" onClick={() => toggleSort('merchant')} active={sort.key === 'merchant'} />
          <span className="hidden sm:block">Categories</span>
          <SortHead label="Items" onClick={() => toggleSort('count')} active={sort.key === 'count'} className="hidden justify-end sm:flex" />
          <span className="hidden sm:block">Payment</span>
          <SortHead label="Total" onClick={() => toggleSort('total')} active={sort.key === 'total'} className="justify-end" />
        </div>

        {rows.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="font-heading text-base font-semibold">No matching receipts</p>
            <p className="mx-auto mt-1 max-w-[38ch] text-sm text-muted-foreground">
              No confirmed receipts match your filters. Try widening the search or clearing filters.
            </p>
          </div>
        ) : (
          rows.map((r) => {
            const items = itemsByReceipt[r.id] || []
            const summary = catSummary(r)
            const isOpen = expanded.has(r.id)
            return (
              <div key={r.id} className="border-b border-border last:border-0">
                <div
                  className={cn(
                    'grid grid-cols-[36px_28px_1fr_120px_80px_110px] items-center gap-3 px-3 py-2.5 text-sm transition-colors hover:bg-muted/40 sm:grid-cols-[36px_28px_110px_1fr_120px_70px_120px_110px]',
                    selected.has(r.id) && 'bg-primary/6',
                  )}
                >
                  <Checkbox
                    checked={selected.has(r.id)}
                    onCheckedChange={() => toggleSelect(r.id)}
                    aria-label="Select row"
                  />
                  <button
                    onClick={() => toggleExpand(r.id)}
                    className="text-muted-foreground transition-colors hover:text-foreground"
                    aria-label="Expand"
                  >
                    {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                  </button>
                  <span className="hidden font-mono text-xs tabular-nums text-muted-foreground sm:block">
                    {fmtDate(r.date)}
                  </span>
                  <button
                    className="truncate text-left font-medium hover:underline"
                    onClick={() => navigate(`/review/${r.id}`)}
                  >
                    {r.merchant}
                    <span className="ml-2 font-mono text-xs font-normal text-muted-foreground sm:hidden">
                      {fmtDate(r.date)}
                    </span>
                  </button>
                  <div className="hidden flex-wrap gap-1 sm:flex">
                    {summary.slice(0, 2).map((c) => (
                      <CategoryChip key={c!.id} category={c!} />
                    ))}
                    {summary.length > 2 && (
                      <span className="text-xs text-muted-foreground">+{summary.length - 2}</span>
                    )}
                  </div>
                  <span className="hidden justify-end font-mono text-xs tabular-nums text-muted-foreground sm:flex">
                    {items.length}
                  </span>
                  <span className="hidden text-xs text-muted-foreground sm:block">
                    {PAYMENT_LABELS[r.paymentMethod]}
                  </span>
                  <span className="text-right font-mono text-sm tabular-nums">
                    {fmtMoney(r.total, r.currency)}
                  </span>
                </div>

                {isOpen && (
                  <div className="bg-muted/30 px-3 pb-3 pl-12">
                    <table className="w-full text-sm">
                      <tbody>
                        {items.map((li) => (
                          <tr key={li.id} className="border-b border-border/60 last:border-0">
                            <td className="py-1.5 pr-3">{li.description || '—'}</td>
                            <td className="py-1.5 pr-3 text-right font-mono text-xs tabular-nums text-muted-foreground">
                              {li.qty} × {fmtMoney(li.unitPrice, r.currency)}
                            </td>
                            <td className="py-1.5 pr-3">
                              {li.categoryId && catMap[li.categoryId] ? (
                                <CategoryChip category={catMap[li.categoryId]} />
                              ) : li.splits?.length ? (
                                <span className="text-xs text-muted-foreground">Split</span>
                              ) : (
                                <CategoryChip />
                              )}
                            </td>
                            <td className="py-1.5 text-right font-mono text-xs tabular-nums">
                              {fmtMoney(li.lineTotal, r.currency)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="mt-2 flex justify-end">
                      <Button size="sm" variant="outline" onClick={() => navigate(`/review/${r.id}`)}>
                        Open detail
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )
          })
        )}

        {/* Footer total */}
        <div className="flex items-center justify-between border-t border-border bg-muted/40 px-3 py-2.5 text-sm">
          <span className="text-muted-foreground">
            {rows.length} receipt{rows.length === 1 ? '' : 's'}
            {hasFilters && ' (filtered)'}
          </span>
          <span className="font-mono text-base font-semibold tabular-nums">
            {fmtMoney(runningTotal)}
          </span>
        </div>
      </div>

      <AlertDialog open={!!pendingDelete} onOpenChange={(o) => !o && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {pendingDelete?.length} receipts?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes them from your ledger and all spending totals. This can’t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                pendingDelete?.forEach((id) => deleteReceipt(id))
                toast.success(`Deleted ${pendingDelete?.length} receipts`)
                setSelected(new Set())
                setPendingDelete(null)
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function SortHead({
  label,
  onClick,
  active,
  className,
}: {
  label: string
  onClick: () => void
  active: boolean
  className?: string
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide transition-colors hover:text-foreground',
        active ? 'text-foreground' : 'text-muted-foreground',
        className,
      )}
    >
      {label}
      <ArrowUpDown className="size-3" />
    </button>
  )
}
