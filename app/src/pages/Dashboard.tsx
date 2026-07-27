import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip as RTooltip,
  ReferenceLine,
} from 'recharts'
import { ArrowUpRight, Receipt as ReceiptIcon, Sparkles } from 'lucide-react'
import { useStore } from '@/lib/store'
import {
  activeCategories,
  availableMonths,
  budgetState,
  categoryMap,
  confirmedInMonth,
  lastNMonths,
  spendByCategory,
  tokenColor,
  totalSpend,
} from '@/lib/selectors'
import { fmtMoney, fmtPercent, monthLabel, monthShort, currentMonthKey } from '@/lib/format'
import { PageHeader, CategoryChip, EmptyState } from '@/components/common'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Progress } from '@/components/ui/progress'

const tooltipStyle = {
  background: 'var(--popover)',
  border: '1px solid var(--border)',
  borderRadius: '4px',
  fontSize: '12px',
  color: 'var(--popover-foreground)',
}

export default function Dashboard() {
  const receipts = useStore((s) => s.receipts)
  const lineItems = useStore((s) => s.lineItems)
  const categories = useStore((s) => s.categories)
  const budgets = useStore((s) => s.budgets)
  const loadSample = useStore((s) => s.loadSample)

  const months = useMemo(() => {
    const m = availableMonths({ receipts })
    return m.length ? m : [currentMonthKey()]
  }, [receipts])
  const [month, setMonth] = useState(months[0])
  const activeMonth = months.includes(month) ? month : months[0]

  const hasData = receipts.some((r) => r.status === 'confirmed')
  const cats = activeCategories(categories)
  const catMap = categoryMap(categories)

  const data = { receipts, lineItems }
  const thisTotal = totalSpend(data, activeMonth)
  const prevMonthKey = lastNMonths(2, activeMonth)[0]
  const prevTotal = totalSpend(data, prevMonthKey)
  const momDelta = prevTotal > 0 ? (thisTotal - prevTotal) / prevTotal : 0
  const monthReceipts = confirmedInMonth(data, activeMonth)
  const avgReceipt = monthReceipts.length ? thisTotal / monthReceipts.length : 0

  const totalBudget = budgets.reduce((s, b) => s + b.monthlyAmount, 0)
  const budgetRemaining = totalBudget - thisTotal

  const byCat = spendByCategory(data, activeMonth)
  const donut = cats
    .map((c) => ({ id: c.id, name: c.name, value: byCat[c.id] || 0, color: tokenColor(c.colorToken), emoji: c.emoji }))
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value)

  const trend = lastNMonths(6, activeMonth).map((mk) => ({
    key: mk,
    label: monthShort(mk),
    spend: totalSpend(data, mk),
  }))

  const budgetHealth = cats
    .map((c) => {
      const b = budgets.find((x) => x.categoryId === c.id)
      const spent = byCat[c.id] || 0
      const amt = b?.monthlyAmount || 0
      return { cat: c, spent, budget: amt, state: budgetState(spent, amt) }
    })
    .filter((x) => x.budget > 0)
    .sort((a, b) => b.spent / (b.budget || 1) - a.spent / (a.budget || 1))

  const recent = [...monthReceipts]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6)

  if (!hasData) {
    return (
      <>
        <PageHeader title="Dashboard" subtitle="Your spending at a glance." />
        <EmptyState
          icon={<ReceiptIcon />}
          title="No confirmed receipts yet"
          description="Ledgerbook is receipt-first: capture a receipt, review its line items, and confirm it to see your spending come to life here."
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button asChild>
                <Link to="/inbox">Capture a receipt</Link>
              </Button>
              <Button variant="outline" className="gap-2" onClick={loadSample}>
                <Sparkles className="size-4" /> Load sample data
              </Button>
            </div>
          }
        />
      </>
    )
  }

  const stateColor: Record<string, string> = {
    under: 'var(--chart-1)',
    near: 'oklch(0.72 0.14 75)',
    over: 'var(--destructive)',
  }

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={`Spending overview for ${monthLabel(activeMonth)}.`}
        actions={
          <Select value={activeMonth} onValueChange={setMonth}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {months.map((m) => (
                <SelectItem key={m} value={m}>
                  {monthLabel(m)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
      />

      <div className="stagger grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-border bg-border lg:grid-cols-4">
        <Kpi
          label="Spent this month"
          value={fmtMoney(thisTotal)}
          sub={prevTotal > 0 ? `${fmtPercent(momDelta)} vs last month` : 'No prior month'}
          tone={momDelta > 0 ? 'up' : 'down'}
        />
        <Kpi
          label={budgetRemaining >= 0 ? 'Budget remaining' : 'Over budget'}
          value={fmtMoney(Math.abs(budgetRemaining))}
          sub={`of ${fmtMoney(totalBudget)} budgeted`}
          tone={budgetRemaining >= 0 ? 'down' : 'up'}
        />
        <Kpi label="Receipts captured" value={String(monthReceipts.length)} sub="this month" />
        <Kpi label="Average receipt" value={fmtMoney(avgReceipt)} sub="per confirmed receipt" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-sm border border-border bg-card p-5 lg:col-span-1">
          <h2 className="font-heading text-base font-semibold">By category</h2>
          <p className="text-xs text-muted-foreground">{monthLabel(activeMonth)}</p>
          {donut.length ? (
            <>
              <div className="mx-auto mt-2 h-[190px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donut}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={82}
                      paddingAngle={2}
                      strokeWidth={0}
                    >
                      {donut.map((d) => (
                        <Cell key={d.id} fill={d.color} />
                      ))}
                    </Pie>
                    <RTooltip
                      formatter={(v, n) => [fmtMoney(Number(v)), n as string]}
                      contentStyle={tooltipStyle}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-3 space-y-1.5">
                {donut.slice(0, 6).map((d) => (
                  <li key={d.id} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <span className="size-2.5 rounded-full" style={{ background: d.color }} />
                      {d.emoji} {d.name}
                    </span>
                    <span className="font-mono text-sm tabular-nums">{fmtMoney(d.value)}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="py-12 text-center text-sm text-muted-foreground">
              No categorized spend this month.
            </p>
          )}
        </section>

        <section className="rounded-sm border border-border bg-card p-5 lg:col-span-2">
          <div>
            <h2 className="font-heading text-base font-semibold">Spend trend</h2>
            <p className="text-xs text-muted-foreground">Last 6 months vs total budget</p>
          </div>
          <div className="mt-4 h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={44}
                  tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  tickFormatter={(v) => `$${Math.round(v)}`}
                />
                <RTooltip
                  formatter={(v) => [fmtMoney(Number(v)), 'Spent']}
                  contentStyle={tooltipStyle}
                  cursor={{ fill: 'color-mix(in srgb, var(--muted) 60%, transparent)' }}
                />
                {totalBudget > 0 && (
                  <ReferenceLine
                    y={totalBudget}
                    stroke="var(--accent)"
                    strokeDasharray="4 4"
                    label={{ value: 'Budget', position: 'right', fill: 'var(--accent)', fontSize: 11 }}
                  />
                )}
                <Bar dataKey="spend" radius={[3, 3, 0, 0]}>
                  {trend.map((t) => (
                    <Cell
                      key={t.key}
                      fill={t.key === activeMonth ? 'var(--primary)' : 'color-mix(in srgb, var(--primary) 40%, var(--muted))'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-sm border border-border bg-card p-5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-heading text-base font-semibold">Budget health</h2>
            <Link to="/budgets" className="text-xs text-[color:var(--accent)] hover:underline">
              Manage budgets
            </Link>
          </div>
          <ul className="mt-4 space-y-4">
            {budgetHealth.map(({ cat, spent, budget, state }) => (
              <li key={cat.id}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span>{cat.emoji} {cat.name}</span>
                  <span className="font-mono tabular-nums text-muted-foreground">
                    {fmtMoney(spent)} <span className="opacity-60">/ {fmtMoney(budget)}</span>
                  </span>
                </div>
                <Progress
                  value={Math.min(100, (spent / budget) * 100)}
                  className="h-2"
                  indicatorColor={stateColor[state]}
                />
              </li>
            ))}
            {!budgetHealth.length && (
              <p className="text-sm text-muted-foreground">No budgets set yet.</p>
            )}
          </ul>
        </section>

        <section className="rounded-sm border border-border bg-card p-5">
          <h2 className="font-heading text-base font-semibold">Recent activity</h2>
          <ul className="mt-3 divide-y divide-border">
            {recent.map((r) => {
              const items = lineItems.filter((li) => li.receiptId === r.id)
              const firstCat = items.map((i) => i.categoryId).find(Boolean)
              return (
                <li key={r.id}>
                  <Link
                    to={`/review/${r.id}`}
                    className="group -mx-2 flex items-center gap-3 rounded-sm px-2 py-2.5 transition-colors hover:bg-muted/50"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{r.merchant || 'Untitled'}</p>
                      <p className="text-xs text-muted-foreground">{r.date}</p>
                    </div>
                    {firstCat && catMap[firstCat] && <CategoryChip category={catMap[firstCat]} />}
                    <span className="font-mono text-sm tabular-nums">{fmtMoney(r.total)}</span>
                    <ArrowUpRight className="size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                  </Link>
                </li>
              )
            })}
            {!recent.length && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No receipts this month.
              </p>
            )}
          </ul>
        </section>
      </div>
    </>
  )
}

function Kpi({
  label,
  value,
  sub,
  tone,
}: {
  label: string
  value: string
  sub?: string
  tone?: 'up' | 'down'
}) {
  return (
    <div className="bg-card p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">{value}</p>
      {sub && (
        <p
          className="mt-1 text-xs"
          style={{
            color:
              tone === 'up'
                ? 'var(--destructive)'
                : tone === 'down'
                  ? 'oklch(0.55 0.13 145)'
                  : 'var(--muted-foreground)',
          }}
        >
          {sub}
        </p>
      )}
    </div>
  )
}
