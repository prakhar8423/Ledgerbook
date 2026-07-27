import { useEffect, useMemo, useState } from 'react'
import { Pencil, Plus, Archive, Sparkles, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import { useStore } from '@/lib/store'
import {
  activeCategories,
  budgetState,
  spendByCategory,
  tokenColor,
} from '@/lib/selectors'
import { currentMonthKey, fmtMoney } from '@/lib/format'
import type { Category } from '@/lib/types'
import { PageHeader, EmptyState } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

const COLOR_TOKENS = ['chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5']
const EMOJI_CHOICES = ['🥬', '🍝', '🚇', '🧾', '💊', '☕', '🔌', '🎬', '👕', '💡', '🏠', '🎁', '✈️', '📚']

const stateColor: Record<string, string> = {
  under: 'var(--chart-1)',
  near: 'oklch(0.72 0.14 75)',
  over: 'var(--destructive)',
}

export default function BudgetsPage() {
  const receipts = useStore((s) => s.receipts)
  const lineItems = useStore((s) => s.lineItems)
  const categories = useStore((s) => s.categories)
  const budgets = useStore((s) => s.budgets)
  const setBudget = useStore((s) => s.setBudget)
  const addCategory = useStore((s) => s.addCategory)
  const updateCategory = useStore((s) => s.updateCategory)
  const archiveCategory = useStore((s) => s.archiveCategory)
  const loadSample = useStore((s) => s.loadSample)
  const currency = useStore((s) => s.settings.defaultCurrency)

  const month = currentMonthKey()
  const cats = activeCategories(categories)
  const spend = useMemo(() => spendByCategory({ receipts, lineItems }, month), [receipts, lineItems, month])

  const [editing, setEditing] = useState<Category | null>(null)
  const [creating, setCreating] = useState(false)

  const budgeted = cats
    .map((c) => ({
      cat: c,
      budget: budgets.find((b) => b.categoryId === c.id)?.monthlyAmount ?? 0,
      spent: spend[c.id] || 0,
    }))
    .filter((x) => x.budget > 0)

  const totalBudget = budgeted.reduce((s, b) => s + b.budget, 0)
  const totalSpent = budgeted.reduce((s, b) => s + b.spent, 0)

  const inUse = (id: string) =>
    lineItems.some((li) => li.categoryId === id || li.splits?.some((s) => s.categoryId === id))

  if (!categories.length) {
    return (
      <>
        <PageHeader title="Budgets & categories" subtitle="Set monthly targets by category." />
        <EmptyState
          icon={<Wallet />}
          title="No categories yet"
          description="Create categories to organize your spending, then set a monthly budget for each."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button onClick={() => setCreating(true)}>Add category</Button>
              <Button variant="outline" className="gap-2" onClick={loadSample}>
                <Sparkles className="size-4" /> Load sample data
              </Button>
            </div>
          }
        />
        <CategoryDialog
          open={creating}
          onOpenChange={setCreating}
          onSave={(c) => {
            addCategory(c)
            toast.success('Category added')
          }}
        />
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Budgets & categories"
        subtitle="Set monthly targets and manage the categories your line items use."
        actions={
          <Button className="gap-2" onClick={() => setCreating(true)}>
            <Plus className="size-4" /> New category
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
        {/* Budgets list */}
        <section className="rounded-sm border border-border bg-card">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <h2 className="font-heading text-base font-semibold">Monthly budgets</h2>
              <p className="text-xs text-muted-foreground">This month’s spend vs your targets</p>
            </div>
            <div className="text-right">
              <p className="font-mono text-lg font-semibold tabular-nums">
                {fmtMoney(totalSpent)} <span className="text-muted-foreground">/ {fmtMoney(totalBudget)}</span>
              </p>
              <p className="text-xs text-muted-foreground">total budget</p>
            </div>
          </div>
          <ul className="divide-y divide-border">
            {cats.map((c) => {
              const budget = budgets.find((b) => b.categoryId === c.id)?.monthlyAmount ?? 0
              const spent = spend[c.id] || 0
              const state = budgetState(spent, budget)
              return (
                <li key={c.id} className="px-5 py-4">
                  <div className="flex items-center justify-between gap-4">
                    <span className="flex items-center gap-2 font-medium">
                      <span
                        className="size-2.5 rounded-full"
                        style={{ background: tokenColor(c.colorToken) }}
                      />
                      {c.emoji} {c.name}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">$</span>
                      <Input
                        type="number"
                        min={0}
                        step="10"
                        className="w-24 font-mono"
                        value={budget}
                        onChange={(e) => setBudget(c.id, Math.max(0, Number(e.target.value) || 0))}
                      />
                    </div>
                  </div>
                  {budget > 0 && (
                    <div className="mt-2">
                      <Progress
                        value={Math.min(100, (spent / budget) * 100)}
                        className="h-2"
                        indicatorColor={stateColor[state]}
                      />
                      <p className="mt-1 text-xs text-muted-foreground">
                        <span className="font-mono">{fmtMoney(spent, currency)}</span> spent ·{' '}
                        {state === 'over'
                          ? <span className="text-destructive">{fmtMoney(spent - budget)} over</span>
                          : `${fmtMoney(budget - spent)} left`}
                      </p>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>

        {/* Category manager */}
        <section className="rounded-sm border border-border bg-card p-5">
          <h2 className="font-heading text-base font-semibold">Categories</h2>
          <p className="text-xs text-muted-foreground">Colors and icons appear everywhere they’re used.</p>
          <ul className="mt-4 space-y-1.5">
            {cats.map((c) => (
              <li
                key={c.id}
                className="group flex items-center gap-3 rounded-sm px-2 py-2 transition-colors hover:bg-muted/50"
              >
                <span
                  className="grid size-8 place-items-center rounded-sm text-base"
                  style={{ background: `color-mix(in srgb, ${tokenColor(c.colorToken)} 22%, transparent)` }}
                >
                  {c.emoji}
                </span>
                <span className="flex-1 text-sm font-medium">{c.name}</span>
                <button
                  className="text-muted-foreground opacity-0 transition-opacity hover:text-foreground group-hover:opacity-100"
                  onClick={() => setEditing(c)}
                  aria-label="Edit"
                >
                  <Pencil className="size-4" />
                </button>
                <button
                  className="text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover:opacity-100 disabled:opacity-30"
                  aria-label="Archive"
                  onClick={() => {
                    archiveCategory(c.id)
                    toast(inUse(c.id) ? 'Category archived (kept on past receipts)' : 'Category archived')
                  }}
                >
                  <Archive className="size-4" />
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">
            Categories in use are archived, not deleted, to preserve historical receipts.
          </p>
        </section>
      </div>

      <CategoryDialog
        open={creating}
        onOpenChange={setCreating}
        onSave={(c) => {
          addCategory(c)
          toast.success('Category added')
        }}
      />
      <CategoryDialog
        open={!!editing}
        category={editing ?? undefined}
        onOpenChange={(o) => !o && setEditing(null)}
        onSave={(c) => {
          if (editing) {
            updateCategory(editing.id, c)
            toast.success('Category updated')
          }
        }}
      />
    </>
  )
}

function CategoryDialog({
  open,
  onOpenChange,
  onSave,
  category,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  onSave: (c: { name: string; emoji: string; colorToken: string; archived: boolean }) => void
  category?: Category
}) {
  const [name, setName] = useState(category?.name ?? '')
  const [emoji, setEmoji] = useState(category?.emoji ?? '🧾')
  const [color, setColor] = useState(category?.colorToken ?? 'chart-1')

  // reset when opening
  useEffect(() => {
    if (open) {
      setName(category?.name ?? '')
      setEmoji(category?.emoji ?? '🧾')
      setColor(category?.colorToken ?? 'chart-1')
    }
  }, [open, category])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{category ? 'Edit category' : 'New category'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label className="mb-1 block text-xs text-muted-foreground">Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Groceries" />
          </div>
          <div>
            <Label className="mb-1.5 block text-xs text-muted-foreground">Icon</Label>
            <div className="flex flex-wrap gap-1.5">
              {EMOJI_CHOICES.map((e) => (
                <button
                  key={e}
                  onClick={() => setEmoji(e)}
                  className={cn(
                    'grid size-9 place-items-center rounded-sm border text-lg transition-colors',
                    emoji === e ? 'border-[color:var(--primary)] bg-primary/10' : 'border-border hover:bg-muted',
                  )}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>
          <div>
            <Label className="mb-1.5 block text-xs text-muted-foreground">Color</Label>
            <div className="flex gap-2">
              {COLOR_TOKENS.map((t) => (
                <button
                  key={t}
                  onClick={() => setColor(t)}
                  className={cn(
                    'size-8 rounded-full ring-offset-2 ring-offset-background transition-all',
                    color === t && 'ring-2 ring-[color:var(--foreground)]',
                  )}
                  style={{ background: tokenColor(t) }}
                  aria-label={t}
                />
              ))}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            disabled={!name.trim()}
            onClick={() => {
              onSave({ name: name.trim(), emoji, colorToken: color, archived: false })
              onOpenChange(false)
            }}
          >
            {category ? 'Save' : 'Add category'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
