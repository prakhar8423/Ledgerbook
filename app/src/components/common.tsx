import type { Category } from '@/lib/types'
import { tokenColor } from '@/lib/selectors'
import { cn } from '@/lib/utils'

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string
  subtitle?: string
  actions?: React.ReactNode
}) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-heading text-3xl font-semibold tracking-tight text-balance">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 max-w-[60ch] text-sm text-muted-foreground text-pretty">
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}

export function CategoryChip({
  category,
  className,
}: {
  category?: Category
  className?: string
}) {
  if (!category)
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-full border border-dashed border-border px-2 py-0.5 text-xs text-muted-foreground',
          className,
        )}
      >
        Uncategorized
      </span>
    )
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium',
        className,
      )}
      style={{
        backgroundColor: `color-mix(in srgb, ${tokenColor(category.colorToken)} 20%, transparent)`,
        color: 'var(--foreground)',
      }}
    >
      <span
        className="size-2 rounded-full"
        style={{ backgroundColor: tokenColor(category.colorToken) }}
      />
      {category.emoji} {category.name}
    </span>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-sm border border-dashed border-border bg-card/40 px-6 py-16 text-center">
      {icon && (
        <div className="mb-4 text-muted-foreground [&_svg]:size-8">{icon}</div>
      )}
      <h3 className="font-heading text-lg font-semibold text-balance">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-[42ch] text-sm text-muted-foreground text-pretty">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    needs_review: 'Needs review',
    draft: 'Draft',
    confirmed: 'Confirmed',
  }
  const tone: Record<string, string> = {
    needs_review:
      'bg-[color:color-mix(in_srgb,var(--chart-3)_18%,transparent)] text-foreground',
    draft: 'bg-muted text-muted-foreground',
    confirmed:
      'bg-[color:color-mix(in_srgb,var(--primary)_22%,transparent)] text-foreground',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium',
        tone[status],
      )}
    >
      {map[status] ?? status}
    </span>
  )
}
