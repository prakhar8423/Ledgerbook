import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FileText, Upload, PencilLine, AlertTriangle, RefreshCw, Camera } from 'lucide-react'
import { toast } from 'sonner'
import { useStore } from '@/lib/store'
import { fileToThumbnail, mockParse } from '@/lib/ocr'
import { fmtMoney } from '@/lib/format'
import { PageHeader, StatusBadge } from '@/components/common'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import { cn } from '@/lib/utils'

interface Parsing {
  id: string
  name: string
  thumb: string | null
  progress: number
}

export default function InboxPage() {
  const navigate = useNavigate()
  const receipts = useStore((s) => s.receipts)
  const lineItems = useStore((s) => s.lineItems)
  const addDraft = useStore((s) => s.addDraft)
  const addBlank = useStore((s) => s.addBlank)
  const reparse = useStore((s) => s.reparse)
  const deleteReceipt = useStore((s) => s.deleteReceipt)
  const currency = useStore((s) => s.settings.defaultCurrency)

  const [dragging, setDragging] = useState(false)
  const [parsing, setParsing] = useState<Parsing[]>([])
  const inputRef = useRef<HTMLInputElement>(null)

  const queue = receipts.filter((r) => r.status !== 'confirmed')

  async function handleFiles(files: FileList | null) {
    if (!files || !files.length) return
    const list = Array.from(files)
    for (const file of list) {
      const pid = `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 6)}`
      const thumb = await fileToThumbnail(file)
      setParsing((p) => [...p, { id: pid, name: file.name, thumb, progress: 8 }])

      // animate progress
      let prog = 8
      const interval = setInterval(() => {
        prog = Math.min(95, prog + 12 + Math.random() * 10)
        setParsing((p) => p.map((x) => (x.id === pid ? { ...x, progress: prog } : x)))
      }, 180)

      setTimeout(() => {
        clearInterval(interval)
        const failed = /fail|corrupt/i.test(file.name)
        const parse = mockParse(file.name + file.size, currency)
        addDraft({
          parse,
          imageDataUrl: thumb,
          thumbnailDataUrl: thumb,
          parseFailed: failed,
        })
        setParsing((p) => p.filter((x) => x.id !== pid))
        toast.success(`Parsed ${file.name || 'receipt'}`, {
          description: failed ? 'Parse failed — retry or enter manually.' : 'Ready for review.',
        })
      }, 1200)
    }
  }

  const onManual = () => {
    const id = addBlank()
    navigate(`/review/${id}`)
  }

  return (
    <>
      <PageHeader
        title="Inbox"
        subtitle="Capture receipts, then review the parsed details before confirming to your ledger."
        actions={
          <Button variant="outline" className="gap-2" onClick={onManual}>
            <PencilLine className="size-4" /> Enter manually
          </Button>
        }
      />

      {/* Drop zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          handleFiles(e.dataTransfer.files)
        }}
        className={cn(
          'flex flex-col items-center justify-center gap-3 rounded-sm border-2 border-dashed px-6 py-14 text-center transition-colors',
          dragging
            ? 'border-[color:var(--primary)] bg-primary/8'
            : 'border-border bg-card/50 hover:border-muted-foreground/50',
        )}
      >
        <span className="grid size-12 place-items-center rounded-sm border border-border bg-card">
          <FileText className="size-5 text-muted-foreground" />
        </span>
        <div>
          <p className="font-heading text-lg font-semibold">Drop receipts to capture</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Drag JPG, PNG or WEBP images here — or add them manually. Multiple at once.
          </p>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
          <Button className="gap-2" onClick={() => inputRef.current?.click()}>
            <Upload className="size-4" /> Add receipt
          </Button>
          <Button variant="outline" className="gap-2" onClick={() => inputRef.current?.click()}>
            <Camera className="size-4" /> Photograph
          </Button>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          capture="environment"
          multiple
          className="hidden"
          onChange={(e) => {
            handleFiles(e.target.files)
            e.target.value = ''
          }}
        />
      </div>

      {/* Review queue */}
      <div className="mt-8 flex items-baseline justify-between">
        <h2 className="font-heading text-lg font-semibold">Review queue</h2>
        <span className="font-mono text-sm text-muted-foreground">
          {queue.length} to review
        </span>
      </div>

      {parsing.length === 0 && queue.length === 0 ? (
        <div className="mt-4 rounded-sm border border-dashed border-border bg-card/40 px-6 py-14 text-center">
          <p className="font-heading text-base font-semibold">Your queue is clear</p>
          <p className="mx-auto mt-1 max-w-[40ch] text-sm text-muted-foreground">
            Every captured receipt shows up here for a quick review before it lands in
            your ledger. Drop one above to get started.
          </p>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {parsing.map((p) => (
            <div key={p.id} className="rounded-sm border border-border bg-card p-4">
              <div className="flex items-center gap-3">
                <Skeleton className="size-14 rounded-sm" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">Parsing {p.name}…</p>
              <Progress value={p.progress} className="mt-2 h-1.5" />
            </div>
          ))}

          {queue.map((r) => {
            const conf = r.parseConfidence
            const lowConf = Object.values(conf).some((v) => v < 0.6)
            const count = lineItems.filter((li) => li.receiptId === r.id).length
            return (
              <div
                key={r.id}
                className="group flex flex-col rounded-sm border border-border bg-card p-4 transition-colors hover:border-muted-foreground/40"
              >
                <div className="flex items-start gap-3">
                  {r.thumbnailDataUrl ? (
                    <img
                      src={r.thumbnailDataUrl}
                      alt=""
                      className="size-14 shrink-0 rounded-sm border border-border object-cover"
                    />
                  ) : (
                    <span className="grid size-14 shrink-0 place-items-center rounded-sm border border-dashed border-border bg-muted/40 text-muted-foreground">
                      <FileText className="size-5" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{r.merchant || 'Untitled receipt'}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.date} · {count} item{count === 1 ? '' : 's'}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={r.status} />
                      {lowConf && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[color:color-mix(in_srgb,oklch(0.72_0.14_75)_22%,transparent)] px-2 py-0.5 text-[11px] font-medium text-foreground">
                          <AlertTriangle className="size-3" /> Low confidence
                        </span>
                      )}
                      {r.parseFailed && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2 py-0.5 text-[11px] font-medium text-foreground">
                          Parse failed
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="font-mono text-sm tabular-nums">{fmtMoney(r.total, r.currency)}</span>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <Button size="sm" className="flex-1" onClick={() => navigate(`/review/${r.id}`)}>
                    Review
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="gap-1.5"
                    onClick={() => {
                      reparse(r.id)
                      toast('Re-parsed receipt')
                    }}
                  >
                    <RefreshCw className="size-3.5" /> Retry
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={() => {
                      deleteReceipt(r.id)
                      toast('Receipt discarded')
                    }}
                  >
                    Discard
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}
