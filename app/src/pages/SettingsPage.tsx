import { useRef } from 'react'
import { Download, Upload, Sparkles, RotateCcw } from 'lucide-react'
import { toast } from 'sonner'
import { useStore } from '@/lib/store'
import type { AppData } from '@/lib/types'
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

const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY']

function Section({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <section className="grid grid-cols-1 gap-4 border-b border-border py-7 first:pt-0 last:border-0 sm:grid-cols-[240px_1fr]">
      <div>
        <h2 className="font-heading text-base font-semibold">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted-foreground text-pretty">{description}</p>}
      </div>
      <div className="max-w-md">{children}</div>
    </section>
  )
}

export default function SettingsPage() {
  const settings = useStore((s) => s.settings)
  const updateSettings = useStore((s) => s.updateSettings)
  const exportData = useStore((s) => s.exportData)
  const importData = useStore((s) => s.importData)
  const loadSample = useStore((s) => s.loadSample)
  const resetEmpty = useStore((s) => s.resetEmpty)
  const fileRef = useRef<HTMLInputElement>(null)

  function handleExport() {
    const data = exportData()
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ledgerbook-export-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Data exported')
  }

  function handleImport(file: File) {
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result as string) as AppData
        if (!parsed.receipts || !parsed.categories) throw new Error('bad shape')
        importData(parsed)
        toast.success('Data imported')
      } catch {
        toast.error('Import failed', { description: 'That file isn’t a valid Ledgerbook export.' })
      }
    }
    reader.readAsText(file)
  }

  return (
    <>
      <PageHeader title="Settings" subtitle="Preferences and data management for Ledgerbook." />

      <div className="rounded-sm border border-border bg-card px-6 py-1">
        <Section title="Default currency" description="Used for new receipts and totals throughout the app.">
          <Select value={settings.defaultCurrency} onValueChange={(v) => updateSettings({ defaultCurrency: v })}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              {CURRENCIES.map((c) => (
                <SelectItem key={c} value={c}>{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Section>

        <Section
          title="Reconciliation tolerance"
          description="Maximum delta allowed between line items and the stated total before confirming is blocked."
        >
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">±</span>
            <Input
              type="number"
              step="0.01"
              min={0}
              className="w-28 font-mono"
              value={settings.reconciliationTolerance}
              onChange={(e) =>
                updateSettings({ reconciliationTolerance: Math.max(0, Number(e.target.value) || 0) })
              }
            />
          </div>
        </Section>

        <Section title="Export & import" description="Back up your ledger as JSON, or restore from a previous export.">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="gap-2" onClick={handleExport}>
              <Download className="size-4" /> Export JSON
            </Button>
            <Button variant="outline" className="gap-2" onClick={() => fileRef.current?.click()}>
              <Upload className="size-4" /> Import JSON
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) handleImport(e.target.files[0])
                e.target.value = ''
              }}
            />
          </div>
        </Section>

        <Section
          title="Sample & reset"
          description="Load a realistic dataset to explore, or clear everything back to a fresh start."
        >
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              className="gap-2"
              onClick={() => {
                loadSample()
                toast.success('Sample data loaded')
              }}
            >
              <Sparkles className="size-4" /> Load sample data
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" className="gap-2 text-destructive hover:text-destructive">
                  <RotateCcw className="size-4" /> Reset to empty
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Reset all data?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This permanently clears every receipt, category and budget, returning
                    Ledgerbook to its first-run empty state. Export first if you want a backup.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => {
                      resetEmpty()
                      toast('Reset to empty')
                    }}
                  >
                    Reset everything
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </Section>

        <Section title="About" description="A UI-only personal expense tracker.">
          <p className="text-sm text-muted-foreground text-pretty">
            Ledgerbook is a receipt-first bookkeeping tool. Receipt parsing is a client-side
            mock — no images leave your browser, and all data is stored locally on this device.
          </p>
        </Section>
      </div>
    </>
  )
}
