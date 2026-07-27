import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import {
  LayoutDashboard,
  Inbox,
  Table2,
  Wallet,
  Settings as SettingsIcon,
  Plus,
  Menu,
  BookMarked,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from '@/components/ui/sheet'
import { useStore } from '@/lib/store'
import { cn } from '@/lib/utils'

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/inbox', label: 'Inbox', icon: Inbox },
  { to: '/ledger', label: 'Ledger', icon: Table2 },
  { to: '/budgets', label: 'Budgets', icon: Wallet },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
]

function NavItems({ onNav }: { onNav?: () => void }) {
  const receipts = useStore((s) => s.receipts)
  const inboxCount = receipts.filter((r) => r.status !== 'confirmed').length
  return (
    <nav className="flex flex-col gap-1">
      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onNav}
          className={({ isActive }) =>
            cn(
              'group flex items-center gap-3 rounded-sm px-3 py-2 text-sm transition-colors',
              isActive
                ? 'bg-primary/12 text-foreground font-medium'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )
          }
        >
          {({ isActive }) => (
            <>
              <item.icon
                className={cn('size-4 shrink-0', isActive && 'text-[color:var(--accent)]')}
                strokeWidth={2}
              />
              <span className="flex-1">{item.label}</span>
              {item.to === '/inbox' && inboxCount > 0 && (
                <span className="rounded-full bg-[color:var(--accent)] px-1.5 py-0.5 text-[11px] font-medium leading-none text-[color:var(--accent-foreground)] font-mono">
                  {inboxCount}
                </span>
              )}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}

function Wordmark() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-8 place-items-center rounded-sm bg-[color:var(--accent)] text-[color:var(--accent-foreground)]">
        <BookMarked className="size-4" />
      </span>
      <span className="font-heading text-lg font-semibold tracking-tight text-foreground">
        Ledgerbook
      </span>
    </div>
  )
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [open, setOpen] = useState(false)

  const goCapture = () => {
    setOpen(false)
    navigate('/inbox')
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-border bg-card px-4 py-6 lg:flex">
        <div className="px-2">
          <Wordmark />
        </div>
        <p className="mt-1 px-2 font-heading text-xs italic text-muted-foreground">
          Receipt-first bookkeeping
        </p>
        <div className="mt-8 flex-1">
          <NavItems />
        </div>
        <Button onClick={goCapture} className="w-full gap-2">
          <Plus className="size-4" /> Add receipt
        </Button>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-border bg-card/95 px-4 py-3 backdrop-blur lg:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Open menu">
              <Menu className="size-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 bg-card px-4 py-6">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <Wordmark />
            <div className="mt-8">
              <NavItems onNav={() => setOpen(false)} />
            </div>
            <Button onClick={goCapture} className="mt-8 w-full gap-2">
              <Plus className="size-4" /> Add receipt
            </Button>
          </SheetContent>
        </Sheet>
        <div className="flex-1">
          <Wordmark />
        </div>
        <Button
          size="icon"
          onClick={() => navigate('/inbox')}
          aria-label="Add receipt"
        >
          <Plus className="size-5" />
        </Button>
      </header>

      <main
        key={location.pathname}
        className="lg:pl-64"
      >
        <div className="mx-auto w-full max-w-[1180px] px-5 py-7 sm:px-8 sm:py-10 animate-[fadein_.4s_ease-out]">
          {children}
        </div>
      </main>
    </div>
  )
}
